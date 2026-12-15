// src/lib/college.api.ts
// Data layer for FastAPI router prefix /college (mounted at /api/v1).
//   POST   /college/profile                      create
//   GET    /college/profiles                     list (filters: tenant_id, is_active, publication_status, search)
//   GET    /college/profile/{id}                 one college
//   PUT    /college/profile/{id}                 update details
//   PATCH  /college/profile/{id}/status          publish / unpublish / activate / deactivate
//   POST   /college/profile/{id}/users           assign staff
//   DELETE /college/profile/{id}/users/{userId}  remove staff
//
// Campus endpoints (Campus Management, same /college prefix):
//   POST   /college/campuses                     create          (CampusCreate)
//   GET    /college/campuses                     list (filters: tenant_id, college_id, is_active, search)
//   GET    /college/campuses/{campus_id}         one campus      (CampusOut)
//   PUT    /college/campuses/{campus_id}         update details  (CampusUpdate)
//   DELETE /college/campuses/{campus_id}         delete
//   PATCH  /college/campuses/{campus_id}/status  activate / deactivate (CampusStatusUpdate)
//
// Program endpoints (College Course & Program Management, same /college prefix):
//   POST   /college/programs                     create          (CollegeProgramCreate)
//   GET    /college/programs                     list (college_id REQUIRED; campus_id, program_type, category,
//                                                       is_active, is_published, search)
//   GET    /college/programs/{program_id}        one program
//   PUT    /college/programs/{program_id}        update details  (CollegeProgramUpdate)
//   PATCH  /college/programs/{program_id}/status   activate / deactivate  { is_active }
//   PATCH  /college/programs/{program_id}/publish  publish / unpublish    { is_published }
//   DELETE /college/programs/{program_id}        SOFT delete (is_active, is_published, application_visible -> false)
//
// Academic session & intake endpoints (same /college prefix):
//   POST   /college/academic-sessions                    create   (college_id in body)
//   GET    /college/academic-sessions                    list     (college_id REQUIRED; is_active, search)
//   GET    /college/academic-sessions/{id}               one session
//   PUT    /college/academic-sessions/{id}               update
//   PATCH  /college/academic-sessions/{id}/status        { is_active }
//   DELETE /college/academic-sessions/{id}               hard delete (409 if it has intakes)
//   POST   /college/intakes                              create   (college_id, academic_session_id, program_id)
//   GET    /college/intakes                              list     (college_id REQUIRED; academic_session_id, program_id, is_active)
//   GET    /college/intakes/{id}                         one intake (includes available_seats)
//   PUT    /college/intakes/{id}                         update   (intake_code, capacity, reserved, filled, is_active)
//   PATCH  /college/intakes/{id}/status                  { is_active }
//   DELETE /college/intakes/{id}                         hard delete
import { apiFetch } from "@/lib/api";

const BASE = "/api/v1/college";

const qs = (p: Record<string, unknown>) => {
  const q = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && q.set(k, String(v)));
  const s = q.toString();
  return s ? `?${s}` : "";
};
const send = <T,>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`${BASE}${path}`, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });

export type PublicationStatus = "draft" | "published" | "unpublished";
export const PUBLICATION_STATUSES: PublicationStatus[] = ["draft", "published", "unpublished"];

/** Free-form JSON blocks stored by the backend (hostel_details / placement_details). */
export type JsonMap = Record<string, unknown>;

/** Fields shared by CollegeOut / CollegeCreate (mirrors the `colleges` table). */
export type CollegeFields = {
  institution_name: string;
  college_code?: string | null;

  logo_url?: string | null;
  cover_image_url?: string | null;
  description?: string | null;

  email?: string | null;
  phone?: string | null;
  alternate_phone?: string | null;
  website?: string | null;
  contact_person?: string | null;

  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postal_code?: string | null;

  affiliation?: string[] | null;
  accreditation?: string[] | null;
  approvals?: string[] | null;
  recognition?: string[] | null;

  facilities?: string[] | null;
  hostel_details?: JsonMap | null;
  placement_details?: JsonMap | null;

  brochure_url?: string | null;
  admission_guidelines?: string | null;
};

/** CollegeOut. */
export type College = CollegeFields & {
  id: number;
  tenant_id: number;
  is_active: boolean;
  publication_status: PublicationStatus;
  created_by?: number | null;
  updated_by?: number | null;
  status_updated_by?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  [k: string]: unknown;
};

/** CollegeCreate. tenant_id is REQUIRED for super_admin only (other roles use their own tenant). */
export type CollegeCreate = CollegeFields & {
  publication_status?: PublicationStatus;
  tenant_id?: number;
};

/** CollegeUpdate (partial). tenant_id, created_by and status fields are NOT updatable here. */
export type CollegeUpdate = Partial<CollegeFields>;

/** CollegeStatusUpdate: at least one field is required. */
export type CollegeStatusUpdate = { publication_status?: PublicationStatus; is_active?: boolean };

export type ListFilter = {
  /** Required for super_admin; ignored for other roles. */
  tenant_id?: number | "";
  is_active?: boolean | "";
  publication_status?: PublicationStatus | "";
  search?: string;
};

