// Column-heading filters for the list pages (see listPage.tsx). What is typed is
// turned into conditions here; the server applies them, so that they cover every
// page of the list and not only the rows on screen.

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

// What was typed or chosen, by column key. A chosen value starts with "=", which
// tells it from text typed into the box a long drop-down list is replaced by.
export type Filters = { [key: string]: string };

// The distinct values of each choice column. One with too many has no entry.
export type Choices = { [key: string]: string[] };

// Matches the server's ListFilter.
export interface Condition {
  column: string;
  op: "contains" | "is" | "eq" | "gt" | "ge" | "lt" | "le";
  value: string;
}

export function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" && value === "{}") return "";
  return String(value);
}

const HELP = {
  text: { placeholder: "Contains...", title: "Shows rows containing this text" },
  number: { placeholder: "e.g. >5", title: "Examples: 5   >5   >=5   <5   <=5   5..10" },
  date: { placeholder: "e.g. 2026-12", title: "Examples: 2026-12   2026-12-31   >=2026-01-15   2026-01-01..2026-03-31" },
};

// A typed bound covers from "first" up to, but not including, "next". For a number
// there is no next one, so "next" is null.
interface Bound {
  first: string;
  next: string | null;
}

function parseNumber(text: string): Bound | null {
  const cleaned = text.replace(/[,\s]/g, "").replace(/^(-?)\./, "$10.");
  return /^-?\d{1,30}(\.\d{1,30})?$/.test(cleaned) ? { first: cleaned, next: null } : null;
}

function parseDate(text: string): Bound | null {
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:[T ](\d{2})(?::(\d{2})(?::(\d{2}))?)?)?)?)?$/.exec(text.trim());
  if (!match) return null;
  const parts = match.slice(1).filter((part) => part !== undefined).map(Number);
  const [year, month = 1, day = 1, hour = 0, minute = 0, second = 0] = parts;

  // UTC throughout, so the browser's time zone never shifts what was typed.
  const at = (...p: [number, number, number, number, number, number]) => new Date(Date.UTC(...p));
  const text19 = (date: Date) => date.toISOString().slice(0, 19);
  const first = at(year, month - 1, day, hour, minute, second);
  // Date.UTC turns 31 February into a day in March: refuse it instead.
  const typed = [year, month, day, hour, minute, second].map((n) => String(n).padStart(2, "0"));
  if (year < 1000 || year > 9998 || text19(first) !== `${typed.slice(0, 3).join("-")}T${typed.slice(3).join(":")}`) return null;

  const step = (index: number) => (parts.length - 1 === index ? 1 : 0);
  const next = at(year + step(0), month - 1 + step(1), day + step(2), hour + step(3), minute + step(4), second + step(5));
  return { first: text19(first), next: text19(next) };
}

function rangeConditions(column: string, text: string, parse: (text: string) => Bound | null): Condition[] | null {
  const from = (bound: Bound): Condition => ({ column, op: "ge", value: bound.first });
  const upTo = (bound: Bound): Condition =>
    bound.next === null ? { column, op: "le", value: bound.first } : { column, op: "lt", value: bound.next };

  const range = text.split("..");
  if (range.length === 2) {
    const start = parse(range[0]);
    const end = parse(range[1]);
    return start && end ? [from(start), upTo(end)] : null;
  }

  const [, operator, rest] = /^(>=|<=|>|<|=)?(.*)$/.exec(text) ?? [];
  const bound = parse(rest ?? "");
  if (!bound) return null;
  switch (operator) {
    case ">":
      return [bound.next === null ? { column, op: "gt", value: bound.first } : { column, op: "ge", value: bound.next }];
    case ">=":
      return [from(bound)];
    case "<":
      return [{ column, op: "lt", value: bound.first }];
    case "<=":
      return [upTo(bound)];
    default:
      return bound.next === null ? [{ column, op: "eq", value: bound.first }] : [from(bound), upTo(bound)];
  }
}

// The conditions for one column, or null if what was typed is not (yet) a valid filter.
function columnConditions(column: FilterColumn, typed: string): Condition[] | null {
  const text = typed.trim();
  switch (column.filter) {
    case "number":
      return rangeConditions(column.key, text, parseNumber);
    case "date":
      return rangeConditions(column.key, text, parseDate);
    case "choice":
      if (typed.startsWith("=")) return [{ column: column.key, op: "is", value: typed.slice(1) }];
      return [{ column: column.key, op: "contains", value: text }];
    default:
      return [{ column: column.key, op: "contains", value: text }];
  }
}

// The conditions for every valid filter; one that is not valid is left out.
export function toConditions(columns: FilterColumn[], filters: Filters): Condition[] {
  return columns.flatMap((column) => {
    const typed = filters[column.key];
    return typed?.trim() ? (columnConditions(column, typed) ?? []) : [];
  });
}

interface FilterCellsProps {
  columns: FilterColumn[];
  filters: Filters;
  // Null until loaded.
  choices: Choices | null;
  onChange: (key: string, value: string) => void;
}

// Cells for a second heading row, one per column.
export function FilterCells({ columns, filters, choices, onChange }: FilterCellsProps) {
  return columns.map((column) => {
    const value = filters[column.key] ?? "";
    const name = `Filter ${column.label}`;

    if (column.filter === "choice" && (choices === null || choices[column.key])) {
      const values = choices?.[column.key] ?? [];
      const chosen = value.slice(1);
      return (
        <th key={column.key}>
          <select
            className={`form-select form-select-sm column-filter ${value ? "column-filter-on" : ""}`}
            aria-label={name}
            value={value}
            onChange={(e) => onChange(column.key, e.target.value)}
          >
            <option value="">All</option>
            {/* Keeps a chosen value visible while loading, or once no row has it. */}
            {value !== "" && !values.includes(chosen) && <option value={value}>{chosen || "(Blank)"}</option>}
            {values.map((v) => (
              <option key={v} value={`=${v}`}>
                {v || "(Blank)"}
              </option>
            ))}
          </select>
        </th>
      );
    }

    const kind = column.filter === "number" || column.filter === "date" ? column.filter : "text";
    const invalid = value.trim() !== "" && columnConditions(column, value) === null;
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
          onChange={(e) => onChange(column.key, e.target.value)}
        />
      </th>
    );
  });
}
