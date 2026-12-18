// src/lib/counselling.api.ts
// "Counselling Management" (router prefix /counselling, mounted at /api/v1).
//   POST  /counselling/colleges/{college_id}/counsellors          create a counsellor login + assign to college (college_portal / admin / super_admin)
//   GET   /counselling/colleges/{college_id}/counsellors          list counsellors of a college
//   GET   /counselling/agent/colleges/{college_id}/counsellors    active counsellors of a college (agent portal)
//   POST  /counselling/agent/meetings?college_id=                 schedule a meeting (agent portal) — scheduled_at must be in the future
//   GET   /counselling/counsellor/meetings?status=                my meetings (counsellor account)
//   PATCH /counselling/meetings/{meeting_id}                      update status / outcome / notes / reschedule (counsellor, creator, admin)
//   GET   /counselling/students/{student_profile_id}/documents?college_id=   application documents of a student
import { apiFetch } from "@/lib/api";

const BASE = "/api/v1/counselling";

const qs = (p: Record<string, unknown>) => {
  const q = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && q.set(k, String(v)));
  const s = q.toString();
  return s ? `?${s}` : "";
};
const send = <T,>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`${BASE}${path}`, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });

export const MEETING_MODES = ["In person", "Phone", "Video"] as const;
export const MEETING_STATUSES = ["scheduled", "completed", "no_show", "cancelled"] as const;
export type MeetingMode = (typeof MEETING_MODES)[number];
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

/** CounsellorOut */
export type Counsellor = {
  user_id: number; full_name: string; email: string; phone?: string | null;
  college_id: number; college_name: string; status: string;
};
/** CollegeCounsellorCreate: full_name 2–200, valid email, phone ≤ 30, password 8–128 chars. */
export type CounsellorCreate = { full_name: string; email: string; phone?: string; password: string };

/** CounsellorMeetingCreate */
export type MeetingCreate = {
  student_profile_id: number; counsellor_user_id: number;
  scheduled_at: string; mode?: string; notes?: string;
};
/** CounsellingMeetingUpdate (all optional) */
export type MeetingUpdate = { status?: string; outcome?: string; notes?: string; scheduled_at?: string; mode?: string };
/** CounsellingMeetingOut */
export type Meeting = {
  id: number; student_profile_id?: number | null; student_name: string; phone: string; course?: string | null;
  counsellor?: string | null; counsellor_user_id?: number | null; scheduled_at: string; mode: string;
  status: MeetingStatus | string; outcome?: string | null; notes?: string | null; created_by?: number | null;
};
/** CounsellingDocumentOut — status is the Student Management status (PENDING / UPLOADED / VERIFIED / REJECTED / REUPLOAD_REQUIRED). */
export type CounsellingDocument = {
  id: number; application_id: number; document_type: string; file_name?: string | null; file_url?: string | null;
  status: string; rejection_reason?: string | null; uploaded_at?: string | null; verified_at?: string | null;
};

export const counsellingApi = {
  createCounsellor: (collegeId: number, b: CounsellorCreate) =>
    send<{ message: string; user_id: number; counsellor: Counsellor }>("POST", `/colleges/${collegeId}/counsellors`, b),
  listCounsellors: (collegeId: number) => send<Counsellor[]>("GET", `/colleges/${collegeId}/counsellors`),
  agentCounsellors: (collegeId: number) => send<Counsellor[]>("GET", `/agent/colleges/${collegeId}/counsellors`),
  schedule: (collegeId: number, b: MeetingCreate) => send<Meeting>("POST", `/agent/meetings${qs({ college_id: collegeId })}`, b),
  myMeetings: (status?: string) => send<Meeting[]>("GET", `/counsellor/meetings${qs({ status })}`),
  updateMeeting: (id: number, b: MeetingUpdate) => send<Meeting>("PATCH", `/meetings/${id}`, b),
  studentDocuments: (studentProfileId: number, collegeId: number) =>
    send<CounsellingDocument[]>("GET", `/students/${studentProfileId}/documents${qs({ college_id: collegeId })}`),
};

// ── small helpers shared by the counselling screens ──
export const fmtDateTime = (d?: string | null) => (d ? new Date(d).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—");
/** ISO string -> value for <input type="datetime-local"> */
export const toLocalInput = (iso: string) => {
  const d = new Date(iso), p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
/** <input type="datetime-local"> value -> ISO string with timezone (the backend needs it to check "future"). */
export const fromLocalInput = (v: string) => new Date(v).toISOString();
