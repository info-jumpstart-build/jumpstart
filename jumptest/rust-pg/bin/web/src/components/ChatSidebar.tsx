// A slide-out chat panel talking to the agent at POST /api/chat/message
// (see chatClient.ts). History is kept in this component's own state only
// -- nothing persists across a page refresh, and the full transcript is
// resent to the server on every turn (see chatClient's own doc comment for
// why). Tool calls the agent makes along the way are rendered as small
// inline notices so the user can see what it did, not just the final answer.
import { useRef, useState, type KeyboardEvent } from "react";
import { useApiClient } from "../api/apiClient";
import { streamChat, type ChatTurnMessage } from "../api/chatClient";
import "./ChatSidebar.css";

interface DisplayMessage {
  role: "user" | "assistant";
  text: string;
}

interface ToolActivity {
  id: string;
  name: string;
  status: "calling" | "ok" | "error";
  detail?: string;
}

interface ChatSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ChatSidebar({ isOpen, onClose }: ChatSidebarProps) {
  const api = useApiClient();
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [toolActivity, setToolActivity] = useState<ToolActivity[]>([]);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  function scrollToBottom() {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
    });
  }

  async function send() {
    const text = draft.trim();
    if (!text || streaming) return;

    const history: ChatTurnMessage[] = [...messages, { role: "user", text }];
    setMessages(history);
    setDraft("");
    setError(null);
    setToolActivity([]);
    setStreaming(true);
    scrollToBottom();

    let assistantText = "";
    setMessages((prev) => [...prev, { role: "assistant", text: "" }]);

    await streamChat(api, history, {
      onToken: (delta) => {
        assistantText += delta;
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { role: "assistant", text: assistantText };
          return next;
        });
        scrollToBottom();
      },
      onToolCall: (call) => {
        setToolActivity((prev) => [...prev, { id: call.id, name: call.name, status: "calling" }]);
      },
      onToolResult: (result) => {
        setToolActivity((prev) =>
          prev.map((a) =>
            a.id === result.id
              ? { ...a, status: result.ok ? "ok" : "error", detail: result.ok ? undefined : result.error }
              : a,
          ),
        );
      },
      onError: (message) => setError(message),
      onDone: () => setStreaming(false),
    });

    setStreaming(false);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  if (!isOpen) return null;

  return (
    <div className="chat-sidebar">
      <div className="chat-sidebar-header">
        <span>Chat</span>
        <button className="chat-sidebar-close" onClick={onClose} aria-label="Close chat">
          &times;
        </button>
      </div>

      <div className="chat-sidebar-messages" ref={scrollRef}>
        {messages.length === 0 && <p className="chat-sidebar-empty">Ask a question about this app's data.</p>}
        {messages.map((m, i) => (
          <div key={i} className={`chat-bubble chat-bubble-${m.role}`}>
            {m.text || (streaming && i === messages.length - 1 ? "..." : "")}
          </div>
        ))}
        {toolActivity.map((a) => (
          <div key={a.id} className={`chat-tool-activity chat-tool-activity-${a.status}`}>
            {a.status === "calling" && <>calling {a.name}&hellip;</>}
            {a.status === "ok" && <>&#10003; {a.name}</>}
            {a.status === "error" && (
              <>
                &#10007; {a.name}: {a.detail}
              </>
            )}
          </div>
        ))}
        {error && <div className="chat-error">{error}</div>}
      </div>

      <div className="chat-sidebar-input">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask something..."
          disabled={streaming}
          rows={2}
        />
        <button onClick={send} disabled={streaming || !draft.trim()}>
          Send
        </button>
      </div>
    </div>
  );
}
