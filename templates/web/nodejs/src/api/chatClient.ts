// POST /api/chat/message, read as a stream. Deliberately `fetch` +
// `ReadableStream`, not `EventSource`: EventSource can't set an
// Authorization header (see apiClient's `openNotificationStream`, which
// works around that with a short-lived ticket), but this is a plain POST
// with a JSON body -- `fetch` attaches the header normally, so there is no
// ticket dance to do here. Conversation history lives entirely in this
// component's caller (see ChatSidebar) and is resent in full on every call
// -- nothing is persisted server-side.
import type { ApiClient } from "./apiClient";

export interface ChatTurnMessage {
  role: "user" | "assistant";
  text: string;
}

export interface ChatStreamHandlers {
  onToken?: (text: string) => void;
  onToolCall?: (call: { id: string; name: string; args: unknown }) => void;
  onToolResult?: (result: { id: string; ok: boolean; value?: unknown; error?: string }) => void;
  onError?: (message: string) => void;
  onDone?: () => void;
}

/**
 * Send the conversation so far (newest user turn last) and invoke the given
 * handlers as the server streams back `token`/`tool_call`/`tool_result`/
 * `error`/`done` SSE-shaped events. Resolves once the stream ends (on
 * `done`, on `error`, or if the connection drops).
 */
export async function streamChat(
  api: ApiClient,
  messages: ChatTurnMessage[],
  handlers: ChatStreamHandlers,
): Promise<void> {
  const token = await api.authHeader();
  const response = await fetch(`${api.baseUrl}/api/chat/message`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ messages }),
  });

  if (!response.ok || !response.body) {
    handlers.onError?.(`chat request failed: ${response.status} ${response.statusText}`);
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // SSE events are separated by a blank line; each event is one or more
    // "field: value" lines. The server only ever sends "event:"/"data:".
    let boundary: number;
    while ((boundary = buffer.indexOf("\n\n")) !== -1) {
      const rawEvent = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      dispatchEvent(rawEvent, handlers);
    }
  }
}

function dispatchEvent(rawEvent: string, handlers: ChatStreamHandlers): void {
  let eventName = "message";
  let data = "";
  for (const line of rawEvent.split("\n")) {
    if (line.startsWith("event: ")) eventName = line.slice("event: ".length);
    else if (line.startsWith("data: ")) data = line.slice("data: ".length);
  }
  if (!data) return;

  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    return;
  }

  switch (eventName) {
    case "token":
      handlers.onToken?.((parsed as { text: string }).text);
      break;
    case "tool_call":
      handlers.onToolCall?.(parsed as { id: string; name: string; args: unknown });
      break;
    case "tool_result":
      handlers.onToolResult?.(parsed as { id: string; ok: boolean; value?: unknown; error?: string });
      break;
    case "error":
      handlers.onError?.((parsed as { message: string }).message);
      break;
    case "done":
      handlers.onDone?.();
      break;
    default:
      break;
  }
}
