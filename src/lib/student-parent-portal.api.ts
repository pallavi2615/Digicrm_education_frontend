// src/lib/student-parent-portal.api.ts
// Student & Parent Portal data layer — mirrors the FastAPI router `student-parent-portal`
// (mounted at /api/v1/student-parent-portal). Every function maps 1:1 to a backend endpoint.
import { apiFetch } from "@/lib/api";

const BASE = "/api/v1/student-parent-portal";

// ───────── Roles (same sets as the backend) ─────────
export const PARENT_ROLES = ["parent"];
export const STUDENT_ROLES = ["student"];
export const STAFF_ROLES = ["admin", "tenant_admin", "super_admin", "owner", "manager"];

export function currentRole(): string {
  try {
    const u = JSON.parse(localStorage.getItem("user") || "null");
    return String(u?.role ?? localStorage.getItem("role") ?? "").toLowerCase();
  } catch {
    return "";
  }
}
export const isStudentRole = (r: string) => STUDENT_ROLES.includes(r);
export const isParentRole = (r: string) => PARENT_ROLES.includes(r);
export const isStaffRole = (r: string) => STAFF_ROLES.includes(r);

// ───────── Types (field names are exactly what the backend returns) ─────────
export type AttendanceStatus = "present" | "absent" | "late" | "leave";
export type ResultStatus = "published" | "draft";
export type TicketPriority = "low" | "normal" | "high" | "urgent";

/** _profile_response() */
export type PortalProfile = {
  student_id: number;
  student_number: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  date_of_birth: string | null;
  gender: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  guardian_name: string | null;
  guardian_relationship: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  student_status: string | null;
  admission: {
    application_number: string;
    status: string;
    applied_on: string | null;
    course: string | null;
    branch: string | null;
    scholarship: string | null;
  } | null;
  enrollment: {
    enrollment_number: string;
    course: string | null;
    branch: string | null;
    batch: string | null;
    joining_date: string | null;
    status: string | null;
  } | null;
  course_information: { course: string | null; branch: string | null; batch: string | null };
};

export type PortalPayment = {
  id: number;
  receipt_number: string;
  amount: number;
  mode: string | null;
  reference: string | null;
  paid_on: string | null;
  note: string | null;
};
/** _fee_response() */
export type PortalFees = { fee_total: number; fee_paid: number; fee_due: number; payments: PortalPayment[] };

export type PortalReceipt = {
  receipt_number: string;
  student_number: string | null;
  amount: number;
  mode: string | null;
  reference: string | null;
  paid_on: string | null;
  note: string | null;
  message?: string;
};

export type AttendanceRecord = { id: number; date: string; status: AttendanceStatus; subject: string | null; remarks: string | null };
export type AttendanceResponse = {
  summary: { present: number; absent: number; late: number; leave: number; total: number; attendance_percentage: number };
  records: AttendanceRecord[];
};

export type PortalResult = {
  id: number;
  exam_name: string;
  subject: string | null;
  academic_year: string | null;
  semester: string | null;
  marks_obtained: number | null;
  maximum_marks: number | null;
  grade: string | null;
  published_at: string | null;
};

export type PortalCertificate = {
  id: number;
  certificate_name: string;
  certificate_number: string | null;
  file_name: string | null;
  file_url: string | null;
  issued_on: string | null;
};

export type PortalNotification = {
  id: number;
  type: string | null;
  title: string;
  message: string | null;
  is_read: boolean;
  action_url: string | null;
  created_at: string;
};
export type NotificationsResponse = { data: PortalNotification[]; total: number; unread: number; skip: number; limit: number };

export type PortalTicket = { id: number; ticket_number: string; subject: string; status: string; priority: string; created_at: string };

