---
layout: default
title: Scripting with Rhai
parent: Rust Backend
nav_order: 2
---

# Scripting with Rhai

The .NET backend executes database-stored scripts in process using Roslyn (C#),
PowerShell, and Python. The Rust backend uses **[Rhai](https://rhai.rs)**,
an embedded scripting language written in Rust. Rhai is compiled into the
binary, needs no external toolchain, runs instantly (it is interpreted), and is
**sandboxed**: a script can do nothing the host does not explicitly grant it.

Scripts are stored in the `core.script` table (the `source`, `name`, and
`script_type_id` columns) and run by the `script` crate.

## The host surface

| Type | Role |
|------|------|
| `ScriptContext` | The execution context: the `transaction` record, `args`, the captured `script_result`, an optional `script_exception`, and a `ret_code`. |
| `ScriptProvider` | Trait for an engine that compiles + executes a script. |
| `RhaiProvider` | The Rhai implementation: builds a sandboxed engine, registers the capabilities, runs the script. |
| `ScriptProviderFactory` | Selects a provider for a script type: `RhaiProvider` for ordinary scripts, `AgentProvider` for `ScriptType::Agent` (see [Agent scripts](#agent-scripts) below). |
| `ScriptHost` | Runs a `core.script` record against a `ScriptContext`. |

## Running a script

```rust
use common::BaseObject;
use script::{ScriptContext, ScriptHost};
use serde_json::json;

// A core.script-shaped record (normally loaded from the database):
let mut script = BaseObject::new();
script.set("name", json!("greet"));
script.set("source", json!(r#"log_info("hello from rhai"); 40 + 2"#));
script.set("script_type_id", json!(0));

let mut ctx = ScriptContext::new();
ScriptHost::invoke(&mut ctx, &script)?;

// ctx.script_result == Some(json!(42))
```

`ScriptHost::invoke` resets the context's result/exception/ret_code, selects a
provider, executes, and surfaces failures: an engine error propagates as a
`ScriptError`, and a non-zero `ret_code` set by the script is also treated as an
error.

## Capabilities

A bare Rhai engine has **no** I/O. The host registers exactly the following
functions; a script can call these and nothing else.

### Logging

```rhai
log_info("informational message");
log_debug("debug detail");
log_error("something went wrong");
```

### Web requests

Blocking HTTP via the `ureq` client:

```rhai
let body = http_get("https://api.example.com/rates/latest");
log_info(`fetched ${body.len()} bytes`);

let response = http_post("https://hooks.example.com/notify", "{\"event\":\"settled\"}");
```

### Database access — through the Logic layer

Database functions route through `<Obj>Logic::exec`, so every script DB call is
**authorized and audited** exactly like application code (see
[Logic & the Dispatch Model](logic-dispatch.md)). Objects are addressed by
their PascalCase domain name or snake_case table name; records are object maps.

```rhai
// read one record by id (returns an object map, or () if not found)
let c = db_get("Customer", 42);
if c != () {
    log_info(`customer name: ${c.name}`);
}

// read all active records (returns an array of object maps)
let rows = db_select("OpRole");
log_info(`role count: ${rows.len()}`);

// insert-or-update; returns the saved record (with its assigned id)
let saved = db_put("Customer", #{ name: "Acme", org_id: 1001, is_active: 1 });
log_info(`saved id: ${saved.id}`);

// update an existing record by id
db_update("Customer", 42, #{ notes: "touched by script" });

// soft-delete by id
db_delete("Customer", 42);
```

### The trigger context

The record that triggered the script is exposed as a mutable `ctx`, and inputs
as `args`. Mutations to `ctx` are written back to the `ScriptContext` after the
run:

```rhai
log_info(`processing ${ctx.contract_ref}`);
ctx.status = "reviewed";        // written back to ctx.transaction
let key = args.lookup_key;      // a value placed in ScriptContext.args by the host
```

A script can also signal a controlled failure with a return code:

```rhai
if ctx.quantity <= 0 {
    log_error("quantity must be positive");
    let ret_code = 1;           // ScriptHost::invoke returns Err for ret_code != 0
}
```

## A worked example

A script that enriches a contract from an external price feed and records the
result — using logging, HTTP, the context, and the database together:

```rhai
log_info(`enriching contract ${ctx.contract_ref}`);

// pull a reference price from an external service
let price_json = http_get(`https://prices.example.com/${ctx.commodity_id}`);

// look up the related commodity through the Logic layer (authorized)
let commodity = db_get("Commodity", ctx.commodity_id);
if commodity == () {
    log_error("unknown commodity");
    let ret_code = 1;
} else {
    // write an audit row, again through the Logic layer
    db_put("MtmSnapshot", #{
        contract_id: ctx.id,
        commodity_name: commodity.name,
        source_price: price_json,
        is_active: 1
    });
    ctx.enriched = true;
    log_info("enrichment complete");
}
```

## Agent scripts

A `core.script` row with `script_type_id` set to `ScriptType::Agent` isn't Rhai code at all: its `source` is an LLM agent's **goal**, run by `script::AgentProvider` instead of `RhaiProvider`. This is the autonomous counterpart to the interactive [Chat Agent](llm-chat.md): same `ChatProvider`/tool-calling loop and the same in-process `agent::toolkit` (the domain model's CRUD operations as tools), but triggered by the Scheduler on a cron (via a `process`/`workflow` pointing at the script, exactly like any other scheduled job) instead of a human typing each turn, and writing a durable transcript instead of streaming to a browser.

**Identity.** An agent script's tool calls run authorized as whatever `scriptagent` process executes them -- specifically, whichever OS account that process runs under (`logic::op_role_member_logic`'s `auth_os_user`, a real `getuid()`/passwd lookup, not an environment variable), matched against a `core.principal.username`. There is no separate "run as" column to configure, and no per-process tool allow-list either: `AgentProvider` always offers the model the *full* generated tool catalog, and RBAC alone decides what a call through it can actually do. That's a sound boundary only under one deployment rule: **one `scriptagent` instance, one identity, one process** -- never route more than one distinct scheduled process to the same instance, since RBAC scopes by principal, not by process, and two different processes sharing a principal would be indistinguishable to it. Run one `scriptagent` instance per distinct identity you want an autonomous agent to have, give each a matching `core.principal` + scoped `op_role`/`op_role_map`/`op_role_member` grants (through the ordinary generated admin screens -- no code required), and pin its one workflow to it via `workflow.server_node_id`. The Scheduler respects that pin strictly: if the pinned agent isn't online, the workflow fails rather than silently running under a different identity on a different agent. Instances can be spread across one or more machines (the Scheduler dispatches by whatever `url` each one registered in `core.server_node`, not by assuming it's co-located), so each instance binds `0.0.0.0` by default regardless of Auth0 configuration -- loopback-only isn't a safe default here the way it was for the retired `mcp` server, since it would silently strand any instance whose Scheduler isn't on the same box. The real mitigation is a genuine "scriptagent" Auth0 M2M audience: with none configured, any caller that can reach the port can make that instance execute a workflow under its fixed identity, which matters more now that different instances carry different privilege levels. Set `servers.scriptagent.host` to `"127.0.0.1"` only for an instance you know is always called from the same host as its Scheduler.

**Bounds.** An agent script is capped at 4 tool-calling rounds and 120 seconds of wall-clock time by default (tighter than the chat route's 8 rounds -- there's no human watching to notice a runaway loop). Exceeding either fails the workflow.

**Escalation.** The model has one extra tool beyond the generated catalog, `request_human_approval(reason)`, handled locally rather than forwarded as a domain-model tool call. Calling it stops the run and sets the workflow's `exec_status` to `Suspended` (visible in the ordinary Workflow admin screen, with a live notification like any other status change) instead of `Completed`/`Failed`. There's no paused-coroutine resume: re-dispatching the same workflow id starts a fresh run, with the prior transcript replayed into the conversation as context.

**Transcript.** Every tool call and result (including one that triggered an escalation) is written to `core.agent_tool_call` after the run finishes, regardless of outcome -- the full audit trail and review surface for an unattended run, with no new admin UI needed since it's an ordinary generated list/detail screen.

**Configuration.** `AgentProvider` reads the same `llm` section of `~/.<namespace>.json` the chat route does (provider, base_url, model -- see [Chat Agent](llm-chat.md)) -- `scriptagent` needs it configured too if any script uses `ScriptType::Agent`.

## Safety

The engine is configured with sandbox limits so a runaway or hostile script
cannot hang the host or exhaust memory: bounded operation count, call depth, and
string/array sizes. Combined with the capability model (no ambient I/O; DB
access is authorized through the Logic layer), this makes it safe to run scripts
authored and stored by users.

## Language notes

Rhai's syntax resembles Rust and JavaScript: `let`, `fn`, `if`, `for`,
closures, arrays (`[1, 2, 3]`), object maps (`#{ a: 1 }`), and backtick template
strings (`` `value is ${x}` ``). It is dynamically typed and is **not** Rust —
it has no borrow checker, no access to crates, and only the host functions listed
above. See the [Rhai language reference](https://rhai.rs/book/) for the full
language.
