---
layout: default
title: Chat Agent
parent: Rust Backend
nav_order: 5
---

# Chat Agent

Rust-only (no .NET counterpart). The `api` server generates `POST /api/chat/message`, a streaming chat route backing a sidebar in the generated React app: the signed-in user asks a question, an LLM answers it, and along the way the LLM can call the `mcp` server's tools (the same CRUD tools covered in [MCP Server](mcp-server.md)) to look up or change the app's own data.

## Why it lives on `api`, not `mcp`

A browser can't hold a provider API key or speak MCP's protocol directly, so something server-side has to sit between the browser, the LLM, and `mcp`. That bridge is new routes on the existing `api` server rather than a new server or new routes on `mcp` itself: `api` is already the browser's one origin (same port, CORS, and Auth0 session the rest of the app uses), and it already knows how to call a sibling Rust server over HTTP with an attached identity (`workflow_run`, calling the Scheduler) and how to stream a response to the browser without an async runtime (`sse_stream`/`SseUpgrade`, serving notifications). The chat route reuses both patterns directly — see `gen/server/api/chat.generated.rs`.

## Provider-agnostic by design

`gen/server/api/llm_provider.rs` defines a small `ChatProvider` trait with two implementations:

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
2. `api` fetches the live tool catalog from `mcp` (`gen/server/api/mcp_client.rs`, a small synchronous JSON-RPC-over-HTTP client — not the async `rmcp` SDK, since `api` has no tokio runtime) and converts it into the configured provider's own tool/function-calling schema.
3. The provider streams back text and/or tool-call requests. Text is relayed to the browser immediately as `token` SSE events; each tool call is executed against `mcp` — forwarding the *same* Authorization/X-User identity that authenticated the inbound chat request, never a service account, so RBAC on the `mcp` side is exactly what the signed-in user could already do — and the result goes back to the provider as the next turn, looping (capped at 8 rounds) until a final text answer.
4. The browser sees `tool_call`/`tool_result` events along the way (rendered as small inline notices in the chat sidebar — see `ChatSidebar.tsx`) and `token` events for the answer itself, ending with `done` or `error`.

Conversation history is **not** persisted server-side: the React sidebar holds it in memory and resends the full transcript each turn. A refresh loses it, and a follow-up referencing an earlier tool call's details (rather than its final text answer) won't have those details in context — an accepted simplification, not a bug.

## A note on `postgres` and async

`mcp`'s persist layer opens a synchronous `postgres::Client` per operation, which panics if called from a thread an async runtime owns (see [MCP Server](mcp-server.md)'s own note on this). `api` itself has no async runtime at all — `llm_provider`'s and `mcp_client`'s outbound HTTP calls are plain blocking `ureq` requests, read incrementally so a long streamed answer doesn't have to finish before the first token reaches the browser — so this doesn't come up here the way it did inside `mcp`.

## Extending

The system prompt comes straight from config; there's no code hook for it. The tool catalog is whatever `mcp` currently exposes (every CRUD tool, or fewer if the app was generated with `--mcp-core` excluded/included differently) — there's no separate allow-list on the chat side. Both are reasonable places to add a `usr/`-style extension point later if an app needs per-chat tool filtering or a dynamic system prompt; today, config is enough.
