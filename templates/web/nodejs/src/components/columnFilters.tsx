// Column-heading filters for the list pages, shared by DataTable and
// DataTableContextMenu. A list page already holds every row, so filtering
// happens here in the browser, without calling the API again.
import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from "react";
import "./columnFilters.css";

// text:   the value contains what was typed
// number: 5 | >5 | >=5 | <5 | <=5 | 5..10
// date:   the same with ISO dates; a partial one covers the whole period (2026-12)
// choice: a drop-down list of the values in the column
export type FilterKind = "text" | "number" | "date" | "choice";

export interface FilterColumn {
  key: string;
  label: string;
  filter?: FilterKind;
}

export function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" && value === "{}") return "";
  return String(value);
}

type Test = (value: unknown) => boolean;
type Filters = { [key: string]: string };

// Not a value a column can hold, so it cannot be mistaken for one.
const BLANK = "\u0000";

// Beyond this many values a drop-down is harder to use than typing.
const MAX_CHOICES = 200;

const HELP = {
  text: { placeholder: "Contains...", title: "Shows rows containing this text" },
  number: { placeholder: "e.g. >5", title: "Examples: 5   >5   >=5   <5   <=5   5..10" },
  date: { placeholder: "e.g. 2026-12", title: "Examples: 2026-12   2026-12-31   >=2026-01-15   2026-01-01..2026-03-31" },
};

function parseNumber(text: string): number | null {
  const cleaned = text.replace(/,/g, "").trim();
  return cleaned === "" || Number.isNaN(Number(cleaned)) ? null : Number(cleaned);
}

function parseDate(text: string): string | null {
  const cleaned = text.trim().replace(" ", "T");
  return /^\d{4}(-\d{2}(-\d{2}(T\d{2}(:\d{2}(:\d{2})?)?)?)?)?$/.test(cleaned) ? cleaned : null;
}

// Compares a value with a typed bound: negative, zero or positive, as in sort().
// Null when the row has no value.
function compareNumber(value: unknown, bound: number): number | null {
  const text = formatValue(value);
  return text === "" ? null : Number(text) - bound;
}

// Compares only as much of the date as was typed, so <=2026-12-31 includes all of
// that day and 2026-12 is the whole month.
function compareDate(value: unknown, bound: string): number | null {
  const text = formatValue(value).slice(0, bound.length);
  return text === "" ? null : text < bound ? -1 : text > bound ? 1 : 0;
}

function rangeTest<B>(
  text: string,
  parse: (text: string) => B | null,
  compare: (value: unknown, bound: B) => number | null,
): Test | null {
  const check = (bound: B, accept: (order: number) => boolean): Test => (value) => {
    const order = compare(value, bound);
    return order !== null && accept(order);
  };

  const range = text.split("..");
  if (range.length === 2) {
    const from = parse(range[0]);
    const to = parse(range[1]);
    if (from === null || to === null) return null;
    const above = check(from, (order) => order >= 0);
    const below = check(to, (order) => order <= 0);
    return (value) => above(value) && below(value);
  }

  const [, operator, rest] = /^(>=|<=|>|<|=)?(.*)$/.exec(text) ?? [];
  const bound = parse(rest ?? "");
  if (bound === null) return null;
  switch (operator) {
    case ">":
      return check(bound, (order) => order > 0);
    case ">=":
      return check(bound, (order) => order >= 0);
    case "<":
      return check(bound, (order) => order < 0);
    case "<=":
      return check(bound, (order) => order <= 0);
    default:
      return check(bound, (order) => order === 0);
  }
}

// The test for what was typed, or null if it is not (yet) a valid filter.
function createTest(kind: FilterKind, typed: string): Test | null {
  const text = typed.trim();
  switch (kind) {
    case "number":
      return rangeTest(text, parseNumber, compareNumber);
    case "date":
      return rangeTest(text, parseDate, compareDate);
    case "choice":
      return (value) => formatValue(value) === (typed === BLANK ? "" : typed);
    default:
      return (value) => formatValue(value).toLowerCase().includes(text.toLowerCase());
  }
}

function loadFilters(storageKey: string | null): Filters {
  if (!storageKey) return {};
  try {
    return JSON.parse(sessionStorage.getItem(storageKey) ?? "{}") as Filters;
  } catch {
    return {};
  }
}

