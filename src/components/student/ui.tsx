// src/components/student/ui.tsx
// Shared bits for the Student Management pages. Builds on the fintech UI kit so styling stays consistent.
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@/lib/router-compat";
import { Users, UserPlus, FileText, MessagesSquare, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Pill } from "@/components/fintech/ui";
import { initials, pct, type StudentStage, type AppStatus, type SessionStatus, type DocStatus } from "@/lib/student-api";

// ───────── Section tab bar (shown on every student page) ─────────
const NAV = [
  { to: "/student/students", label: "All Students", icon: Users },
  { to: "/student/new", label: "Add Student", icon: UserPlus },
  { to: "/student/application", label: "Applications", icon: FileText },
  { to: "/student/counselling", label: "Counselling", icon: MessagesSquare },
  { to: "/student/enrolled", label: "Enrolled", icon: GraduationCap },
];

export function StudentNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="flex gap-1 overflow-x-auto border-b -mx-6 px-6">
      {NAV.map((t) => {
        const active = pathname === t.to || pathname.startsWith(t.to + "/");
        return (
          <Link
            key={t.to}
            to={t.to}
            className={cn(
              "flex items-center gap-2 px-3 py-2.5 text-sm border-b-2 -mb-px whitespace-nowrap transition-colors",
              active ? "border-primary text-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Page wrapper: padding + section nav. */
export function StudentPage({ children }: { children: ReactNode }) {
  return (
    <div className="p-6 space-y-5">
      {/* <StudentNav /> */}
      {children}
    </div>
  );
}

// ───────── Avatar ─────────
const HUES = ["bg-blue-500/15 text-blue-600", "bg-violet-500/15 text-violet-600", "bg-emerald-500/15 text-emerald-600", "bg-orange-500/15 text-orange-600", "bg-pink-500/15 text-pink-600", "bg-cyan-500/15 text-cyan-600"];
export function Avatar({ name, size = "h-9 w-9" }: { name: string; size?: string }) {
  const h = HUES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
  return <span className={cn("rounded-full flex items-center justify-center text-xs font-semibold shrink-0", size, h)}>{initials(name)}</span>;
}

// ───────── Status badges ─────────
const TONE = {
  blue: "bg-blue-500/10 text-blue-600", green: "bg-emerald-500/10 text-emerald-600", purple: "bg-violet-500/10 text-violet-600",
  orange: "bg-orange-500/10 text-orange-600", red: "bg-red-500/10 text-red-600", amber: "bg-amber-500/10 text-amber-600", gray: "bg-muted text-muted-foreground",
};
const STAGE: Record<StudentStage, [string, string]> = {
  lead: ["New lead", TONE.gray], counselling: ["Counselling", TONE.purple], applied: ["Applied", TONE.amber], enrolled: ["Enrolled", TONE.green], dropped: ["Dropped", TONE.red],
};
export const StudentStageBadge = ({ stage }: { stage: StudentStage }) => <Pill tone={STAGE[stage][1]}>{STAGE[stage][0]}</Pill>;

export const APP_STATUS: Record<AppStatus, [string, string]> = {
  submitted: ["Submitted", TONE.blue], docs_pending: ["Docs pending", TONE.amber], under_review: ["Under review", TONE.purple],
  offer_sent: ["Offer sent", TONE.orange], accepted: ["Accepted", TONE.green], rejected: ["Rejected", TONE.red],
};
export const AppStatusBadge = ({ status }: { status: AppStatus }) => <Pill tone={APP_STATUS[status][1]}>{APP_STATUS[status][0]}</Pill>;

const SESSION: Record<SessionStatus, [string, string]> = {
  scheduled: ["Scheduled", TONE.blue], completed: ["Completed", TONE.green], no_show: ["No show", TONE.red], cancelled: ["Cancelled", TONE.gray],
};
export const SessionStatusBadge = ({ status }: { status: SessionStatus }) => <Pill tone={SESSION[status][1]}>{SESSION[status][0]}</Pill>;

const DOC: Record<DocStatus, [string, string]> = {
  PENDING: ["Pending", TONE.gray], UPLOADED: ["Uploaded", TONE.blue], VERIFIED: ["Verified", TONE.green], REJECTED: ["Rejected", TONE.red],
  REUPLOAD_REQUIRED: ["Re-upload needed", TONE.orange],
};
export const DocStatusBadge = ({ status }: { status: DocStatus }) => <Pill tone={DOC[status][1]}>{DOC[status][0]}</Pill>;

// ───────── Progress bars ─────────
export function Bar({ value, tone = "bg-primary", className }: { value: number; tone?: string; className?: string }) {
  return (
    <div className={cn("h-1.5 rounded-full bg-muted overflow-hidden", className)}>
      <div className={cn("h-full rounded-full transition-all", tone)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function FeeBar({ paid, total }: { paid: number; total: number }) {
  const p = pct(paid, total);
  return (
    <div className="min-w-[120px]">
      <div className="flex justify-between text-[11px] text-muted-foreground mb-1">
        <span>{p}% paid</span>
      </div>
      <Bar value={p} tone={p >= 100 ? "bg-emerald-500" : p >= 50 ? "bg-primary" : "bg-amber-500"} />
    </div>
  );
}

export const attendanceTone = (a: number | null) => (a === null ? "bg-muted" : a >= 85 ? "bg-emerald-500" : a >= 75 ? "bg-amber-500" : "bg-red-500");

// ───────── Data loading hook ─────────
/** Loads data on mount and again whenever `deps` change (e.g. server-side filters). `reload()` re-runs the latest fn. */
export function useLoad<T>(fn: () => Promise<T>, initial: T, deps: unknown[] = []) {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);
  const load = useCallback(async () => {
    const my = ++seq.current; // ignore out-of-order responses while the user is typing / switching filters
    setLoading(true); setError("");
    try { const r = await fnRef.current(); if (my === seq.current) setData(r); }
    catch (e: any) { if (my === seq.current) setError(e.message ?? "Something went wrong"); }
    finally { if (my === seq.current) setLoading(false); }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, deps);
  return { data, setData, loading, error, reload: load };
}

/** Debounce a fast-changing value (search boxes) before it goes to the server. */
export function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
