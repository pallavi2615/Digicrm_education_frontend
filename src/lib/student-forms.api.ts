// src/lib/student-forms.api.ts
// Typed client for the FastAPI router mounted at /student-forms (Student Master Registration).
// The backend keeps ONE flat form per tenant (no versions / sections).
// Assumes the router is included under /api/v1 — change BASE if your prefix differs.
import { apiFetch } from "@/lib/api";

const BASE = "/api/v1/student-forms";

// ───────── Constants (mirror backend) ─────────
/** Frontend types accepted by the backend (FRONTEND_TO_DB_TYPE). The backend answers with "phone" / "dropdown". */
export const FIELD_TYPES = [
  "text", "textarea", "number", "email", "phone", "date",
  "dropdown", "radio", "checkbox", "file", "multi_select",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const OPTION_TYPES: FieldType[] = ["dropdown", "radio", "multi_select"];

/** A custom field whose key is one of these is copied to the student profile on submit. */
export const PROFILE_FIELDS = [
  "date_of_birth", "gender", "nationality", "address", "city", "state", "country", "postal_code",
  "guardian_name", "guardian_relationship", "guardian_phone", "guardian_email",
  "emergency_contact_name", "emergency_contact_phone",
  "last_qualification", "previous_institution", "passing_year", "percentage",
  "interested_course", "academic_info",
] as const;

/**
 * Keys that are NOT copied to the profile by the backend, but ARE columns of the student table / list
 * (Course, Branch, Counsellor, Source, Notes, Total fee). The form copies them with PATCH /student/students/{id}
 * right after registration, so the "Course" / "Fee" columns are filled. Use these exact keys when you add the input.
 */
export const STUDENT_TABLE_FIELDS = ["course", "branch", "counsellor", "source", "notes", "fee_total"] as const;
export const isStudentTableField = (key: string) => (STUDENT_TABLE_FIELDS as readonly string[]).includes(key);

/** Created by the backend for every tenant and must stay in the form. Locked in the UI: not editable, movable or removable. */
export const CORE_FIELD_KEYS = ["full_name", "email", "phone"] as const;
export const isCoreField = (key: string) => (CORE_FIELD_KEYS as readonly string[]).includes(key);

/** The backend removes these three old sample fields from every form on load, so they cannot be used as custom keys. */
export const RESERVED_FIELD_KEYS = ["date_of_birth", "gender", "address"] as const;

// ───────── Types ─────────
export type OptionItem = string | { value: string; label?: string };

/** Shape returned by GET /form, PUT /form, POST /fields and GET /config. */
export type FormField = {
  id: number;
  name: string;
  label: string;
  type: FieldType;
  required: boolean;
  options: OptionItem[];
  placeholder: string;
};

export type FormConfig = { fields: FormField[] };

/** Body item for PUT /form and POST /fields. Omit `id` for a new field. */
export type FieldInput = {
  id?: number;
  name?: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: OptionItem[];
  placeholder?: string | null;
};

export type SubmitResult = {
  message: string;
  student: { user_id: number; student_number: string; full_name: string; email: string; phone: string; tenant_id: number };
  submission_id: number;
  profile_completion: number;
  temporary_password: string;
  must_change_password: boolean;
};

// ───────── Helpers ─────────
const send = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const optionValue = (o: OptionItem) => (typeof o === "string" ? o : o.value);
export const optionLabel = (o: OptionItem) => (typeof o === "string" ? o : o.label ?? o.value);

/** Same rule as backend make_key(): "Guardian Name" → "guardian_name". Returns "" when nothing usable is left. */
export const makeKey = (value: string) => (value || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

/** "male|Male" per line → option objects. A line without "|" uses the same text for value and label. */
export function parseOptions(text: string): OptionItem[] {
  return text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [value, ...rest] = l.split("|");
    const label = rest.join("|").trim();
    return { value: value.trim(), label: label || value.trim() };
  });
}
export const stringifyOptions = (opts: OptionItem[] | null | undefined) =>
  (opts ?? []).map((o) => (typeof o === "string" ? o : o.label && o.label !== o.value ? `${o.value}|${o.label}` : o.value)).join("\n");

// ───────── Endpoints ─────────
export const studentFormsApi = {
  // Admin form builder (permission student_forms.manage; uses the logged-in user's own tenant)
  /** Current form: Full Name / Email / Phone + custom fields. The backend creates the defaults on first call. */
  getForm: () => apiFetch<{ fields: FormField[] }>(`${BASE}/form`),
  /**
   * Saves the whole form in order. Fields missing from `fields` are soft-deleted, and the backend answers 422 if
   * Full Name / Email / Phone are not included, so always send the complete list (defaults first).
   */
  saveForm: (fields: FieldInput[]) =>
    apiFetch<{ message: string; fields: FormField[] }>(`${BASE}/form`, send("PUT", { fields })),
  addField: (p: FieldInput) => apiFetch<{ message: string; field: FormField }>(`${BASE}/fields`, send("POST", p)),
  deleteField: (id: number) => apiFetch<{ message: string }>(`${BASE}/fields/${id}`, send("DELETE")),

  // Runtime (permission students.create / read / update / submit)
  /** `tenantId` is only needed by users without a tenant (super admin). */
  getConfig: (tenantId?: number | null) =>
    apiFetch<FormConfig>(`${BASE}/config${tenantId ? `?tenant_id=${tenantId}` : ""}`),
  createDraft: (form_data: Record<string, any>, tenantId?: number | null) =>
    apiFetch<{ message: string; submission_id: number; status: string; profile_completion: number }>(
      `${BASE}/drafts`, send("POST", { form_data, tenant_id: tenantId || null })),
  getDraft: (id: number) =>
    apiFetch<{ submission_id: number; form_version_id: number; status: string; form_data: Record<string, any>; profile_completion: number }>(`${BASE}/drafts/${id}`),
  updateDraft: (id: number, form_data: Record<string, any>) =>
    apiFetch<{ message: string; submission_id: number; profile_completion: number }>(`${BASE}/drafts/${id}`, send("PUT", { form_data })),
  submit: (form_data: Record<string, any>, tenantId?: number | null) =>
    apiFetch<SubmitResult>(`${BASE}/submit`, send("POST", { form_data, tenant_id: tenantId || null })),
};