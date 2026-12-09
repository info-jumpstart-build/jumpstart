import { useEffect, useMemo, useState, type FormEventHandler, type ReactNode } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useApiClient } from "../api/apiClient";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import TabControl, { type TabItem } from "../components/TabControl";
import "../styles/editForm.css";

// Raw shape sent/received by GET|POST|PUT /api/testplan[/{id}] -- matches
// the TestPlan domain class generated for the dotnet/rust servers (every
// attribute, unlike the *View interface the list page works with).
export interface TestPlan {
  id: number;
  name: string;
  description: string | null;
  is_active: number;
  created_by: string;
  last_updated: string;
  last_updated_by: string;
  txn_id: number;
}

// History rows are the same shape as the live record (see
// shared/dotnet/domain/template.generated.cs.cshtml's "TestPlanHistory : TestPlan").
export type TestPlanHistory = TestPlan;


// Raw shape returned by GET /api/testplan/{id}/{child}_{role} for the
// "TestCase" child relationship(s) below.
interface TestCaseRow {
  id: number;
  test_plan_id: number;
  code: string;
  area: string;
  title: string;
  preconditions: string;
  steps: string;
  expected_result: string;
  priority: string;
  component: string;
  is_active: number;
  created_by: string;
  last_updated: string;
  last_updated_by: string;
  txn_id: number;
}

// Raw shape returned by GET /api/testplan/{id}/{child}_{role} for the
// "TestRun" child relationship(s) below.
interface TestRunRow {
  id: number;
  name: string;
  test_plan_id: number;
  run_at: string;
  run_by: string;
  notes: string;
  is_active: number;
  created_by: string;
  last_updated: string;
  last_updated_by: string;
  txn_id: number;
}

// Matches EnumHelper (shared/dotnet/common/EnumHelper.cs.cshtml): the option
// list behind every FK/enum dropdown.
interface EnumOption {
  id: number;
  rwkString: string;
}


interface FormField {
  key: string;
  label: string;
  kind: "string" | "number" | "boolean" | "date" | "enum";
  fkVar: string;
  isGlobal: boolean;
  isId: boolean;
  isNullable: boolean;
}

const FORM_FIELDS: FormField[] = [
  { key: "id", label: "Test Plan ID", kind: "number", fkVar: "", isGlobal: false, isId: true, isNullable: false },
  { key: "name", label: "Name", kind: "string", fkVar: "", isGlobal: false, isId: false, isNullable: false },
  { key: "description", label: "Description", kind: "string", fkVar: "", isGlobal: false, isId: false, isNullable: true },
  { key: "is_active", label: "Active", kind: "number", fkVar: "", isGlobal: true, isId: false, isNullable: false },
  { key: "created_by", label: "Created By", kind: "string", fkVar: "", isGlobal: true, isId: false, isNullable: false },
  { key: "last_updated", label: "Last Updated", kind: "date", fkVar: "", isGlobal: true, isId: false, isNullable: false },
  { key: "last_updated_by", label: "Last Updated By", kind: "string", fkVar: "", isGlobal: true, isId: false, isNullable: false },
  { key: "txn_id", label: "Txn Id", kind: "number", fkVar: "", isGlobal: true, isId: false, isNullable: false },
];

const OWN_COLUMNS: DataTableColumn[] = [
  { key: "id", label: "Test Plan ID" },
  { key: "name", label: "Name" },
  { key: "description", label: "Description" },
  { key: "is_active", label: "Active" },
  { key: "created_by", label: "Created By" },
  { key: "last_updated", label: "Last Updated" },
  { key: "last_updated_by", label: "Last Updated By" },
];


const TESTCASE_COLUMNS: DataTableColumn[] = [
  { key: "id", label: "Test Case ID" },
  { key: "code", label: "Code" },
  { key: "area", label: "Area" },
  { key: "title", label: "Title" },
  { key: "preconditions", label: "Preconditions" },
  { key: "steps", label: "Steps" },
  { key: "expected_result", label: "Expected Result" },
  { key: "priority", label: "Priority" },
  { key: "component", label: "Component" },
  { key: "is_active", label: "Active" },
  { key: "created_by", label: "Created By" },
  { key: "last_updated", label: "Last Updated" },
  { key: "last_updated_by", label: "Last Updated By" },
];