// ───────── Payloads (inputs for the staff / support endpoints) ─────────
export type TicketInput = { subject: string; description: string; priority: TicketPriority; category?: string | null };
export type ParentLinkInput = { parent_user_id: number; student_profile_id: number; relationship?: string | null };
export type AttendanceInput = { attendance_date: string; status: AttendanceStatus; subject?: string | null; remarks?: string | null };
export type ResultInput = {
  exam_name: string;
  subject?: string | null;
  academic_year?: string | null;
  semester?: string | null;
  marks_obtained?: number | null;
  maximum_marks?: number | null;
  grade?: string | null;
  result_status: ResultStatus;
};
export type CertificateInput = {
  certificate_name: string;
  certificate_number?: string | null;
  file_name?: string | null;
  file_url?: string | null;
  issued_on?: string | null;
  is_published: boolean;
};

// ───────── Request helpers ─────────
const json = (body: unknown, method = "POST"): RequestInit => ({ method, body: JSON.stringify(body) });
const qs = (p: Record<string, unknown> = {}) => {
  const u = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") u.set(k, String(v)); });
  const s = u.toString();
  return s ? `?${s}` : "";
};
/** Drop empty strings so optional backend fields arrive as null/absent instead of "". */
const clean = <T extends Record<string, unknown>>(o: T): T =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === "" ? null : v])) as T;

export const portalApi = {
  // ── Student ──
  me: () => apiFetch<PortalProfile>(`${BASE}/me`),
  // ── Parent ──
  myStudents: () => apiFetch<{ students: PortalProfile[]; total: number }>(`${BASE}/students`),
  // ── Student or linked parent ──
  profile: (sid: number) => apiFetch<PortalProfile>(`${BASE}/students/${sid}/profile`),
  fees: (sid: number) => apiFetch<PortalFees>(`${BASE}/students/${sid}/fees`),
  receipt: (sid: number, paymentId: number) => apiFetch<PortalReceipt>(`${BASE}/students/${sid}/receipts/${paymentId}`),
  attendance: (sid: number, p: { start_date?: string; end_date?: string } = {}) =>
    apiFetch<AttendanceResponse>(`${BASE}/students/${sid}/attendance${qs(p)}`),
  results: (sid: number) => apiFetch<{ results: PortalResult[]; total: number }>(`${BASE}/students/${sid}/results`),
  certificates: (sid: number) => apiFetch<{ certificates: PortalCertificate[]; total: number }>(`${BASE}/students/${sid}/certificates`),
  // ── Notifications (any logged-in user) ──
  notifications: (p: { skip?: number; limit?: number } = {}) => apiFetch<NotificationsResponse>(`${BASE}/notifications${qs(p)}`),
  // ── Support tickets (student / parent) ──
  tickets: () => apiFetch<{ tickets: PortalTicket[]; total: number }>(`${BASE}/support-tickets`),
  createTicket: (p: TicketInput) =>
    apiFetch<PortalTicket>(`${BASE}/support-tickets`, json(clean(p))),
  replyTicket: (ticketId: number, message: string) =>
    apiFetch<{ id: number; ticket_id: number; message: string; created_at: string }>(`${BASE}/support-tickets/${ticketId}/messages`, json({ message })),
  // ── Staff only ──
  linkParent: (p: ParentLinkInput) =>
    apiFetch<{ id: number; parent_user_id: number; student_profile_id: number; relationship: string | null; is_active: boolean }>(`${BASE}/admin/parent-links`, json(clean(p))),
  markAttendance: (sid: number, p: AttendanceInput) =>
    apiFetch<{ id: number; student_profile_id: number; date: string; status: AttendanceStatus }>(`${BASE}/admin/students/${sid}/attendance`, json(clean(p))),
  addResult: (sid: number, p: ResultInput) =>
    apiFetch<{ id: number; exam_name: string; subject: string | null; result_status: ResultStatus }>(`${BASE}/admin/students/${sid}/results`, json(clean(p))),
  addCertificate: (sid: number, p: CertificateInput) =>
    apiFetch<{ id: number; certificate_name: string; file_url: string | null }>(`${BASE}/admin/students/${sid}/certificates`, json(clean(p))),
};

// ───────── Formatters ─────────
export const fmtMoney = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n || 0);
export const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
export const fmtDateTime = (d?: string | null) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
export const label = (s?: string | null) => (s ? s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "—");
