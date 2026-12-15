// Academic sessions tab (dashboard-style).  /college/academic-sessions (+ /{id}, /{id}/status)
import { useMemo, useState } from "react";
import { CalendarClock, CalendarDays, CalendarRange, CheckCircle2, Loader2, Pencil, PlayCircle, Plus, Power, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, ErrorBox, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { sessionApi, type AcademicSession } from "@/lib/college.api";
import { Avatar, DataTable, IconAction, KpiCard, PANEL, Pill, SearchInput, SectionTitle, StatusPill, primaryBtn, selectCls, type Col } from "@/components/college/dash-ui";

export const fmtDate = (d?: string | null) => {
  if (!d) return "—";
  const dt = new Date(`${d.slice(0, 10)}T00:00:00`);
  return Number.isNaN(dt.getTime()) ? d : dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
const range = (a?: string | null, b?: string | null) => (a || b ? `${fmtDate(a)} → ${fmtDate(b)}` : "—");

type Phase = "ongoing" | "upcoming" | "past";
const phaseOf = (s: AcademicSession): Phase => {
  const t = new Date().toLocaleDateString("en-CA"); // local YYYY-MM-DD
  return t < s.start_date.slice(0, 10) ? "upcoming" : t > s.end_date.slice(0, 10) ? "past" : "ongoing";
};
const PHASE: Record<Phase, { tone: "green" | "purple" | "slate"; label: string }> = {
  ongoing: { tone: "green", label: "Ongoing" }, upcoming: { tone: "purple", label: "Upcoming" }, past: { tone: "slate", label: "Completed" },
};

export function SessionPanel({ collegeId }: { collegeId: number }) {
  // Sessions per college are few, so load them all once and filter in the browser (keeps the KPI cards accurate).
  const { data, loading, error, reload } = useLoad(() => sessionApi.list({ college_id: collegeId }), [] as AcademicSession[], [collegeId]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | "true" | "false">("");
  const [timeline, setTimeline] = useState<"" | Phase>("");
  const [form, setForm] = useState<{ session: AcademicSession | null } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const kpi = useMemo(() => ({
    total: data.length,
    ongoing: data.filter((s) => phaseOf(s) === "ongoing").length,
    upcoming: data.filter((s) => phaseOf(s) === "upcoming").length,
    active: data.filter((s) => s.is_active).length,
  }), [data]);
  const rows = useMemo(() => data.filter((s) =>
    (!search.trim() || s.session_name.toLowerCase().includes(search.trim().toLowerCase())) &&
    (status === "" || s.is_active === (status === "true")) &&
    (!timeline || phaseOf(s) === timeline)), [data, search, status, timeline]);

  async function run(s: AcademicSession, fn: () => Promise<unknown>, msg: string) {
    setBusyId(s.id);
    try { await fn(); toast.success(msg); reload(); } catch (e: any) { toast.error(e.message); } finally { setBusyId(null); }
  }
  const remove = (s: AcademicSession) => {
    if (!window.confirm(`Delete session "${s.session_name}"? This cannot be undone.\n\nSessions that already have intakes can only be deactivated.`)) return;
    run(s, () => sessionApi.remove(s.id), "Academic session deleted");
  };

  const cols: Col<AcademicSession>[] = [
    { key: "name", label: "Session", render: (s) => (
      <div className="flex items-center gap-3 min-w-0">
        <Avatar name={s.session_name} />
        <div className="min-w-0"><p className="font-medium truncate">{s.session_name}</p><p className="text-xs text-muted-foreground">{fmtDate(s.start_date)}</p></div>
      </div>) },
    { key: "phase", label: "Timeline", render: (s) => <Pill tone={PHASE[phaseOf(s)].tone}>{PHASE[phaseOf(s)].label}</Pill> },
    { key: "dur", label: "Duration", render: (s) => <span className="whitespace-nowrap">{range(s.start_date, s.end_date)}</span> },
    { key: "adm", label: "Admission window", render: (s) => <span className="text-muted-foreground whitespace-nowrap">{range(s.admission_start_date, s.admission_end_date)}</span> },
    { key: "app", label: "Application window", render: (s) => <span className="text-muted-foreground whitespace-nowrap">{range(s.application_start_date, s.application_end_date)}</span> },
    { key: "status", label: "Status", render: (s) => <StatusPill on={s.is_active} /> },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Total Sessions" value={kpi.total} icon={CalendarRange} tone="blue" />
        <KpiCard title="Ongoing" value={kpi.ongoing} icon={PlayCircle} tone="green" hint="Running right now" />
        <KpiCard title="Upcoming" value={kpi.upcoming} icon={CalendarClock} tone="purple" />
        <KpiCard title="Active" value={kpi.active} icon={CheckCircle2} tone="cyan" hint={`${kpi.total - kpi.active} inactive`} />
      </div>

      <div className={`${PANEL} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center gap-3">
          <SectionTitle icon={CalendarDays} title="Academic Sessions" subtitle={`(${rows.length})`} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search session name" />
            <select className={selectCls} value={timeline} onChange={(e) => setTimeline(e.target.value as any)} aria-label="Timeline">
              <option value="">All timelines</option><option value="ongoing">Ongoing</option><option value="upcoming">Upcoming</option><option value="past">Completed</option>
            </select>
            <select className={selectCls} value={status} onChange={(e) => setStatus(e.target.value as any)} aria-label="Status">
              <option value="">Active & inactive</option><option value="true">Active</option><option value="false">Inactive</option>
            </select>
            <button className={primaryBtn} onClick={() => setForm({ session: null })}><Plus className="h-4 w-4" />Create Session</button>
          </div>
        </div>

        <DataTable
          rows={rows} cols={cols} loading={loading} error={error}
          empty={data.length ? "No sessions match these filters" : "No academic sessions yet — create the first one"}
          actions={(s) => {
            const busy = busyId === s.id;
            return <>
              {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground self-center" />}
              <IconAction title={s.is_active ? "Deactivate" : "Activate"} disabled={busy} onClick={() => run(s, () => sessionApi.setStatus(s.id, !s.is_active), s.is_active ? "Session deactivated" : "Session activated")}>
                <Power className={"h-4 w-4 " + (s.is_active ? "text-red-500" : "text-emerald-500")} />
              </IconAction>
              <IconAction title="Edit" disabled={busy} onClick={() => setForm({ session: s })}><Pencil className="h-4 w-4" /></IconAction>
              <IconAction title="Delete" disabled={busy} onClick={() => remove(s)}><Trash2 className="h-4 w-4 text-red-500" /></IconAction>
            </>;
          }}
        />
      </div>

      {form && <SessionFormModal collegeId={collegeId} session={form.session} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload(); }} />}
    </div>
  );
}

function SessionFormModal({ collegeId, session, onSaved, onClose }: { collegeId: number; session: AcademicSession | null; onSaved: () => void; onClose: () => void }) {
  const isNew = !session;
  const d = (v?: string | null) => (v ? v.slice(0, 10) : "");
  const [f, setF] = useState({
    session_name: session?.session_name ?? "", start_date: d(session?.start_date), end_date: d(session?.end_date),
    admission_start_date: d(session?.admission_start_date), admission_end_date: d(session?.admission_end_date),
    application_start_date: d(session?.application_start_date), application_end_date: d(session?.application_end_date),
    is_active: session?.is_active ?? true,
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const on = (k: keyof typeof f) => (e: React.ChangeEvent<any>) => setF((p) => ({ ...p, [k]: e.target.value }));

  function validate() {
    if (f.session_name.trim().length < 2) return "Session name must be at least 2 characters";
    if (!f.start_date || !f.end_date) return "Start and end dates are required";
    if (f.end_date <= f.start_date) return "End date must be after start date";
    if (f.admission_start_date && f.admission_end_date && f.admission_end_date < f.admission_start_date) return "Admission end date must be on or after its start date";
    if (f.application_start_date && f.application_end_date && f.application_end_date < f.application_start_date) return "Application end date must be on or after its start date";
    return "";
  }
  async function save() {
    const problem = validate(); setErr(problem); if (problem) return;
    setBusy(true);
    try {
      const body = {
        session_name: f.session_name.trim(), start_date: f.start_date, end_date: f.end_date,
        admission_start_date: f.admission_start_date || null, admission_end_date: f.admission_end_date || null,
        application_start_date: f.application_start_date || null, application_end_date: f.application_end_date || null,
      };
      if (isNew) await sessionApi.create({ ...body, college_id: collegeId, is_active: f.is_active });
      else await sessionApi.update(session!.id, body);
      toast.success(isNew ? "Academic session created" : "Academic session updated");
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} width="max-w-2xl" title={isNew ? "Add academic session" : `Edit session — ${session!.session_name}`}
      footer={<>
        <button className={btnGhost} disabled={busy} onClick={onClose}>Cancel</button>
        <button className={btnPrimary} disabled={busy} onClick={save}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{isNew ? "Create session" : "Save changes"}</button>
      </>}>
      {err && <ErrorBox message={err} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Session name *" className="sm:col-span-2"><input className={inputCls} maxLength={100} value={f.session_name} onChange={on("session_name")} placeholder="e.g. 2026-27" /></Field>
        <Field label="Start date *"><input type="date" className={inputCls} value={f.start_date} onChange={on("start_date")} /></Field>
        <Field label="End date *"><input type="date" className={inputCls} value={f.end_date} min={f.start_date || undefined} onChange={on("end_date")} /></Field>
        <Field label="Admission start"><input type="date" className={inputCls} value={f.admission_start_date} onChange={on("admission_start_date")} /></Field>
        <Field label="Admission end"><input type="date" className={inputCls} value={f.admission_end_date} min={f.admission_start_date || undefined} onChange={on("admission_end_date")} /></Field>
        <Field label="Application start"><input type="date" className={inputCls} value={f.application_start_date} onChange={on("application_start_date")} /></Field>
        <Field label="Application end"><input type="date" className={inputCls} value={f.application_end_date} min={f.application_start_date || undefined} onChange={on("application_end_date")} /></Field>
        {isNew && <label className="sm:col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={f.is_active} onChange={(e) => setF((p) => ({ ...p, is_active: e.target.checked }))} />Active</label>}
      </div>
    </Modal>
  );
}
