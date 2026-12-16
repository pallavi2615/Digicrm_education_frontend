// src/lib/college-student.api.ts
// Data layer for "College Student Management" (router prefix /college, mounted at /api/v1).
//   POST   /college/students                          create a student from a CONFIRMED admission
//   GET    /college/students                          list (college_id, campus_id, program_id, academic_session_id, student_status, search, skip, limit)
//   GET    /college/students/stats                    counts per status
//   GET    /college/students/{id}                     full detail (profile, academics, application, documents, payments)
//   PATCH  /college/students/{id}                     roll no. / batch / section / notes / portal access
//   PATCH  /college/students/{id}/academics           program / session / campus (+ roll no. / batch / section)
//   PATCH  /college/students/{id}/status              active / inactive / graduated / alumni / transferred / dropped
//   GET    /college/students/{id}/history             activity timeline
import { apiFetch } from "@/lib/api";

const BASE = "/api/v1/college/students";

const qs = (p: Record<string, unknown>) => {
  const q = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && q.set(k, String(v)));
  const s = q.toString();
  return s ? `?${s}` : "";
};
const send = <T,>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`${BASE}${path}`, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });

// ── enums ──
export const STUDENT_STATUSES = ["active", "inactive", "graduated", "alumni", "transferred", "dropped"] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

// ── models ──
/** CollegeStudentOut */
export type CollegeStudent = {
  id: number;
  tenant_id: number;
  college_id: number;
  campus_id?: number | null;
  college_application_id: number;
  admission_id: number;
  student_profile_id: number;
  program_id?: number | null;
  academic_session_id?: number | null;
  enrollment_number: string;
  roll_number?: string | null;
  batch_name?: string | null;
  section?: string | null;
  student_status: StudentStatus | string;
  portal_access_enabled: boolean;
  internal_notes?: string | null;
  created_by?: number | null;
  updated_by?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
};

/** CollegeStudentActivityOut (old_value / new_value are plain text, ids included). */
export type StudentActivity = {
  id: number;
  college_student_id: number;
  action: string;
  old_value?: string | null;
  new_value?: string | null;
  remarks?: string | null;
  performed_by?: number | null;
  created_at?: string | null;
};

export type StudentStats = {
  total_students: number; active: number; inactive: number; graduated: number; alumni: number; transferred: number; dropped: number;
};

/** GET /students/{id} */
export type StudentDetail = {
  student: {
    id: number; enrollment_number: string; roll_number?: string | null; batch_name?: string | null; section?: string | null;
    student_status: string; portal_access_enabled: boolean; college_id: number; campus_id?: number | null; program_id?: number | null; academic_session_id?: number | null;
  };
  profile: {
    student_profile_id: number; student_number?: string | null; name?: string | null; email?: string | null; phone?: string | null;
    date_of_birth?: string | null; gender?: string | null; nationality?: string | null; address?: string | null; city?: string | null; state?: string | null;
    country?: string | null; postal_code?: string | null; guardian_name?: string | null; guardian_relationship?: string | null; guardian_phone?: string | null;
    guardian_email?: string | null; emergency_contact_name?: string | null; emergency_contact_phone?: string | null;
  };
  academics: {
    last_qualification?: string | null; previous_institution?: string | null; passing_year?: number | string | null;
    percentage?: number | string | null; interested_course?: string | null; academic_info?: Record<string, unknown>;
  };
  application: { id?: number | null; application_number?: string | null; status?: string | null };
  documents: { id: number; document_type: string; document_name: string; document_url: string; status: string; remarks?: string | null }[];
  payments: { id: number; receipt_number?: string | null; amount: number; mode?: string | null; reference?: string | null; paid_on?: string | null; note?: string | null }[];
  internal_notes?: string | null;
};

export type StudentListFilter = {
  college_id?: number | ""; campus_id?: number | ""; program_id?: number | ""; academic_session_id?: number | "";
  student_status?: string; search?: string; skip?: number; limit?: number;
};
export type StudentCreate = { admission_id: number; roll_number?: string; batch_name?: string; section?: string; internal_notes?: string };
export type StudentUpdate = { roll_number?: string | null; batch_name?: string | null; section?: string | null; internal_notes?: string | null; portal_access_enabled?: boolean };
export type StudentAcademicUpdate = { program_id?: number | null; academic_session_id?: number | null; campus_id?: number | null; roll_number?: string | null; batch_name?: string | null; section?: string | null };

export const collegeStudentApi = {
  list: (f: StudentListFilter) => send<CollegeStudent[]>("GET", qs(f)),
  stats: (college_id?: number | "") => send<StudentStats>("GET", `/stats${qs({ college_id })}`),
  create: (b: StudentCreate) => send<CollegeStudent>("POST", "", b),
  detail: (id: number) => send<StudentDetail>("GET", `/${id}`),
  update: (id: number, b: StudentUpdate) => send<CollegeStudent>("PATCH", `/${id}`, b),
  updateAcademics: (id: number, b: StudentAcademicUpdate) => send<CollegeStudent>("PATCH", `/${id}/academics`, b),
  setStatus: (id: number, b: { student_status: StudentStatus; remarks?: string }) => send<CollegeStudent>("PATCH", `/${id}/status`, b),
  history: (id: number) => send<StudentActivity[]>("GET", `/${id}/history`),
};

// ───────── readable student names ─────────
// The list endpoint has no name, so it is read once per student from GET /students/{id} (same router, so same permissions) and cached.
export type StudentIdentity = { name: string; email: string; phone: string; studentNumber: string };
const identityCache = new Map<number, StudentIdentity>();

export async function studentIdentities(ids: number[]): Promise<Map<number, StudentIdentity>> {
  await Promise.all(Array.from(new Set(ids)).filter((i) => !identityCache.has(i)).map(async (id) => {
    try {
      const d = await collegeStudentApi.detail(id);
      identityCache.set(id, { name: (d.profile.name ?? "").trim(), email: d.profile.email ?? "", phone: d.profile.phone ?? "", studentNumber: d.profile.student_number ?? "" });
    } catch { /* leave as enrollment number */ }
  }));
  return new Map(ids.filter((i) => identityCache.has(i)).map((i) => [i, identityCache.get(i)!]));
}
/** Drop a cached identity after the student's data changed. */
export const forgetStudentIdentity = (id: number) => identityCache.delete(id);
/** Best label: name → enrollment number. */
export const studentName = (s: CollegeStudent, m: Map<number, StudentIdentity>) => m.get(s.id)?.name || s.enrollment_number;
