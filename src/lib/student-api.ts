// src/lib/student-api.ts
// Student Management data layer — mirrors the FastAPI router in student_management_routes (prefix /api/v1/student).
// Every function below maps 1:1 to a backend endpoint. The old in-memory mock data was removed: the backend is the source of truth.
import { apiFetch, apiUpload } from "@/lib/api";

const BASE = "/api/v1/student";

// ───────── Types (field names are exactly what the backend serialisers return) ─────────
export type StudentStage = "lead" | "counselling" | "applied" | "enrolled" | "dropped";
export type AppStatus = "submitted" | "docs_pending" | "under_review" | "offer_sent" | "accepted" | "rejected";
export type SessionMode = "In person" | "Phone" | "Video";
export type SessionStatus = "scheduled" | "completed" | "no_show" | "cancelled";
export type DocStatus = "PENDING" | "UPLOADED" | "VERIFIED" | "REJECTED" | "REUPLOAD_REQUIRED";
export type FeeStatus = "pending" | "partial" | "cleared";
export type PayMode = "cash" | "upi" | "card" | "bank" | "cheque";
export type FollowupType = "call" | "whatsapp" | "email" | "meeting";
export type FollowupStatus = "pending" | "done" | "cancelled";

/** student_response() */
export type Student = {
  id: number;
  student_number: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  course: string;
  batch: string | null;
  branch: string;
  counsellor: string;
  source: string;
  stage: StudentStage;
  fee_total: number;
  fee_paid: number;
  attendance: number | null;
  guardian_name: string;
  guardian_phone: string;
  last_score: number | null;
  created_at: string;
  notes: string;
  enrollment_number: string | null;
};

export type Fee = { total: number; paid: number; pending: number; status: FeeStatus };

export type Application = {
  id: number;
  application_number: string;
  student_id: number;
  student_name?: string; // only on the list endpoint
  course: string;
  branch: string;
  status: AppStatus;
  docs_uploaded: number;
  docs_total: number;
  score_pct: number | null;
  scholarship: string;
  counsellor: string;
  applied_on: string;
  rejection_reason: string | null;
};

export type Session = {
  id: number;
  student_id: number | null;
  student_name: string;
  phone: string;
  course: string;
  counsellor: string;
  scheduled_at: string;
  mode: SessionMode;
  status: SessionStatus;
  outcome: string | null;
  notes: string;
};

export type Followup = {
  id: number;
  student_id: number;
  session_id: number | null;
  followup_type: FollowupType;
  due_at: string;
  status: FollowupStatus;
  notes: string | null;
  result: string | null;
  completed_at: string | null;
  student_name?: string; // list endpoint only
};

export type Needs = {
  preferred_courses: string[];
  min_budget: number | null;
  max_budget: number | null;
  budget_type: "annual" | "total" | null;
  preferred_city: string | null;
  preferred_state: string | null;
  study_mode: "regular" | "distance" | "online" | null;
  hostel_required: boolean;
  loan_required: boolean;
  career_goals: string | null;
  additional_requirements: string | null;
};

export type Qualification = { qualification: string; board_university?: string | null; institution?: string | null; year?: number | null; percentage?: number | null; stream?: string | null };
export type Exam = { name: string; year?: number | null; roll_number?: string | null; score?: number | null; rank?: number | null };

export type Doc = {
  id: number; application_id: number; document_type: string; file_name: string | null; file_url: string | null;
  status: DocStatus; rejection_reason: string | null; remarks?: string | null; uploaded_by?: number | null; uploaded_at: string | null;
  verified_by?: number | null; verified_at: string | null;
};
export type ApplicationDetail = Application & { documents: Doc[]; enrollment: Enrollment | null };

export type Enrollment = {
  id: number; enrollment_number: string; course: string | null; branch: string | null; batch: string | null;
  joining_date: string | null; enrolled_on: string | null; status: "active" | "completed" | "dropped";
  drop_reason: string | null; application_id: number | null;
};
export type Payment = { id: number; receipt_number: string; amount: number; mode: PayMode; reference: string | null; paid_on: string; note: string | null };
export type StageHistory = { old_stage: string | null; new_stage: string; remarks: string | null; created_at: string };