interface ColumnFilters<T> {
  // The rows that pass every filter. Null while the data is loading.
  rows: T[] | null;
  // Cells for a second heading row, one per column. Null when filters are off.
  cells: ReactNode;
  // The row count and the Clear filters button. Null when filters are off.
  summary: ReactNode;
}

// filterKey turns the filters on and names where they are remembered, so that
// they are still set on returning from an edit page. Each browser tab has its own.
export function useColumnFilters<T>(data: T[] | null, columns: FilterColumn[], filterKey?: string): ColumnFilters<T> {
  const storageKey = filterKey ? `listFilters.${filterKey}` : null;
  const [filters, setFilters] = useState<Filters>(() => loadFilters(storageKey));
  // Keeps typing responsive when the table is long.
  const applied = useDeferredValue(filters);

  useEffect(() => {
    if (storageKey) sessionStorage.setItem(storageKey, JSON.stringify(filters));
  }, [storageKey, filters]);

  // The values offered by each drop-down. A column with too many has no entry,
  // and is filtered by typing instead.
  const choices = useMemo(() => {
    const result: { [key: string]: string[] } = {};
    if (!storageKey) return result;
    for (const column of columns) {
      if (column.filter !== "choice") continue;
      const values = new Set((data ?? []).map((item) => formatValue((item as Record<string, unknown>)[column.key])));
      if (values.size > MAX_CHOICES) continue;
      result[column.key] = [...values].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    }
    return result;
  }, [data, columns, storageKey]);

  const kindOf = (column: FilterColumn): FilterKind =>
    column.filter === "choice" && !choices[column.key] ? "text" : (column.filter ?? "text");

  const rows = useMemo(() => {
    if (!data || !storageKey) return data;
    const tests: [string, Test][] = [];
    for (const column of columns) {
      const typed = applied[column.key];
      const test = typed ? createTest(kindOf(column), typed) : null;
      if (test) tests.push([column.key, test]);
    }
    if (tests.length === 0) return data;
    return data.filter((item) => tests.every(([key, test]) => test((item as Record<string, unknown>)[key])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, columns, applied, choices, storageKey]);

  if (!storageKey) return { rows, cells: null, summary: null };

  function setFilter(key: string, value: string) {
    setFilters((current) => {
      const next = { ...current };
      if (value === "") delete next[key];
      else next[key] = value;
      return next;
    });
  }

  const cells = columns.map((column) => {
    const kind = kindOf(column);
    const value = filters[column.key] ?? "";
    const name = `Filter ${column.label}`;

    if (kind === "choice") {
      const values = choices[column.key];
      // Keeps a chosen value visible while loading, or once no row has it.
      const missing = value !== "" && value !== BLANK && !values.includes(value);
      return (
        <th key={column.key}>
          <select
            className={`form-select form-select-sm column-filter ${value ? "column-filter-on" : ""}`}
            aria-label={name}
            value={value}
            onChange={(e) => setFilter(column.key, e.target.value)}
          >
            <option value="">All</option>
            {(values.includes("") || value === BLANK) && <option value={BLANK}>(Blank)</option>}
            {missing && <option value={value}>{value}</option>}
            {values
              .filter((v) => v !== "")
              .map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
          </select>
        </th>
      );
    }

    const invalid = value !== "" && createTest(kind, value) === null;
    return (
      <th key={column.key}>
        <input
          type="search"
          className={`form-control form-control-sm column-filter column-filter-${kind} ${value ? "column-filter-on" : ""} ${invalid ? "is-invalid" : ""}`}
          aria-label={name}
          aria-invalid={invalid}
          placeholder={HELP[kind].placeholder}
          title={HELP[kind].title}
          autoComplete="off"
          value={value}
          onChange={(e) => setFilter(column.key, e.target.value)}
        />
      </th>
    );
  });

  const anyFilter = columns.some((column) => filters[column.key]);
  const summary = (
    <div className="column-filter-summary">
      <span role="status">
        {data == null
          ? ""
          : anyFilter
            ? `${rows?.length ?? 0} of ${data.length} rows`
            : `${data.length} ${data.length === 1 ? "row" : "rows"}`}
      </span>
      {anyFilter && (
        <button type="button" className="btn btn-link btn-sm" onClick={() => setFilters({})}>
          Clear filters
        </button>
      )}
    </div>
  );

  return { rows, cells, summary };
}
