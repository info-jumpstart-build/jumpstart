// Everything behind a list page: loads one page of rows from GET <path>/page, and
// supplies the column filters, the rows-per-page box and the links between pages.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useApiClient, openNotificationStream } from "../api/apiClient";
import { FilterCells, toConditions, type Choices, type FilterColumn, type Filters } from "./columnFilters";
import "./columnFilters.css";
import "./listPage.css";

const PAGE_SIZES = [25, 50, 100];
// Shown as "All"; the server also takes 0 to mean no limit.
const ALL = 0;

// How long to wait for more typing, or more changes on the server, before loading.
const TYPING_DELAY = 300;
const CHANGES_DELAY = 500;

interface ListResponse<T> {
  rows: T[];
  total: number;
  choices: Choices;
}

// Matches the server's PropertyUpdateMessage -- PascalCase field names and all,
// since it is serialized once and shared verbatim by every client.
interface PropertyUpdateMessage {
  DomainObjectName: string;
  InstanceId: number;
  JsonData: string;
  Timestamp: string;
}

// Passed on to DataTable, which places the parts.
export interface ListControls {
  filterCells: ReactNode;
  header: ReactNode;
  footer: ReactNode;
  filtered: boolean;
}

interface Settings {
  size: number;
  filters: Filters;
}

function loadSettings(key: string): Settings {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "{}") as Partial<Settings>;
    const size = saved.size ?? PAGE_SIZES[0];
    return { size: size === ALL || PAGE_SIZES.includes(size) ? size : PAGE_SIZES[0], filters: saved.filters ?? {} };
  } catch {
    return { size: PAGE_SIZES[0], filters: {} };
  }
}

// The page number is in the address (?page=2), so the browser's Back button works
// and an edit page can return to it. The page size and the filters are remembered
// for each list, separately in each browser tab. columns must be a constant.
export function useListPage<T>(path: string, domainObject: string, columns: FilterColumn[]) {
  const api = useApiClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Math.floor(Number(searchParams.get("page"))) || 1);

  const settingsKey = `list.${domainObject}`;
  const [settings, setSettings] = useState<Settings>(() => loadSettings(settingsKey));
  // What is in the filter boxes: ahead of settings.filters while typing.
  const [typed, setTyped] = useState<Filters>(settings.filters);
  const typingTimer = useRef<number | undefined>(undefined);

  const [result, setResult] = useState<{ rows: T[]; total: number; offset: number } | null>(null);
  const [choices, setChoices] = useState<Choices | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);
  const choicesLoaded = useRef(false);

  // As text, so that a filter which changes nothing (one not valid yet) loads nothing.
  const conditions = useMemo(() => JSON.stringify(toConditions(columns, settings.filters)), [columns, settings.filters]);
  const { size } = settings;
  const offset = size === ALL ? 0 : (page - 1) * size;

  const goToPage = useCallback(
    (target: number) => setSearchParams(target > 1 ? { page: String(target) } : {}, { replace: true }),
    [setSearchParams],
  );

  useEffect(() => {
    let cancelled = false;
    const query = new URLSearchParams({ limit: String(size), offset: String(offset) });
    if (conditions !== "[]") query.set("filter", conditions);
    const choiceColumns = columns.filter((column) => column.filter === "choice").map((column) => column.key);
    if (!choicesLoaded.current && choiceColumns.length > 0) query.set("choices", choiceColumns.join(","));

    api
      .get<ListResponse<T>>(`${path}/page?${query}`)
      .then((data) => {
        if (cancelled) return;
        if (!choicesLoaded.current) {
          choicesLoaded.current = true;
          setChoices(data.choices);
        }
        setError(null);
        // Past the end, because rows were removed or the address is old.
        if (data.rows.length === 0 && data.total > 0 && size !== ALL) {
          goToPage(Math.ceil(data.total / size));
          return;
        }
        setResult({ rows: data.rows, total: data.total, offset });
      })
      .catch((err: Error) => {
        if (!cancelled) setError(`The list could not be loaded: ${err.message}`);
      });

    return () => {
      cancelled = true;
    };
  }, [api, path, columns, size, offset, conditions, reloads, goToPage]);

  // Real-time updates arrive over Server-Sent Events. Any change can move rows in or
  // out of this page, so the page is loaded again, once for a burst of changes.
  // Opening the stream is async (it first mints a ticket), so this guards against
  // the cleanup running before that finishes.
  useEffect(() => {
    let cancelled = false;
    let source: EventSource | null = null;
    let timer: number | undefined;

    openNotificationStream(api)
      .then((opened) => {
        if (cancelled) {
          opened.close();
          return;
        }
        source = opened;
        source.addEventListener("PropertyUpdated", (event: MessageEvent<string>) => {
          const message = JSON.parse(event.data) as PropertyUpdateMessage;
          if (message.DomainObjectName !== domainObject || timer !== undefined) return;
          timer = window.setTimeout(() => {
            timer = undefined;
            setReloads((n) => n + 1);
          }, CHANGES_DELAY);
        });
      })
      .catch((err) => console.error(`${domainObject} list: error opening notification stream`, err));

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      source?.close();
    };
  }, [api, domainObject]);

  useEffect(() => () => window.clearTimeout(typingTimer.current), []);

  // A different page size or filter makes a different set of pages: start at the first.
  function applySettings(next: Settings) {
    window.clearTimeout(typingTimer.current);
    sessionStorage.setItem(settingsKey, JSON.stringify(next));
    setSettings(next);
    if (page > 1) goToPage(1);
  }

  function changeFilter(key: string, value: string) {
    const next = { ...typed };
    if (value === "") delete next[key];
    else next[key] = value;
    setTyped(next);
    window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => applySettings({ size, filters: next }), TYPING_DELAY);
  }

  function clearFilters() {
    setTyped({});
    applySettings({ size, filters: {} });
  }

  const total = result?.total ?? 0;
  const lastPage = size === ALL ? 1 : Math.max(1, Math.ceil(total / size));
  const links = lastPage > 1 && (
    <nav className="list-links" aria-label="List pages">
      <PageLink page={page - 1} enabled={page > 1} rel="prev">
        ‹ Previous
      </PageLink>
      <PageLink page={page + 1} enabled={page < lastPage} rel="next">
        Next ›
      </PageLink>
    </nav>
  );

  const header = (
    <>
      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}
      <div className="list-header">
        <label className="list-size">
          Rows per page
          <select
            className="form-select form-select-sm"
            value={size}
            onChange={(e) => applySettings({ size: Number(e.target.value), filters: typed })}
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value={ALL}>All</option>
          </select>
        </label>
        <span role="status">
          {result &&
            (result.rows.length === 0
              ? "0 rows"
              : `${result.offset + 1}–${result.offset + result.rows.length} of ${total}`)}
        </span>
        {links}
        {Object.keys(typed).length > 0 && (
          <button type="button" className="btn btn-link btn-sm" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>
    </>
  );

  const listControls: ListControls = {
    filterCells: <FilterCells columns={columns} filters={typed} choices={choices} onChange={changeFilter} />,
    header,
    footer: links,
    filtered: conditions !== "[]",
  };

  return { rows: result?.rows ?? null, listControls };
}

interface PageLinkProps {
  page: number;
  enabled: boolean;
  rel: string;
  children: ReactNode;
}

function PageLink({ page, enabled, rel, children }: PageLinkProps) {
  if (!enabled) return <span className="list-link-off">{children}</span>;
  return (
    <Link to={{ search: page > 1 ? `?page=${page}` : "" }} rel={rel}>
      {children}
    </Link>
  );
}
