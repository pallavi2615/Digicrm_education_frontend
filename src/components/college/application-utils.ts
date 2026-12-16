// Small formatting helpers shared by the college application dialogs and the document panel.
import type { StaffUser } from "@/lib/college.api";

export const label = (s?: string | null) => (s ? s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : "—");

export const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

export const userName = (users: StaffUser[], id?: number | null) => {
  if (!id) return "—";
  const u = users.find((x) => x.id === id);
  return u ? u.full_name || u.email : `User #${id}`;
};

/** id → name maps used to show readable values instead of raw ids. */
export type Names = {
  programs: Map<number, string>;
  campuses: Map<number, string>;
  sessions: Map<number, string>;
  apps: Map<number, { name: string; number: string; course: string }>;
};
export const emptyNames = (): Names => ({ programs: new Map(), campuses: new Map(), sessions: new Map(), apps: new Map() });
export const nameOf = (m: Map<number, string>, id?: number | null) => (id ? m.get(id) ?? `#${id}` : "");
/** Student's name (falls back to the application number, then #id). */
export const appText = (names: Names, id: number) => { const a = names.apps.get(id); return a ? (a.name || a.number || `#${id}`) : `#${id}`; };
/** Application number shown as a small secondary line, only when a name is being shown. */
export const appNumber = (names: Names, id: number) => { const a = names.apps.get(id); return a?.name && a.number ? a.number : ""; };