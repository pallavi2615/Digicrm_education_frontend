// src/lib/college-lookups.ts
// Dropdown options for forms that need a session / program / campus of one college.
// Real list endpoints of the backend (no guessing). The application form uses the /dropdowns/* endpoints instead
// (see applicationDropdowns in lib/college-application.api.ts).
import { apiFetch } from "@/lib/api";
import { studentApi } from "@/lib/student-api";

export type Option = { id: number; label: string };

const first = (row: Record<string, unknown>, keys: string[]) => {
  for (const k of keys) { const v = row[k]; if (typeof v === "string" && v.trim()) return v.trim(); if (typeof v === "number") return String(v); }
  return "";
};
const rowsOf = (res: any): any[] => (Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : Array.isArray(res?.data) ? res.data : Array.isArray(res?.results) ? res.results : []);

async function load(urls: string[], nameKeys: string[], extraKeys: string[], keep: (r: any) => boolean = () => true): Promise<Option[]> {
  for (const url of urls) {
    try {
      const rows = rowsOf(await apiFetch(url)).filter((r) => typeof r?.id === "number" && keep(r));
      if (!rows.length) continue;
      return rows.map((r) => {
        const name = first(r, nameKeys), extra = first(r, extraKeys);
        return { id: r.id, label: name ? (extra && extra !== name ? `${name} (${extra})` : name) : `#${r.id}` };
      });
    } catch { /* try the next candidate */ }
  }
  return [];
}

const B = "/api/v1/college";

/** Only rows that can actually be used (inactive ones are rejected by the backend). */
const usable = (r: any) => r.is_active !== false;

/** Used by the seat screens: real list endpoints (GET /academic-sessions, /programs, /campuses with ?college_id=). */
export const collegeLookups2 = {
  sessions: (collegeId: number) => load([`${B}/academic-sessions?college_id=${collegeId}`], ["session_name", "name"], [], usable),
  programs: (collegeId: number, forApplications = false) => load(
    [`${B}/programs?college_id=${collegeId}`], ["program_name", "name"], ["program_code"],
    (r) => usable(r) && (!forApplications || r.application_visible !== false)),
  campuses: (collegeId: number) => load([`${B}/campuses?college_id=${collegeId}`], ["campus_name", "name"], ["campus_code"], usable),
};

/** id → display name for every program / campus / session of a college (inactive ones included, for table cells). */
async function names(url: string, keys: string[]): Promise<Map<number, string>> {
  try {
    const rows = rowsOf(await apiFetch(url));
    return new Map(rows.filter((r) => typeof r?.id === "number").map((r) => [r.id as number, first(r, keys) || `#${r.id}`]));
  } catch { return new Map(); }
}
export const collegeNames = {
  programs: (id: number) => names(`${B}/programs?college_id=${id}`, ["program_name", "name"]),
  campuses: (id: number) => names(`${B}/campuses?college_id=${id}`, ["campus_name", "name"]),
  sessions: (id: number) => names(`${B}/academic-sessions?college_id=${id}`, ["session_name", "name"]),
};

/** Student application id → { name, number, course }, fetched once per id and cached. */
export type StudentAppInfo = { name: string; number: string; course: string };
const appCache = new Map<number, StudentAppInfo>();
const studentNameCache = new Map<number, string>();

/** Student's name for a student profile id (cached). Returns "" when it can't be loaded. */
async function studentNameOf(studentId?: number | null): Promise<string> {
  if (!studentId) return "";
  if (studentNameCache.has(studentId)) return studentNameCache.get(studentId)!;
  try {
    const s = await studentApi.getStudent(studentId);
    const name = (s?.name ?? "").trim();
    if (name) studentNameCache.set(studentId, name);
    return name;
  } catch { return ""; }
}

export async function studentAppInfo(ids: number[]): Promise<Map<number, StudentAppInfo>> {
  const missing = Array.from(new Set(ids)).filter((i) => !appCache.has(i));
  await Promise.all(missing.map(async (id) => {
    try {
      const a = await studentApi.getApplication(id);
      // the detail endpoint has no student_name, so use it if present, otherwise look the student up by student_id
      const name = (a.student_name ?? "").trim() || (await studentNameOf(a.student_id));
      appCache.set(id, { name, number: a.application_number, course: [a.course, a.branch].filter(Boolean).join(" · ") });
    } catch { /* leave as #id */ }
  }));
  return new Map(ids.filter((i) => appCache.has(i)).map((i) => [i, appCache.get(i)!]));
}