export const collegeApi = {
  list: (f: ListFilter = {}) => send<College[]>("GET", `/profiles${qs(f)}`),
  get: (id: number) => send<College>("GET", `/profile/${id}`),
  create: (b: CollegeCreate) => send<College>("POST", "/profile", b),
  update: (id: number, b: CollegeUpdate) => send<College>("PUT", `/profile/${id}`, b),
  setStatus: (id: number, b: CollegeStatusUpdate) => send<College>("PATCH", `/profile/${id}/status`, b),

  /** admin / super_admin only. */
  assignUser: (collegeId: number, userId: number) =>
    send<{ message: string; college_id: number; user_id: number }>("POST", `/profile/${collegeId}/users`, { user_id: userId }),
  removeUser: (collegeId: number, userId: number) =>
    send<{ message: string }>("DELETE", `/profile/${collegeId}/users/${userId}`),
};

/* ------------------------------------------------------------------ */
/* Campus                                                              */
/* ------------------------------------------------------------------ */

/** Fields shared by CampusOut / CampusCreate (mirrors the `campuses` table). */
export type CampusFields = {
  campus_name: string;
  campus_code?: string | null;
  campus_type?: string | null;
  description?: string | null;

  email?: string | null;
  phone?: string | null;
  contact_person?: string | null;

  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postal_code?: string | null;

  facilities?: string[] | null;
  infrastructure_details?: JsonMap | null;
};

/** CampusOut. */
export type Campus = CampusFields & {
  id: number;
  tenant_id: number;
  college_id: number;
  is_active: boolean;
  [k: string]: unknown;
};

/** CampusCreate. tenant_id comes from the parent college / JWT, so it is not sent. */
export type CampusCreate = CampusFields & { college_id: number };

/** CampusUpdate (partial). college_id and is_active are NOT updatable here. */
export type CampusUpdate = Partial<CampusFields>;

/** CampusStatusUpdate. */
export type CampusStatusUpdate = { is_active: boolean };

export type CampusListFilter = {
  /** Required for super_admin; ignored for other roles. */
  tenant_id?: number | "";
  /** REQUIRED by the backend ("college_id: Field required" without it). */
  college_id: number;
  is_active?: boolean | "";
  search?: string;
};

export const campusApi = {
  list: (f: CampusListFilter) => send<Campus[]>("GET", `/campuses${qs(f)}`),
  get: (id: number) => send<Campus>("GET", `/campuses/${id}`),
  create: (b: CampusCreate) => send<Campus>("POST", "/campuses", b),
  update: (id: number, b: CampusUpdate) => send<Campus>("PUT", `/campuses/${id}`, b),
  setStatus: (id: number, b: CampusStatusUpdate) => send<Campus>("PATCH", `/campuses/${id}/status`, b),
  remove: (id: number) => send<{ message?: string }>("DELETE", `/campuses/${id}`),
};

/* ------------------------------------------------------------------ */
/* Programs (courses)                                                  */
/* ------------------------------------------------------------------ */

export const PROGRAM_TYPES = ["UG", "PG", "Diploma", "Certificate", "Doctorate", "Other"] as const;
export const DURATION_UNITS = ["months", "years", "semesters"] as const;
export const STUDY_MODES = ["Offline", "Online", "Hybrid", "Distance"] as const;
export type ProgramType = (typeof PROGRAM_TYPES)[number];
export type DurationUnit = (typeof DURATION_UNITS)[number];
export type StudyMode = (typeof STUDY_MODES)[number];

/** Fields shared by CollegeProgramOut / Create. */
export type ProgramFields = {
  campus_id?: number | null;

  program_name: string;
  program_code?: string | null;
  program_type: ProgramType;
  category?: string | null;
  specialization: string[];
  description?: string | null;

  duration_value: number;
  duration_unit: DurationUnit;
  study_mode: StudyMode;

  eligibility_criteria?: string | null;
  minimum_percentage?: number | null;
  entrance_exam_required: boolean;
  entrance_exams: string[];

  total_fee: number;
  currency: string;
  fee_structure: JsonMap;

  required_documents: unknown[];
  scholarship_details: unknown[];

  syllabus?: string | null;
  learning_outcomes: string[];

  application_visible: boolean;
};

/** CollegeProgramOut (Decimal fields may arrive as number or string). */
export type Program = Omit<ProgramFields, "minimum_percentage" | "total_fee"> & {
  id: number;
  tenant_id: number;
  college_id: number;
  minimum_percentage?: number | string | null;
  total_fee: number | string;
  is_active: boolean;
  is_published: boolean;
  created_by?: number | null;
  updated_by?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  [k: string]: unknown;
};

/** CollegeProgramCreate. */
export type ProgramCreate = ProgramFields & {
  college_id: number;
  is_active?: boolean;
  is_published?: boolean;
};

/** CollegeProgramUpdate (partial). college_id is NOT updatable. */
export type ProgramUpdate = Partial<ProgramFields> & { is_active?: boolean; is_published?: boolean };