/** GET /students/{id} */
export type StudentDetail = Student & {
  date_of_birth: string | null; gender: string | null; nationality: string | null; address: string | null;
  state: string | null; country: string | null; postal_code: string | null;
  guardian_relationship: string | null; guardian_email: string | null;
  emergency_contact_name: string | null; emergency_contact_phone: string | null;
  last_qualification: string | null; previous_institution: string | null; passing_year: number | null; percentage: string | null;
  interested_course: string | null; student_status: string | null;
  academic_info: { qualifications?: Qualification[]; entrance_exams?: Exam[] };
  counselling_needs: Needs | null;
  counselling_sessions: Session[];
  pending_followups: Followup[];
  applications: Application[];
  enrollment: Enrollment | null;
  fee: Fee;
  stage_history: StageHistory[];
};

export type EnrolledStudent = Student & { joining_date: string | null; enrolled_on: string | null; enrollment_status: Enrollment["status"]; fee: Fee };

/** GET /overview */
export type Overview = {
  total_students: number;
  by_stage: Record<StudentStage, number>;
  applications_by_status: Partial<Record<AppStatus, number>>;
  enrolled_fees: { total: number; collected: number; pending: number };
  followups_due: number;
};
/** GET /counselling/stats */
export type CounsellingStats = {
  today: number; today_pending: number; upcoming: number; overdue: number;
  scheduled: number; completed: number; no_show: number; cancelled: number; total: number; no_show_rate: number;
  outcomes: { outcome: string; count: number }[];
};
/** GET /enrolled/stats */
export type EnrolledStats = {
  total_enrolled: number; fee_total: number; fee_collected: number; fee_pending: number; fee_cleared_students: number;
  by_batch: { batch: string; count: number }[]; by_course: { course: string; count: number }[];
};

/** POST /students body (StudentCreateSchema). name, phone, email are required. */
export type NewStudent = {
  name: string; phone: string; email: string;
  date_of_birth?: string | null; gender?: "male" | "female" | "other" | null; nationality?: string | null;
  address?: string | null; city?: string | null; state?: string | null; country?: string | null; postal_code?: string | null;
  guardian_name?: string | null; guardian_relationship?: string | null; guardian_phone?: string | null; guardian_email?: string | null;
  emergency_contact_name?: string | null; emergency_contact_phone?: string | null;
  last_qualification?: string | null; previous_institution?: string | null; passing_year?: number | null; percentage?: string | null;
  course?: string | null; branch?: string | null; counsellor?: string | null; source?: string | null;
  fee_total?: number; fee_paid?: number; notes?: string | null;
};
export type CreatedStudent = Student & { temporary_password?: string };

/** POST /student-import/students/csv — response of the CSV importer */
export type CsvImportResult = {
  success: boolean;
  message: string;
  total_rows: number;
  students_created: number;
  existing_students_updated: number;
  skipped: number;
  errors: { row: number; email: string | null; error: string }[];
};
/** Columns the importer requires (header names are matched exactly, after trimming). */
export const STUDENT_CSV_COLUMNS = [
  "Name", "Mobile", "Email", "City", "State", "Course", "Branch", "Exam", "Rank", "Budget",
  "Delivery mode", "Hostel required", "Colleges", "Message", "Created",
] as const;
export const STUDENT_CSV_TEMPLATE =
  `${STUDENT_CSV_COLUMNS.join(",")}\n` +
  `Aarav Sharma,9876543210,aarav@example.com,Noida,Uttar Pradesh,B.Tech,CSE,JEE Main,12500,500000,Regular,Yes,"IIIT Delhi; NSUT",Interested in CSE,2026-01-15\n`;

// Allowed application transitions — same table as APP_FLOW in the backend.
export const APP_FLOW: Record<AppStatus, AppStatus[]> = {
  submitted: ["docs_pending", "under_review", "rejected"],
  docs_pending: ["submitted", "under_review", "rejected"],
  under_review: ["docs_pending", "offer_sent", "rejected"],
  offer_sent: ["under_review", "accepted", "rejected"],
  accepted: [], // next step is enroll()
  rejected: ["submitted"], // reopen
};
export const APP_STATUS_LABEL: Record<AppStatus, string> = {
  submitted: "Submitted", docs_pending: "Docs pending", under_review: "Under review",
  offer_sent: "Offer sent", accepted: "Accepted", rejected: "Rejected",
};

