// src/lib/college-seat.api.ts
// "College Seat Management" (router prefix /college, mounted at /api/v1).
//   POST   /college/seat-matrices                      create
//   GET    /college/seat-matrices                      list (college_id required + filters)
//   GET    /college/seat-matrices/{id}                 one matrix
//   PUT    /college/seat-matrices/{id}                 update category / quota / gender / total / reserved
//   PATCH  /college/seat-matrices/{id}/status          activate / deactivate
//   POST   /college/seat-matrices/{id}/allocation      allocate or release seats
//   DELETE /college/seat-matrices/{id}                 soft delete (deactivate); blocked while seats are allocated
import { apiFetch } from "@/lib/api";

const BASE = "/api/v1/college/seat-matrices";

const qs = (p: Record<string, unknown>) => {
  const q = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && q.set(k, String(v)));
  const s = q.toString();
  return s ? `?${s}` : "";
};
const send = <T,>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`${BASE}${path}`, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });

/** Suggestions only: the backend stores free strings (defaults: General / All India / Male), so any typed value is sent as is. */
export const SEAT_CATEGORIES = ["General", "EWS", "OBC", "SC", "ST", "PwD"];
export const SEAT_QUOTAS = ["All India", "State", "Home State", "Other State", "Management", "NRI", "Institutional"];
export const SEAT_GENDERS = ["Male", "Female", "Other"];

/** seat_response(): available_seats = total - reserved - allocated (computed by the backend). */
export type SeatMatrix = {
  id: number;
  tenant_id: number;
  college_id: number;
  academic_session_id: number;
  program_id: number;
  category: string;
  quota: string;
  gender: string;
  total_seats: number;
  reserved_seats: number;
  allocated_seats: number;
  available_seats: number;
  is_active: boolean;
  created_by?: number | null;
  updated_by?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
};

/** CollegeSeatMatrixCreate. The (session, program, category, quota, gender) combination must be unique. */
export type SeatMatrixCreate = {
  college_id: number;
  academic_session_id: number;
  program_id: number;
  category?: string;
  quota?: string;
  gender?: string;
  total_seats: number;
  reserved_seats?: number;
};

/** CollegeSeatMatrixUpdate (partial). reserved + allocated must stay <= total. */
export type SeatMatrixUpdate = Partial<Pick<SeatMatrixCreate, "category" | "quota" | "gender" | "total_seats" | "reserved_seats">>;

export type SeatAction = "allocate" | "release";
export type AllocationResult = { message: string; action: SeatAction; seats_processed: number; seat_matrix: SeatMatrix };

export type SeatListFilter = {
  college_id: number;
  academic_session_id?: number | "";
  program_id?: number | "";
  category?: string;
  quota?: string;
  gender?: string;
  is_active?: boolean | "";
};

export const collegeSeatApi = {
  list: (f: SeatListFilter) => send<SeatMatrix[]>("GET", qs(f)),
  get: (id: number) => send<SeatMatrix>("GET", `/${id}`),
  create: (b: SeatMatrixCreate) => send<SeatMatrix>("POST", "", b),
  update: (id: number, b: SeatMatrixUpdate) => send<SeatMatrix>("PUT", `/${id}`, b),
  setStatus: (id: number, is_active: boolean) => send<SeatMatrix>("PATCH", `/${id}/status`, { is_active }),
  allocation: (id: number, action: SeatAction, seats: number) => send<AllocationResult>("POST", `/${id}/allocation`, { action, seats }),
  /** Soft delete = deactivate. Fails with 409 while allocated_seats > 0 (release first). */
  remove: (id: number) => send<{ message: string; id: number; is_active: boolean }>("DELETE", `/${id}`),
};

// ───────── optional dropdown lookups (shared loader) ─────────
import { collegeLookups2, type Option } from "@/lib/college-lookups";
export type { Option };
export const seatLookups = {
  sessions: (collegeId: number) => collegeLookups2.sessions(collegeId),
  programs: (collegeId: number) => collegeLookups2.programs(collegeId),
};