const TESTRUN_COLUMNS: DataTableColumn[] = [
  { key: "id", label: "Test Run ID" },
  { key: "name", label: "Name" },
  { key: "run_at", label: "Run At" },
  { key: "run_by", label: "Run By" },
  { key: "notes", label: "Notes" },
  { key: "is_active", label: "Active" },
  { key: "created_by", label: "Created By" },
  { key: "last_updated", label: "Last Updated" },
  { key: "last_updated_by", label: "Last Updated By" },
];

// Read-only display text for global/audit fields (field.isGlobal below) --
// same null/blank handling as DataTable.tsx.cshtml's formatValue, plus a
// friendlier Yes/No for booleans like is_active.
function formatReadOnlyValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

// `null` for a nullable enum/FK field left unselected -- not `0`. Early on,
// this defaulted every "enum" field to `0` unconditionally, which is a real
// row id-shaped value, not an absence: the `<select>` below happened to
// *display* as "-- Select --" for it too (0 matches no real `<option>`, so
// the browser just falls back to showing the first one), so the field
// looked empty while silently carrying 0 all the way into the INSERT --
// landing in a FK column that doesn't enforce referential integrity, so it
// never errored, it just left that row's joined display columns (e.g. a
// status name/image) permanently blank. A nullable field now defaults to
// (and can be explicitly reset to) `null`, which actually serializes as
// JSON null -- what an `Option<_>` column on the Rust side expects for
// "no value," rather than a number that happens to match no real row.
function defaultValueForKind(kind: FormField["kind"], isNullable: boolean): string | number | boolean | null {
  switch (kind) {
    // Only a "enum" (FK/parent) field's 0 is a phantom row reference --
    // plain "number" fields (e.g. a sort sequence) have no such row to
    // misreference, so 0 stays a perfectly good default regardless of
    // nullability.
    case "enum":
      return isNullable ? null : 0;
    case "number":
      return 0;
    case "boolean":
      return false;
    default:
      return isNullable ? null : "";
  }
}

function createEmptyTestPlan(): TestPlan {
  // Plain index-signature object type here (rather than a generic
  // Record-of-string-to-unknown type) -- RazorLight's markup parser can
  // mistake a bare generic type argument for the start of an HTML/JSX tag
  // when it appears in markup mode, so every such generic in this file is
  // written to avoid a bare angle bracket following an identifier.
  const obj: { [key: string]: unknown } = {};
  for (const field of FORM_FIELDS) {
    obj[field.key] = defaultValueForKind(field.kind, field.isNullable);
  }
  return obj as unknown as TestPlan;
}

