---
layout: default
title: Chat Agent
parent: Rust Backend
nav_order: 5
---

# Chat Agent

Rust-only (no .NET counterpart). The `api` server generates `POST /api/chat/message`, a streaming chat route backing a sidebar in the generated React app: the signed-in user asks a question, an LLM answers it, and along the way the LLM can call the domain model's CRUD operations as "tools" to look up or change the app's own data. The same tool catalog and an autonomous, scheduled counterpart (no human watching each step) are covered in [Scripting with Rhai](scripting.md#agent-scripts); this page covers the interactive, human-driven case.

## The in-process toolkit

The domain model's tools (`list_<obj>`, `get_<obj>`, `create_<obj>`, `update_<obj>`, `delete_<obj>` for every object) live in a shared `agent` crate (`gen/shared/agent/toolkit.rs`), linked directly into both `api` and the `script` crate `scriptagent` uses — not a separate server. A tool call is a plain Rust function call to `object_exec` in the calling thread, not a network request: `agent::toolkit::call_tool(name, args)` runs through the same authorized entry point (`object_exec` → `<Obj>Logic::exec` → `LogicExec::call`) every REST route and Rhai script already use, so RBAC and audit behave identically regardless of caller.

Because there's no network hop, there's no identity to forward either: authorization is keyed off `OpRoleMemberLogic::current_user()`'s thread-local, which is already whatever identity the calling context set — the signed-in user's, for the chat route (see below), or whichever OS account a `scriptagent` process runs as, for an autonomous agent. This replaces an earlier design built around a standalone `mcp` server reached over HTTP/JSON-RPC, retired because the network hop and its identity-forwarding (`X-User`/`Authorization`) only existed to carry something that's free in-process — and because nothing outside this app's own `api`/`scriptagent` processes was ever using that protocol surface.

Only the app's own objects get tools by default; the built-in core.* system tables are left out unless the generator ran with `--mcp-core`. Custom (non-CRUD) tools go in `usr/shared/agent/user_tools.rs` (created once, never overwritten).

## Provider-agnostic by design

`gen/shared/agent/llm_provider.rs` defines a small `ChatProvider` trait with two implementations:

- **Anthropic** — the native Messages API.
- **OpenAI-compatible** — the `chat/completions` wire format that OpenAI itself, Ollama, llama.cpp `server`, LM Studio, vLLM, and most other local-or-hosted model servers all speak. This is the path for a local LLM: point `base_url` at `http://localhost:11434/v1` (Ollama) or wherever your server listens, and leave `api_key` blank.

Which one to use is entirely a runtime config choice — the `llm` section of `~/.<namespace>.json`:

```json
"llm": {
  "provider": "anthropic" | "openai-compatible",
  "base_url": "https://api.anthropic.com",
  "api_key": "...",
  "model": "claude-sonnet-5",
  "system_prompt": "optional"
}
```

`api_key` is optional — most local servers need none. If the `llm` section is absent (or `provider`/`base_url` is empty), the chat route returns a clear "chat is not configured" error rather than guessing a provider.

## How a turn works

1. The browser POSTs the whole conversation so far (`{ messages: [{ role, text }] }`, newest user turn last) to `/api/chat/message`, authenticated exactly like any other `api` route.
2. `api` captures the identity that request authentication just resolved (Auth0 bearer, `X-User`, or the anonymous/OS fallback) and spawns the agentic-loop thread, re-applying that identity there via `OpRoleMemberLogic::set_current_user` — moving it across the thread boundary the same way the loop runs independently of the request handler, so the SSE response can start streaming immediately. It fetches the tool catalog from `agent::toolkit::list_tools()` and converts it into the configured provider's own tool/function-calling schema.
3. The provider streams back text and/or tool-call requests. Text is relayed to the browser immediately as `token` SSE events; each tool call is executed via `agent::toolkit::call_tool` — in-process, under the identity captured in step 2, so RBAC is exactly what the signed-in user could already do — and the result goes back to the provider as the next turn, looping (capped at 8 rounds) until a final text answer.
4. The browser sees `tool_call`/`tool_result` events along the way (rendered as small inline notices in the chat sidebar — see `ChatSidebar.tsx`) and `token` events for the answer itself, ending with `done` or `error`.

Conversation history is **not** persisted server-side: the React sidebar holds it in memory and resends the full transcript each turn. A refresh loses it, and a follow-up referencing an earlier tool call's details (rather than its final text answer) won't have those details in context — an accepted simplification, not a bug.

## Extending

The system prompt comes straight from config; there's no code hook for it. The tool catalog is whatever `agent::toolkit::list_tools()` currently exposes (every CRUD tool, or fewer if the app was generated with `--mcp-core` excluded/included differently) plus anything added in `usr/shared/agent/user_tools.rs` — there's no separate allow-list on top of that; RBAC on the signed-in user's own identity is the only scoping, same as every other route on `api`. The system prompt is a reasonable place to add a `usr/`-style extension point later if an app needs a dynamic prompt; today, config is enough.
