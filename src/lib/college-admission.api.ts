// src/lib/college-admission.api.ts
// Data layer for "College Admission Management" (router prefix /college, mounted at /api/v1).
//   POST   /college/admissions                       admit an APPROVED college application (-> status "provisional")
//   GET    /college/admissions                       list (college_id, admission_status, search, skip, limit)
//   GET    /college/admissions/stats                 counts (total / provisional / confirmed / cancelled)
//   GET    /college/admissions/eligible-applications approved applications that have no admission yet
//   GET    /college/admissions/{id}                  one admission
//   PATCH  /college/admissions/{id}                  edit joining_date / remarks (provisional only)
//   PATCH  /college/admissions/{id}/status           confirm / cancel (cancel needs remarks)
//   GET    /college/admissions/{id}/history          activity timeline
import { apiFetch } from "@/lib/api";
import { studentApi } from "@/lib/student-api";
import { collegeApplicationApi, type CollegeApplication } from "@/lib/college-application.api";

const BASE = "/api/v1/college/admissions";

const qs = (p: Record<string, unknown>) => {
  const q = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && q.set(k, String(v)));
  const s = q.toString();
  return s ? `?${s}` : "";
};
const send = <T,>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`${BASE}${path}`, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });

// ── enums ──
export const ADMISSION_STATUSES = ["provisional", "confirmed", "cancelled"] as const;
export type AdmissionStatus = (typeof ADMISSION_STATUSES)[number];
/** Allowed transitions (mirrors the backend): provisional → confirmed | cancelled, confirmed → cancelled, cancelled → nothing. */
export const NEXT_STATUSES: Record<string, ("confirmed" | "cancelled")[]> = {
  provisional: ["confirmed", "cancelled"],
  confirmed: ["cancelled"],
  cancelled: [],
};

// ── models ──
/** CollegeAdmissionOut */
export type CollegeAdmission = {
  id: number;
  tenant_id: number;
  college_id: number;
  college_application_id: number;
  admission_number: string;
  admission_status: AdmissionStatus | string;
  joining_date?: string | null;
  remarks?: string | null;
  cancellation_reason?: string | null;
  created_by?: number | null;
  updated_by?: number | null;
  confirmed_by?: number | null;
  confirmed_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

/** CollegeAdmissionActivityOut */
export type AdmissionActivity = {
  id: number;
  tenant_id: number;
  admission_id: number;
  action: string;
  old_status?: string | null;
  new_status?: string | null;
  remarks?: string | null;
  performed_by?: number | null;
  created_at?: string | null;
};

export type AdmissionStats = { total_admissions: number; provisional: number; confirmed: number; cancelled: number };

/** One row of GET /admissions/eligible-applications → applications[] */
export type EligibleApplication = {
  college_application_id: number;
  tenant_id: number;
  college_id: number;
  application_id: number;
  program_id?: number | null;
  campus_id?: number | null;
  academic_session_id?: number | null;
  source: string;
  review_status: string;
};
export type EligiblePage = { total: number; skip: number; limit: number; applications: EligibleApplication[] };

export type AdmissionListFilter = { college_id?: number | ""; admission_status?: string; search?: string; skip?: number; limit?: number };

export const collegeAdmissionApi = {
  list: (f: AdmissionListFilter) => send<CollegeAdmission[]>("GET", qs(f)),
  stats: (college_id?: number | "") => send<AdmissionStats>("GET", `/stats${qs({ college_id })}`),
  /** NOTE: the backend must declare this route BEFORE "/admissions/{admission_id}" or it is shadowed (422). */
  eligible: (f: { college_id?: number | ""; search?: string; skip?: number; limit?: number }) =>
    send<EligiblePage>("GET", `/eligible-applications${qs(f)}`),
  get: (id: number) => send<CollegeAdmission>("GET", `/${id}`),
  create: (b: { college_application_id: number; joining_date?: string | null; remarks?: string | null }) => send<CollegeAdmission>("POST", "", b),
  update: (id: number, b: { joining_date?: string | null; remarks?: string | null }) => send<CollegeAdmission>("PATCH", `/${id}`, b),
  setStatus: (id: number, b: { admission_status: "confirmed" | "cancelled"; remarks?: string | null }) =>
    send<CollegeAdmission>("PATCH", `/${id}/status`, b),
  history: (id: number) => send<AdmissionActivity[]>("GET", `/${id}/history`),
};

// ───────── readable names (student name / application number / course) ─────────
// An admission only stores college_application_id, so: college application → student application → student.
export type AdmissionStudent = { name: string; number: string; course: string; applicationId: number; programId?: number | null; campusId?: number | null };

const collegeAppCache = new Map<number, CollegeApplication>();
const studentCache = new Map<number, { name: string; number: string; course: string }>();
const studentNameCache = new Map<number, string>();

async function studentNameOf(studentId?: number | null): Promise<string> {
  if (!studentId) return "";
  if (studentNameCache.has(studentId)) return studentNameCache.get(studentId)!;
  try {
    const name = ((await studentApi.getStudent(studentId))?.name ?? "").trim();
    if (name) studentNameCache.set(studentId, name);
    return name;
  } catch { return ""; }
}

/** Student-application id (the one a college application points to) → name / number / course. Cached. */
export async function studentInfoByApplication(applicationIds: number[]): Promise<Map<number, { name: string; number: string; course: string }>> {
  const missing = Array.from(new Set(applicationIds)).filter((i) => !studentCache.has(i));
  await Promise.all(missing.map(async (id) => {
    try {
      const a = await studentApi.getApplication(id);
      const name = (a.student_name ?? "").trim() || (await studentNameOf(a.student_id));
      studentCache.set(id, { name, number: a.application_number, course: [a.course, a.branch].filter(Boolean).join(" · ") });
    } catch { /* leave as #id */ }
  }));
  return new Map(applicationIds.filter((i) => studentCache.has(i)).map((i) => [i, studentCache.get(i)!]));
}

/** College-application id (what an admission stores) → student info. */
export async function admissionStudents(collegeApplicationIds: number[]): Promise<Map<number, AdmissionStudent>> {
  const ids = Array.from(new Set(collegeApplicationIds));
  await Promise.all(ids.filter((i) => !collegeAppCache.has(i)).map(async (id) => {
    try { collegeAppCache.set(id, await collegeApplicationApi.get(id)); } catch { /* leave as #id */ }
  }));
  const apps = ids.map((i) => collegeAppCache.get(i)).filter(Boolean) as CollegeApplication[];
  const info = await studentInfoByApplication(apps.map((a) => a.application_id));
  const out = new Map<number, AdmissionStudent>();
  for (const a of apps) {
    const s = info.get(a.application_id);
    out.set(a.id, { name: s?.name ?? "", number: s?.number ?? "", course: s?.course ?? "", applicationId: a.application_id, programId: a.program_id, campusId: a.campus_id });
  }
  return out;
}
/** Best label for a student: name → application number → #id. */
export const studentLabel = (s: AdmissionStudent | undefined, fallbackId: number) => s?.name || s?.number || `#${fallbackId}`;