// Not written as a generic function (only ever called with FORM_FIELDS
// below) -- a bare type-parameter angle bracket here trips the same
// RazorLight tag-detection issue described above.
function chunkFormFields(items: FormField[], size: number): FormField[][] {
  const rows: FormField[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

export default function EditTestPlan() {
  const api = useApiClient();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();
  const id = params.id ? Number(params.id) : null;

  const returnUrl = useMemo(() => new URLSearchParams(location.search).get("returnUrl"), [location.search]);

  const [formData, setFormData] = useState<TestPlan>(() => createEmptyTestPlan());
  const [historyList, setHistoryList] = useState<TestPlanHistory[] | null>(null);
  const [enumOptions, setEnumOptions] = useState({} as { [key: string]: EnumOption[] });
  const [activeTab, setActiveTab] = useState(0);
  // A failed save used to be invisible -- the catch below only logged to the
  // console, and the unconditional navigate() after it sent the user back to
  // the list looking exactly like a successful save. Track the message so
  // the form can show it and, critically, stay put instead of navigating
  // away on failure.
  const [saveError, setSaveError] = useState<string | null>(null);
  const [activeChildTab, setActiveChildTab] = useState(0);
  const [testcase_test_planList, set_testcase_test_planList] = useState<TestCaseRow[] | null>(null);
  const [testrun_test_planList, set_testrun_test_planList] = useState<TestRunRow[] | null>(null);

  // Loads the record (plus history/children) when editing an existing row;
  // resets to a blank record when navigating to the "create" route.
  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (id == null) {
        setFormData(createEmptyTestPlan());
        setHistoryList(null);
        return;
      }

      try {
        const record = await api.get<TestPlan>(`/api/testplan/${id}`);
        if (!cancelled) setFormData(record);
      } catch (err) {
        console.error("EditTestPlan: error loading record", err);
      }

      try {
        const history = await api.get<TestPlanHistory[]>(`/api/testplan/${id}/history`);
        if (!cancelled) setHistoryList(history);
      } catch (err) {
        console.error("EditTestPlan: error loading history", err);
        if (!cancelled) setHistoryList([]);
      }

      try {
        const testcase_test_plan = await api.get<TestCaseRow[]>(
          `/api/testplan/${id}/testcase_test_plan`,
        );
        if (!cancelled) set_testcase_test_planList(testcase_test_plan);
      } catch (err) {
        console.error("EditTestPlan: error loading testcase_test_plan", err);
        if (!cancelled) set_testcase_test_planList([]);
      }

      try {
        const testrun_test_plan = await api.get<TestRunRow[]>(
          `/api/testplan/${id}/testrun_test_plan`,
        );
        if (!cancelled) set_testrun_test_planList(testrun_test_plan);
      } catch (err) {
        console.error("EditTestPlan: error loading testrun_test_plan", err);
        if (!cancelled) set_testrun_test_planList([]);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, api]);

  // Enum/parent dropdown options -- needed for both create and edit, same as
  // Blazor's LoadEnumData() (called unconditionally in OnParametersSetAsync).
  useEffect(() => {
    let cancelled = false;

    Promise.all(
      FORM_FIELDS.filter((f) => f.kind === "enum").map(async (field) => {
        const options = (await api.get(`/api/${field.fkVar}/enum`)) as EnumOption[];
        return [field.key, options] as const;
      }),
    )
      .then((entries) => {
        if (!cancelled) setEnumOptions(Object.fromEntries(entries));
      })
      .catch((err) => console.error("EditTestPlan: error loading enum options", err));

    return () => {
      cancelled = true;
    };
  }, [api]);

  function setField(key: string, value: string | number | boolean | null) {
    setFormData((current) => ({ ...current, [key]: value }));
  }

  // Typed via the FormEventHandler variable annotation (using its default
  // type parameter) rather than an inline generic FormEvent parameter
  // annotation -- same bare-generic issue as elsewhere in this file.
  const handleSubmit: FormEventHandler = async (e) => {
    e.preventDefault();
    setSaveError(null);
    try {
      if (id == null) {
        await api.post<TestPlan>("/api/testplan", formData);
      } else {
        await api.put<TestPlan>(`/api/testplan/${id}`, formData);
      }
    } catch (err) {
      // Stay on the form and show why -- navigating away here (the previous
      // behavior) made a failed save look identical to a successful one,
      // with the real reason only ever reaching the browser console.
      console.error("EditTestPlan: error saving testplan", err);
      setSaveError(err instanceof Error ? err.message : String(err));
      return;
    }

    navigate(returnUrl ?? "/testplan");
  };

  function handleCancel() {
    navigate(returnUrl ?? "/testplan");
  }

  // Soft delete -- DELETE /api/testplan/{id} sets is_active=0 server-side
  // (see TestPlanLogic.delete() / server/dotnet/api/template.api.generated.cs.cshtml's
  // Delete action), it doesn't remove the row. Only meaningful for an
  // existing record, so the button below is hidden while creating a new one.
  async function handleDelete() {
    if (id == null) return;
    // window.confirm here (rather than a custom modal) matches the plain
    // browser confirm() the Blazor Edit page uses via JS interop below --
    // keeps both clients' delete confirmation behavior identical.
    if (!window.confirm(`Delete this Test Plan? This cannot be undone.`)) return;
    try {
      await api.del(`/api/testplan/${id}`);
    } catch (err) {
      console.error("EditTestPlan: error deleting testplan", err);
      return;
    }
    navigate(returnUrl ?? "/testplan");
  }

  const rwkString = [formData.name]
    .filter((v) => v !== null && v !== undefined && v !== "")
    .join(" ");

  // The "id" field is dropped from the form entirely while creating a new
  // record (there's no id yet) and rendered read-only below while editing an
  // existing one -- see the isId comment on formFields above.
  const visibleFields = id == null ? FORM_FIELDS.filter((f) => !f.isId) : FORM_FIELDS;
  const fieldRows = chunkFormFields(visibleFields, 3);
  const values = formData as unknown as { [key: string]: unknown };

  const editTabContent: ReactNode = (
    <form onSubmit={handleSubmit}>
      {saveError && (
        <div className="alert alert-danger" role="alert">
          {saveError}
        </div>
      )}
      <div className="form-group">
        <table className="table table-borderless">
          <tbody>
            {fieldRows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((field) => (
                  <td key={field.key} style={{ width: "33%", padding: "0.5rem" }}>
                    <div className="mb-2">
                      <label htmlFor={field.key} className="form-label">
                        {field.label}
                      </label>
                      {field.isGlobal || field.isId ? (
                        <div id={field.key} className="form-control-plaintext">
                          {formatReadOnlyValue(values[field.key])}
                        </div>
                      ) : field.kind === "enum" ? (
                        <select
                          id={field.key}
                          className="form-control"
                          value={String(values[field.key] ?? "")}
                          onChange={(e) =>
                            setField(field.key, e.target.value === "" ? (field.isNullable ? null : 0) : Number(e.target.value))
                          }
                        >
                          <option value="">-- Select --</option>
                          {(enumOptions[field.key] ?? []).map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.rwkString}
                            </option>
                          ))}
                        </select>
                      ) : field.kind === "boolean" ? (
                        <input
                          id={field.key}
                          type="checkbox"
                          className="form-check-input"
                          checked={Boolean(values[field.key])}
                          onChange={(e) => setField(field.key, e.target.checked)}
                        />
                      ) : field.kind === "number" ? (
                        <input
                          id={field.key}
                          type="number"
                          className="form-control"
                          value={String(values[field.key] ?? 0)}
                          onChange={(e) => setField(field.key, Number(e.target.value) || 0)}
                        />
                      ) : field.kind === "date" ? (
                        <input
                          id={field.key}
                          type="date"
                          className="form-control"
                          value={String(values[field.key] ?? "").slice(0, 10)}
                          onChange={(e) => setField(field.key, e.target.value)}
                        />
                      ) : (
                        <input
                          id={field.key}
                          type="text"
                          className="form-control"
                          value={String(values[field.key] ?? "")}
                          onChange={(e) => setField(field.key, e.target.value)}
                        />
                      )}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mb-3 d-flex justify-content-between align-items-center">
        <div>
          <button type="submit" className="btn btn-primary">
            Save
          </button>
          <button type="button" className="btn btn-secondary ms-2" onClick={handleCancel}>
            Cancel
          </button>
        </div>
        {id != null && (
          <button
            type="button"
            className="btn"
            style={{ backgroundColor: "#8b0000", color: "#fff" }}
            onClick={handleDelete}
          >
            Delete
          </button>
        )}
      </div>
    </form>
  );

  const historyTabContent: ReactNode = (
    <div className="mt-3">
      <div className="alert alert-info">History records: {historyList?.length ?? 0}</div>
      <DataTable data={historyList} columns={OWN_COLUMNS} showActions={false} showAddButton={false} />
    </div>
  );

  const editTabs: TabItem[] = [
    { title: "Edit", content: editTabContent },
    { title: "History", content: historyTabContent },
  ];


  const childTabs: TabItem[] = [

    {
      title: "Test Case",
      content: (
        <div className="mt-3">
          <div className="alert alert-info">
            Test Plan records: {testcase_test_planList?.length ?? 0}
          </div>
          <DataTable
            data={testcase_test_planList}
            columns={TESTCASE_COLUMNS}
            showActions={false}
            showAddButton={false}
            onEdit={(item) => {
              const childReturnUrl = encodeURIComponent(location.pathname);
              navigate(`/edit-testcase/${item.id}?returnUrl=${childReturnUrl}`);
            }}
          />
        </div>
      ),
    },

    {
      title: "Test Run",
      content: (
        <div className="mt-3">
          <div className="alert alert-info">
            Test Plan records: {testrun_test_planList?.length ?? 0}
          </div>
          <DataTable
            data={testrun_test_planList}
            columns={TESTRUN_COLUMNS}
            showActions={false}
            showAddButton={false}
            onEdit={(item) => {
              const childReturnUrl = encodeURIComponent(location.pathname);
              navigate(`/edit-testrun/${item.id}?returnUrl=${childReturnUrl}`);
            }}
          />
        </div>
      ),
    },

  ];

  return (
    <>
      {id == null ? <h3>Create Test Plan</h3> : <h3>Edit Test Plan {rwkString}</h3>}

      <TabControl id="editTabs" tabs={editTabs} activeTab={activeTab} onTabChanged={setActiveTab} />

      <div className="mt-4">
        <h4>Related Records</h4>
        <TabControl id="childTabs" tabs={childTabs} activeTab={activeChildTab} onTabChanged={setActiveChildTab} />
      </div>
    </>
  );
}
