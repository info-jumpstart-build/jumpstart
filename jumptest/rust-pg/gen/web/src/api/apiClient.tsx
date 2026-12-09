// The Node/React analogue of Blazor's named "RemoteAPI" HttpClient
// (builder.Services.AddHttpClient("RemoteAPI", ...).AddHttpMessageHandler(...)):
// a single fetch wrapper, scoped to the app via React context, that prefixes
// every call with the configured apiBaseUrl and attaches the Auth0 access
// token as a Bearer header, the same way AuthorizationMessageHandler does.
// (.tsx, not .ts: ApiClientProvider below renders JSX.)
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useAuth0 } from "@auth0/auth0-react";

export interface ApiClient {
  // Mirrors HttpClient.BaseAddress -- exposed so callers (e.g. list pages
  // opening the SSE notification stream) can build a full URL themselves
  // instead of going through get/post/put/del.
  readonly baseUrl: string;
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body: unknown): Promise<T>;
  put<T>(path: string, body: unknown): Promise<T>;
  del(path: string): Promise<void>;
  // The bearer token this client would attach to a normal request, or
  // `undefined` for --noauth. Exposed for callers that can't go through
  // get/post/put/del themselves -- currently just chatClient's streamed
  // POST (fetch's ReadableStream body reader is how it streams the
  // response, so it builds the request by hand rather than through this
  // client's own json-in/json-out request()).
  authHeader(): Promise<string | undefined>;
}

function createApiClient(baseUrl: string, getAccessToken: () => Promise<string | undefined>): ApiClient {
  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const token = await getAccessToken();
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers ?? {}),
      },
    });

    if (!response.ok) {
      // The server's error body (set by api's error_response) is plain text
      // with the actual LogicError message -- e.g. "Principal x is not
      // authorized for Schedule.put." or a DB error -- not just a status
      // code. Fold it into the thrown message so a failed save surfaces the
      // real reason (to whoever logs/displays err.message) instead of just
      // "403 Forbidden".
      const detail = await response.text().catch(() => "");
      throw new Error(
        `${init?.method ?? "GET"} ${path} failed: ${response.status} ${response.statusText}${detail ? ` - ${detail}` : ""}`,
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  return {
    baseUrl,
    get: <T,>(path: string) => request<T>(path),
    post: <T,>(path: string, body: unknown) => request<T>(path, { method: "POST", body: JSON.stringify(body) }),
    put: <T,>(path: string, body: unknown) => request<T>(path, { method: "PUT", body: JSON.stringify(body) }),
    del: (path: string) => request<void>(path, { method: "DELETE" }),
    authHeader: () => getAccessToken(),
  };
}

const ApiClientContext = createContext<ApiClient | null>(null);

export function ApiClientProvider({
  apiBaseUrl,
  children,
}: {
  apiBaseUrl: string;
  children: ReactNode;
}) {
  const { getAccessTokenSilently } = useAuth0();

  const client = useMemo(
    // Wrapped rather than passed directly: newer @auth0/auth0-react 2.x
    // overloads getAccessTokenSilently (the first overload requires options),
    // so it no longer assigns to a zero-arg function type as-is.
    () => createApiClient(apiBaseUrl, () => getAccessTokenSilently()),
    [apiBaseUrl, getAccessTokenSilently],
  );

  return <ApiClientContext.Provider value={client}>{children}</ApiClientContext.Provider>;
}

export function useApiClient(): ApiClient {
  const client = useContext(ApiClientContext);
  if (!client) {
    throw new Error("useApiClient must be used within an ApiClientProvider");
  }
  return client;
}

/**
 * Opens the SSE notification stream. The browser's native EventSource API
 * cannot attach an Authorization header, so it can't reuse this client's
 * normal fetch-based auth -- instead it first mints a short-lived,
 * single-use ticket over a normal (Authorization-header-gated) POST, then
 * opens the stream with that ticket as a query param. See the API server's
 * stream-ticket handler (Rust: notification_stream_ticket in
 * main.generated.rs; .NET: NotificationController.MintStreamTicket) for why
 * a ticket, not the access token itself, travels in the URL.
 */
export async function openNotificationStream(api: ApiClient): Promise<EventSource> {
  const { ticket } = await api.post<{ ticket: string }>("/api/Notification/stream-ticket", {});
  return new EventSource(`${api.baseUrl}/api/Notification/stream?ticket=${encodeURIComponent(ticket)}`);
}
