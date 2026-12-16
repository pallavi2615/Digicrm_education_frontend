// src/lib/college-application.api.ts
// Data layer for "College Application Management" (router prefix /college, mounted at /api/v1).
//   POST   /college/applications                           add a student application to a college review queue
//   GET    /college/applications                           list (college_id required, filters + skip/limit)
//   GET    /college/applications/{id}                      one record
//   PUT    /college/applications/{id}                      edit (full CollegeApplicationCreate body)
//   PATCH  /college/applications/{id}/assign               assign to staff
//   PATCH  /college/applications/{id}/review               review / approve / reject / request info / withdraw
//   PATCH  /college/applications/{id}/priority             change priority
//   GET    /college/applications/{id}/activities           activity timeline
// Form dropdowns (same router, prefix /college/dropdowns):
//   GET /dropdowns/colleges · /programs · /campuses · /academic-sessions · /student-applications  (all but colleges need ?college_id=)
import { apiFetch } from "@/lib/api";

const BASE = "/api/v1/college/applications";

const qs = (p: Record<string, unknown>) => {
  const q = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && q.set(k, String(v)));
  const s = q.toString();
  return s ? `?${s}` : "";
};
const send = <T,>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`${BASE}${path}`, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });

// ── enums (mirror the Pydantic Literals / status values used by the router) ──
export const APPLICATION_SOURCES = ["direct", "agent"] as const;
export const APPLICATION_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
/** Values accepted by PATCH /review. */
export const REVIEW_ACTIONS = ["under_review", "information_requested", "approved", "rejected", "withdrawn"] as const;
/** Every status a record can be in ("submitted" on create, "assigned" after assigning, then the review actions). */
export const REVIEW_STATUSES = ["submitted", "assigned", ...REVIEW_ACTIONS] as const;
/** Once a record reaches one of these, the backend rejects further reviews (400). */
export const FINAL_STATUSES = ["approved", "rejected", "withdrawn"] as const;

export type ApplicationSource = (typeof APPLICATION_SOURCES)[number];
export type ApplicationPriority = (typeof APPLICATION_PRIORITIES)[number];
export type ReviewAction = (typeof REVIEW_ACTIONS)[number];
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const isFinalStatus = (s: string) => (FINAL_STATUSES as readonly string[]).includes(s);

// ── models ──
/** CollegeApplicationOut */
export type CollegeApplication = {
  id: number;
  tenant_id: number;
  college_id: number;
  application_id: number;
  program_id?: number | null;
  campus_id?: number | null;
  academic_session_id?: number | null;
  source: ApplicationSource | string;
  review_status: ReviewStatus | string;
  priority: ApplicationPriority | string;
  assigned_to?: number | null;
  assigned_by?: number | null;
  assigned_at?: string | null;
  remarks?: string | null;
  rejection_reason?: string | null;
  information_requested?: string | null;
  created_by?: number | null;
  updated_by?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
};

/** CollegeApplicationActivityOut */
export type ApplicationActivity = {
  id: number;
  tenant_id: number;
  college_application_id: number;
  action: string;
  old_status?: string | null;
  new_status?: string | null;
  remarks?: string | null;
  performed_by?: number | null;
  created_at?: string | null;
};

/** CollegeApplicationCreate (ids must be > 0). */
export type ApplicationCreate = {
  college_id: number;
  application_id: number;
  program_id?: number;
  campus_id?: number;
  academic_session_id?: number;
  source?: ApplicationSource;
  priority?: ApplicationPriority;
};

/** CollegeApplicationReview. rejection_reason is required for "rejected", information_requested for "information_requested". */
export type ApplicationReview = {
  review_status: ReviewAction;
  remarks?: string;
  rejection_reason?: string;
  information_requested?: string;
};

/** Row of every /college/dropdowns/* endpoint except student-applications. */
export type DropdownOption = { id: number; label: string; college_id?: number };

/** Row of GET /college/dropdowns/student-applications (applications not yet added to this college). */
export type StudentApplicationOption = {
  id: number;                 // same as application_id
  application_id: number;
  application_number: string;
  student_profile_id: number;
  student_number?: string | null;
  student_name: string;
  course?: string | null;
  branch?: string | null;
  status?: string | null;
  label: string;              // "<application_number> - <student name>"
};

export type ApplicationListFilter = {
  college_id: number;                       // required by the backend
  review_status?: string;
  program_id?: number | "";
  campus_id?: number | "";
  academic_session_id?: number | "";
  priority?: string;
  assigned_to?: number | "";
  source?: string;
  /** Matches the student's application number. */
  search?: string;
  skip?: number;
  /** 1–100, default 20. */
  limit?: number;
};

const DD = "/api/v1/college/dropdowns";
const dd = <T,>(path: string, params: Record<string, unknown> = {}) => apiFetch<T>(`${DD}${path}${qs(params)}`);

/** Options for the "Add / edit application" form. Programs are only those that are active and open for applications. */
export const applicationDropdowns = {
  colleges: () => dd<DropdownOption[]>("/colleges"),
  programs: (college_id: number) => dd<DropdownOption[]>("/programs", { college_id }),
  campuses: (college_id: number) => dd<DropdownOption[]>("/campuses", { college_id }),
  sessions: (college_id: number) => dd<DropdownOption[]>("/academic-sessions", { college_id }),
  studentApplications: (college_id: number, p: { search?: string; skip?: number; limit?: number } = {}) =>
    dd<StudentApplicationOption[]>("/student-applications", { college_id, ...p }),
};

export const collegeApplicationApi = {
  list: (f: ApplicationListFilter) => send<CollegeApplication[]>("GET", qs(f)),
  get: (id: number) => send<CollegeApplication>("GET", `/${id}`),
  create: (b: ApplicationCreate) => send<CollegeApplication>("POST", "", b),
  /** PUT replaces the editable fields, so always send the whole form (college_id, application_id, program/campus/session, source, priority). */
  update: (id: number, b: ApplicationCreate) => send<CollegeApplication>("PUT", `/${id}`, b),
  assign: (id: number, assigned_to: number, remarks?: string) =>
    send<CollegeApplication>("PATCH", `/${id}/assign`, { assigned_to, ...(remarks ? { remarks } : {}) }),
  review: (id: number, b: ApplicationReview) => send<CollegeApplication>("PATCH", `/${id}/review`, b),
  setPriority: (id: number, priority: ApplicationPriority) => send<CollegeApplication>("PATCH", `/${id}/priority`, { priority }),
  activities: (id: number) => send<ApplicationActivity[]>("GET", `/${id}/activities`),
};