export type ProgramListFilter = {
  /** REQUIRED by the backend (400/422 without it). */
  college_id: number;
  campus_id?: number | "";
  program_type?: ProgramType | "";
  category?: string;
  is_active?: boolean | "";
  is_published?: boolean | "";
  search?: string;
};

export const programApi = {
  list: (f: ProgramListFilter) => send<Program[]>("GET", `/programs${qs(f)}`),
  get: (id: number) => send<Program>("GET", `/programs/${id}`),
  create: (b: ProgramCreate) => send<Program>("POST", "/programs", b),
  update: (id: number, b: ProgramUpdate) => send<Program>("PUT", `/programs/${id}`, b),
  setStatus: (id: number, is_active: boolean) => send<Program>("PATCH", `/programs/${id}/status`, { is_active }),
  setPublished: (id: number, is_published: boolean) => send<Program>("PATCH", `/programs/${id}/publish`, { is_published }),
  /** Soft delete: deactivates, unpublishes and hides from applications. */
  remove: (id: number) => send<{ message: string; program_id: number }>("DELETE", `/programs/${id}`),
};

/* ------------------------------------------------------------------ */
/* Academic sessions                                                   */
/* ------------------------------------------------------------------ */

/** Dates travel as "YYYY-MM-DD" strings. */
export type AcademicSessionFields = {
  session_name: string;
  start_date: string;
  end_date: string;
  admission_start_date?: string | null;
  admission_end_date?: string | null;
  application_start_date?: string | null;
  application_end_date?: string | null;
};

export type AcademicSession = AcademicSessionFields & {
  id: number;
  tenant_id: number;
  college_id: number;
  is_active: boolean;
  created_by?: number | null;
  updated_by?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  [k: string]: unknown;
};

export type AcademicSessionCreate = AcademicSessionFields & { college_id: number; is_active?: boolean };
/** college_id cannot be changed. */
export type AcademicSessionUpdate = Partial<AcademicSessionFields> & { is_active?: boolean };

export type AcademicSessionListFilter = {
  /** REQUIRED by the backend. */
  college_id: number;
  is_active?: boolean | "";
  search?: string;
};

export const sessionApi = {
  list: (f: AcademicSessionListFilter) => send<AcademicSession[]>("GET", `/academic-sessions${qs(f)}`),
  get: (id: number) => send<AcademicSession>("GET", `/academic-sessions/${id}`),
  create: (b: AcademicSessionCreate) => send<AcademicSession>("POST", "/academic-sessions", b),
  update: (id: number, b: AcademicSessionUpdate) => send<AcademicSession>("PUT", `/academic-sessions/${id}`, b),
  setStatus: (id: number, is_active: boolean) => send<AcademicSession>("PATCH", `/academic-sessions/${id}/status`, { is_active }),
  /** Fails with 409 when the session already has intakes — deactivate it instead. */
  remove: (id: number) => send<{ message: string }>("DELETE", `/academic-sessions/${id}`),
};

/* ------------------------------------------------------------------ */
/* Intakes (seats per program per session)                             */
/* ------------------------------------------------------------------ */

export type Intake = {
  id: number;
  tenant_id: number;
  college_id: number;
  academic_session_id: number;
  program_id: number;
  intake_code?: string | null;
  intake_capacity: number;
  reserved_seats: number;
  filled_seats: number;
  /** capacity - reserved - filled (computed by the backend). */
  available_seats: number;
  is_active: boolean;
  created_by?: number | null;
  updated_by?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type IntakeCreate = {
  college_id: number;
  academic_session_id: number;
  program_id: number;
  intake_code?: string | null;
  intake_capacity: number;
  reserved_seats?: number;
  filled_seats?: number;
  is_active?: boolean;
};
/** Session and program cannot be changed after creation. */
export type IntakeUpdate = {
  intake_code?: string | null;
  intake_capacity?: number;
  reserved_seats?: number;
  filled_seats?: number;
  is_active?: boolean;
};

export type IntakeListFilter = {
  /** REQUIRED by the backend. */
  college_id: number;
  academic_session_id?: number | "";
  program_id?: number | "";
  is_active?: boolean | "";
};

export const intakeApi = {
  list: (f: IntakeListFilter) => send<Intake[]>("GET", `/intakes${qs(f)}`),
  get: (id: number) => send<Intake>("GET", `/intakes/${id}`),
  create: (b: IntakeCreate) => send<Intake>("POST", "/intakes", b),
  update: (id: number, b: IntakeUpdate) => send<Intake>("PUT", `/intakes/${id}`, b),
  setStatus: (id: number, is_active: boolean) => send<Intake>("PATCH", `/intakes/${id}/status`, { is_active }),
  remove: (id: number) => send<{ message: string }>("DELETE", `/intakes/${id}`),
};

/** Helpers for the tenant dropdown (super_admin) and the staff picker. */
export type TenantOption = { id: number; name: string; subdomain?: string | null };
export type StaffUser = { id: number; full_name?: string | null; email: string; role?: string | null };

export const collegeLookups = {
  tenants: () => apiFetch<TenantOption[]>("/api/v1/tenant/all?limit=500"),
  users: () => apiFetch<StaffUser[]>("/api/v1/users?limit=200"),
};