// ───────── Constants ─────────
export const COURSES = [
  { name: "NEET 2027 – Dropper", fee: 145000, months: 12 },
  { name: "JEE Main + Advanced 2027", fee: 165000, months: 24 },
  { name: "UPSC Foundation", fee: 120000, months: 14 },
  { name: "Foundation (Class 9–10)", fee: 62000, months: 12 },
  { name: "B.Tech – Computer Science", fee: 210000, months: 48 },
  { name: "BBA – Finance", fee: 98000, months: 36 },
];
export const BRANCHES = ["Noida Sector 62", "Greater Noida West", "Delhi – Laxmi Nagar", "Online"];
export const COUNSELLORS = ["Neha Kapoor", "Rahul Verma", "Pooja Sharma", "Imran Khan"];
export const SOURCES = ["Website", "Meta Ads", "Google Ads", "Walk-in", "Referral", "Education fair", "WhatsApp", "School seminar"];
export const BATCHES = ["NEET-A (7 AM)", "NEET-B (4 PM)", "JEE-A (8 AM)", "UPSC-Weekend", "Found-9", "BTech-CSE-26"];
export const OUTCOMES = ["Interested – follow up", "Ready to apply", "Needs parent meeting", "Fee concern", "Not interested", "Chose another institute"];

// ───────── Formatters ─────────
export const fmtMoney = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n || 0);
export const fmtCompact = (n: number) =>
  n >= 10000000 ? `₹${(n / 10000000).toFixed(1)}Cr` : n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(0)}K` : `₹${n}`;
export const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
export const fmtTime = (d: string) => new Date(d).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
export const initials = (n: string) => n.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

// ───────── Request helpers ─────────
const json = (body: unknown, method = "POST"): RequestInit => ({ method, body: JSON.stringify(body) });
const qs = (p: Record<string, unknown> = {}) => {
  const u = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") u.set(k, String(v)); });
  const s = u.toString();
  return s ? `?${s}` : "";
};
type Body = Record<string, unknown>;

export const studentApi = {
  // ── Add student / All students ──
  overview: () => apiFetch<Overview>(`${BASE}/overview`),
  listStudents: (p: { stage?: StudentStage | ""; search?: string; counsellor?: string; branch?: string; course?: string; limit?: number; offset?: number } = {}) =>
    apiFetch<{ students: Student[]; total: number }>(`${BASE}/students${qs(p)}`),
  getStudent: (id: number) => apiFetch<StudentDetail>(`${BASE}/students/${id}`),
  async createStudent(p: NewStudent): Promise<CreatedStudent> {
    const r = await apiFetch<{ student: Student; temporary_password?: string }>(`${BASE}/students`, json(p));
    return { ...r.student, temporary_password: r.temporary_password };
  },
  updateStudent: (id: number, p: Body) => apiFetch<{ message: string; student: Student }>(`${BASE}/students/${id}`, json(p, "PATCH")),
  setAcademics: (id: number, p: { qualifications: Qualification[]; entrance_exams: Exam[] }) => apiFetch(`${BASE}/students/${id}/academics`, json(p, "PUT")),
  dropStudent: (id: number, reason: string) => apiFetch(`${BASE}/students/${id}/drop`, json({ reason })),

  /** Bulk-create / update students from a CSV. Existing emails are updated (no duplicates); new ones become leads. */
  importStudentsCsv: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return apiUpload<CsvImportResult>("/api/v1/student-import/students/csv", fd);
  },

  // ── Counselling ──
  listSessions: (p: { status?: SessionStatus | ""; counsellor?: string; mode?: SessionMode | ""; student_id?: number; search?: string; date_from?: string; date_to?: string; limit?: number; offset?: number } = {}) =>
    apiFetch<{ sessions: Session[]; total: number }>(`${BASE}/counselling${qs(p)}`),
  sessionStats: (tz_offset_minutes = -new Date().getTimezoneOffset()) => apiFetch<CounsellingStats>(`${BASE}/counselling/stats${qs({ tz_offset_minutes })}`),
  studentSessions: (id: number) => apiFetch<{ sessions: Session[]; total: number }>(`${BASE}/counselling/student/${id}`),
  /** student_profile_id is optional — without it the backend links by phone number. */
  createSession: (p: { student_name: string; phone: string; student_profile_id?: number | null; course?: string | null; counsellor?: string | null; scheduled_at: string; mode?: SessionMode; notes?: string | null }) =>
    apiFetch<Session & { message: string }>(`${BASE}/counselling`, json(p)),
  /** status / outcome / notes / scheduled_at (reschedule) / mode / course / counsellor / followup_at (only with status=completed) */
  updateSession: (id: number, p: Body) => apiFetch<Session & { message: string }>(`${BASE}/counselling/${id}`, json(p, "PATCH")),
  deleteSession: (id: number) => apiFetch(`${BASE}/counselling/${id}`, { method: "DELETE" }),
  getNeeds: (id: number) => apiFetch<Needs | null>(`${BASE}/students/${id}/counselling-needs`),
  saveNeeds: (id: number, p: Needs) => apiFetch<Needs>(`${BASE}/students/${id}/counselling-needs`, json(p, "PUT")),
  listFollowups: (p: { status?: FollowupStatus | ""; due_before?: string; student_id?: number; limit?: number } = {}) =>
    apiFetch<{ followups: Followup[]; total: number }>(`${BASE}/followups${qs({ status: "pending", ...p })}`),
  addFollowup: (id: number, p: { due_at: string; followup_type?: FollowupType; notes?: string | null }) => apiFetch<Followup>(`${BASE}/students/${id}/followups`, json(p)),
  updateFollowup: (id: number, p: { status?: FollowupStatus; due_at?: string; notes?: string; result?: string }) => apiFetch<Followup>(`${BASE}/followups/${id}`, json(p, "PATCH")),

  // ── Applications ──
  listApplications: (p: { status?: AppStatus | ""; student_id?: number; search?: string; limit?: number; offset?: number } = {}) =>
    apiFetch<{ applications: Application[]; total: number }>(`${BASE}/applications${qs(p)}`),
  getApplication: (id: number) => apiFetch<ApplicationDetail>(`${BASE}/applications/${id}`),
  createApplication: (p: { student_id: number; course: string; branch?: string | null; counsellor?: string | null; scholarship?: string | null; score_pct?: number | null; required_documents?: string[] }) =>
    apiFetch<Application & { message: string }>(`${BASE}/applications`, json(p)),
  updateApplication: (id: number, p: Body) => apiFetch<Application>(`${BASE}/applications/${id}`, json(p, "PATCH")),
  /** PATCH returns only { id, status, rejection_reason } */
  setApplicationStatus: (id: number, status: AppStatus, rejection_reason?: string) =>
    apiFetch<{ id: number; status: AppStatus; rejection_reason: string | null }>(`${BASE}/applications/${id}/status`, json({ status, rejection_reason }, "PATCH")),
  listDocuments: (id: number) => apiFetch<{ documents: Doc[]; docs_uploaded: number; docs_total: number }>(`${BASE}/applications/${id}/documents`),
  uploadDocument: (id: number, p: { document_type: string; file_url: string; file_name?: string | null }) => apiFetch(`${BASE}/applications/${id}/documents`, json(p)),
  /** rejection_reason (remarks) is required for REJECTED and REUPLOAD_REQUIRED */
  verifyDocument: (docId: number, status: "VERIFIED" | "REJECTED" | "REUPLOAD_REQUIRED", rejection_reason?: string) => apiFetch(`${BASE}/documents/${docId}/verify`, json({ status, rejection_reason }, "PATCH")),
  deleteDocument: (docId: number) => apiFetch(`${BASE}/documents/${docId}`, { method: "DELETE" }),
  enroll: (applicationId: number, p: { batch?: string | null; branch?: string | null; joining_date?: string | null; fee_total?: number | null } = {}) =>
    apiFetch<{ message: string; enrollment: Enrollment; student: Student }>(`${BASE}/applications/${applicationId}/enroll`, json(p)),

  // ── Enrolled / fees ──
  listEnrolled: (p: { batch?: string; branch?: string; course?: string; fee_status?: FeeStatus | ""; search?: string; limit?: number; offset?: number } = {}) =>
    apiFetch<{ students: EnrolledStudent[]; total: number }>(`${BASE}/enrolled${qs(p)}`),
  enrolledStats: () => apiFetch<EnrolledStats>(`${BASE}/enrolled/stats`),
  updateEnrollment: (id: number, p: Body) => apiFetch(`${BASE}/students/${id}/enrollment`, json(p, "PATCH")),
  listPayments: (id: number) => apiFetch<{ fee: Fee; payments: Payment[] }>(`${BASE}/students/${id}/payments`),
  addPayment: (id: number, p: { amount: number; mode?: PayMode; reference?: string | null; paid_on?: string | null; note?: string | null }) =>
    apiFetch<{ message: string; receipt_number: string; amount: number; fee: Fee }>(`${BASE}/students/${id}/payments`, json(p)),
  /** Backend only QUEUES the reminder (status "queued"); 409 if one is already queued, 400 if nothing is pending. */
  sendFeeReminder: (id: number) => apiFetch<{ reminder_id: number; status: string; pending_amount: number }>(`${BASE}/students/${id}/fee-reminder`, json({})),
};
