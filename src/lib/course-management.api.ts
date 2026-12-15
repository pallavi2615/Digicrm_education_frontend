// src/lib/course-management.api.ts
// Data layer for FastAPI router prefix /course-management (mounted at /api/v1).
import { apiFetch } from "@/lib/api";

const BASE = "/api/v1/course-management";

const qs = (p: Record<string, unknown>) => {
  const q = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && q.set(k, String(v)));
  const s = q.toString();
  return s ? `?${s}` : "";
};
const send = <T,>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`${BASE}${path}`, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });

export type Course = { id: number; name: string; code?: string | null; fee?: number | null; mode?: string | null; duration_months?: number | null; description?: string | null; is_active?: boolean };
export type AcademicYear = { id: number; name: string; start_date: string; end_date: string; is_current: boolean; is_active?: boolean };
export type Semester = { id: number; course_id: number; academic_year_id: number; name: string; semester_number?: number | null; start_date?: string | null; end_date?: string | null };
export type Seat = { id: number; course_id: number; branch_id: number | null; academic_year_id: number | null; intake_capacity: number; reserved_seats: number; filled_seats: number; available_seats: number; waitlist_count: number; is_active: boolean };
export type Batch = { id: number; name?: string; course_id?: number | null; branch_id?: number | null; timing?: string | null; [k: string]: unknown };

type Filter = { course_id?: number | ""; academic_year_id?: number | ""; branch_id?: number | "" };

export const courseApi = {
  courses: () => send<Course[]>("GET", "/courses"),
  createCourse: (b: Partial<Course>) => send<Course>("POST", "/courses", b),
  updateCourse: (id: number, b: Partial<Course>) => send<Course>("PATCH", `/courses/${id}`, b),
  deleteCourse: (id: number) => send("DELETE", `/courses/${id}`),

  years: () => send<AcademicYear[]>("GET", "/academic-years"),
  createYear: (b: Omit<AcademicYear, "id">) => send<AcademicYear>("POST", "/academic-years", b),
  deleteYear: (id: number) => send("DELETE", `/academic-years/${id}`),

  semesters: (f: Filter = {}) => send<Semester[]>("GET", `/semesters${qs(f)}`),
  createSemester: (b: Omit<Semester, "id">) => send<Semester>("POST", "/semesters", b),
  deleteSemester: (id: number) => send("DELETE", `/semesters/${id}`),

  seats: (f: Filter = {}) => send<Seat[]>("GET", `/seats${qs(f)}`),
  createSeat: (b: Omit<Seat, "id" | "available_seats">) => send<Seat>("POST", "/seats", b),
  deleteSeat: (id: number) => send("DELETE", `/seats/${id}`),

  batches: (f: Filter = {}) => send<Batch[]>("GET", `/batches${qs(f)}`),
};