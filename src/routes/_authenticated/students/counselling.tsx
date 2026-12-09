// Counselling — GET /counselling (+ filters), GET /counselling/stats, POST /counselling, PATCH /counselling/{id}
// (complete / no_show / cancel / reschedule), DELETE /counselling/{id}, GET /followups, PATCH /followups/{id}.
// Rules enforced by the backend and mirrored here: completing needs an outcome; follow-up date only with "completed";
// only a "scheduled" session can be rescheduled.
// UI: a scheduled session has labelled actions (Mark completed / Reschedule / No-show / Cancel); the student of a new
// session is picked from a searchable list (or typed for a walk-in).
import { useEffect, useMemo, useState } from "react";
import { defineRoute, Link } from "@/lib/router-compat";
import { CalendarPlus, Check, CheckCircle2, UserX, Phone, Video, Building2, CalendarDays, CalendarClock, AlertTriangle, PhoneOff, Search, Ban, CalendarSync, Trash2, Users, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Card, StatCard, Tabs, Modal, Field, Loading, Empty, ErrorBox, PromptModal, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { StudentPage, Avatar, SessionStatusBadge, useLoad, useDebounced } from "@/components/student/ui";
import { studentApi, fmtTime, fmtDate, COURSES, COUNSELLORS, OUTCOMES, type Session, type SessionMode, type SessionStatus, type Student, type Followup, type CounsellingStats } from "@/lib/student-api";

export const Route = defineRoute("/_authenticated/students/counselling")({
  head: () => ({ meta: [{ title: "Counselling — DigiCRM" }] }),
  component: CounsellingPage,
});

type Tab = "today" | "upcoming" | "overdue" | "history" | "followups" | "all";
const MODE_ICON: Record<SessionMode, any> = { "In person": Building2, Phone, Video };
const EMPTY_STATS: CounsellingStats = { today: 0, today_pending: 0, upcoming: 0, overdue: 0, scheduled: 0, completed: 0, no_show: 0, cancelled: 0, total: 0, no_show_rate: 0, outcomes: [] };

const startOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const sameDay = (iso: string, d = new Date()) => new Date(iso).toDateString() === d.toDateString();
const dayLabel = (iso: string) => {
  if (sameDay(iso)) return "Today";
  if (sameDay(iso, addDays(new Date(), 1))) return "Tomorrow";
  if (sameDay(iso, addDays(new Date(), -1))) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
};
const toLocalInput = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

function CounsellingPage() {
  const [tab, setTab] = useState<Tab>("today");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [counsellor, setCounsellor] = useState("");
  const [mode, setMode] = useState<SessionMode | "">("");
  const [histStatus, setHistStatus] = useState<SessionStatus | "">("");
  const [scheduling, setScheduling] = useState(false);
  const [completing, setCompleting] = useState<Session | null>(null);
  const [rescheduling, setRescheduling] = useState<Session | null>(null);

  const { data: stats, reload: reloadStats } = useLoad(() => studentApi.sessionStats(), EMPTY_STATS);

  // server-side query per tab
  const params = useMemo(() => {
    const t0 = startOfDay(), t1 = addDays(t0, 1);
    const base = { search, counsellor, mode, limit: 500 } as Record<string, any>;
    if (tab === "today") return { ...base, date_from: t0.toISOString(), date_to: new Date(t1.getTime() - 1).toISOString() };
    if (tab === "upcoming") return { ...base, status: "scheduled", date_from: t1.toISOString() };
    if (tab === "overdue") return { ...base, status: "scheduled", date_to: new Date(t0.getTime() - 1).toISOString() };
    if (tab === "history") return { ...base, status: histStatus };
    return base;
  }, [tab, search, counsellor, mode, histStatus]);

  const { data, setData, loading, error, reload } = useLoad(
    () => (tab === "followups" ? Promise.resolve({ sessions: [] as Session[], total: 0 }) : studentApi.listSessions(params)),
    { sessions: [] as Session[], total: 0 }, [JSON.stringify(params), tab],
  );
  const refresh = () => { reload(); reloadStats(); };

  const shown = useMemo(() => {
    let list = data.sessions;
    if (tab === "history") list = list.filter((s) => s.status !== "scheduled");
    const asc = tab === "today" || tab === "upcoming" || tab === "overdue";
    return [...list].sort((a, b) => (asc ? +new Date(a.scheduled_at) - +new Date(b.scheduled_at) : +new Date(b.scheduled_at) - +new Date(a.scheduled_at)));
  }, [data.sessions, tab]);
  const groups = useMemo(() => {
    const m = new Map<string, Session[]>();
    shown.forEach((s) => { const k = dayLabel(s.scheduled_at); m.set(k, [...(m.get(k) ?? []), s]); });
    return [...m.entries()];
  }, [shown]);

  async function setStatus(s: Session, status: "no_show" | "cancelled") {
    try { await studentApi.updateSession(s.id, { status }); toast.success(status === "no_show" ? "Marked as no-show" : "Session cancelled"); refresh(); }
    catch (e: any) { toast.error(e.message); }
  }
  async function remove(s: Session) {
    if (!window.confirm(`Delete the session with ${s.student_name}? This cannot be undone.`)) return;
    try { await studentApi.deleteSession(s.id); setData((p) => ({ ...p, sessions: p.sessions.filter((x) => x.id !== s.id) })); reloadStats(); toast.success("Session deleted"); }
    catch (e: any) { toast.error(e.message); }
  }

  const tabs = [
    { key: "today" as Tab, label: `Today (${stats.today})` },
    { key: "upcoming" as Tab, label: `Upcoming (${stats.upcoming})` },
    { key: "overdue" as Tab, label: `Overdue (${stats.overdue})` },
    { key: "history" as Tab, label: `History (${stats.completed + stats.no_show + stats.cancelled})` },
    { key: "followups" as Tab, label: "Follow-ups" },
    { key: "all" as Tab, label: `All (${stats.total})` },
  ];

  return (
    <StudentPage>
      <PageHeader
        title="Counselling" subtitle="Schedule sessions, capture outcomes and never miss a follow-up"
        actions={<button className={btnPrimary} onClick={() => setScheduling(true)}><CalendarPlus className="h-4 w-4" /> Schedule session</button>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<CalendarDays className="h-5 w-5" />} label="Today" value={stats.today} hint={`${stats.today_pending} still to go`} tone="blue" />
        <StatCard icon={<CalendarClock className="h-5 w-5" />} label="Upcoming" value={stats.upcoming} tone="purple" />
        <StatCard icon={<AlertTriangle className="h-5 w-5" />} label="Overdue (not closed)" value={stats.overdue} hint="Scheduled in the past" tone="orange" />
        <StatCard icon={<PhoneOff className="h-5 w-5" />} label="No-show rate" value={`${stats.no_show_rate}%`} hint={`${stats.completed} completed · ${stats.no_show} no-show`} tone="red" />
      </div>

      {stats.outcomes.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          {stats.outcomes.map((o) => <span key={o.outcome} className="rounded-full bg-muted px-2.5 py-1">{o.outcome} <b>{o.count}</b></span>)}
        </div>
      )}

      <Card>
        <div className="px-4 pt-2 overflow-x-auto"><Tabs tabs={tabs} value={tab} onChange={setTab} /></div>

        {tab !== "followups" && (
          <div className="p-4 border-b flex flex-wrap gap-2 items-center">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input className={inputCls + " !pl-9"} placeholder="Student name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <select className={inputCls + " !w-auto"} value={counsellor} onChange={(e) => setCounsellor(e.target.value)}><option value="">All counsellors</option>{COUNSELLORS.map((c) => <option key={c}>{c}</option>)}</select>
            <select className={inputCls + " !w-auto"} value={mode} onChange={(e) => setMode(e.target.value as SessionMode | "")}><option value="">All modes</option><option>In person</option><option>Phone</option><option>Video</option></select>
            {tab === "history" && (
              <select className={inputCls + " !w-auto"} value={histStatus} onChange={(e) => setHistStatus(e.target.value as SessionStatus | "")}>
                <option value="">All closed</option><option value="completed">Completed</option><option value="no_show">No show</option><option value="cancelled">Cancelled</option>
              </select>
            )}
          </div>
        )}

        {tab === "followups" ? <FollowupsPanel onChanged={reloadStats} /> : (
          <>
            {error && <div className="p-4"><ErrorBox message={error} /></div>}
            {loading && <Loading />}
            {!loading && shown.length === 0 && <Empty text={tab === "today" ? "No sessions today — a good time to follow up on leads" : "No sessions here"} />}
            <div className="p-4 space-y-5">
              {groups.map(([label, list]) => (
                <section key={label}>
                  <h4 className="text-xs font-semibold text-muted-foreground mb-2">{label}</h4>
                  <div className="space-y-2">
                    {list.map((s) => {
                      const Icon = MODE_ICON[s.mode] ?? Building2;
                      return (
                        <div key={s.id} className="flex flex-wrap items-center gap-4 rounded-xl border p-3.5 hover:bg-muted/30 transition-colors">
                          <div className="w-16 text-center shrink-0">
                            <p className="text-sm font-semibold">{fmtTime(s.scheduled_at)}</p>
                            <p className="text-[11px] text-muted-foreground flex items-center justify-center gap-1"><Icon className="h-3 w-3" />{s.mode}</p>
                          </div>
                          <Avatar name={s.student_name} />
                          <div className="min-w-[180px] flex-1">
                            <p className="font-medium leading-tight">
                              {s.student_id ? <Link to="/students/$studentId" params={{ studentId: s.student_id }} className="hover:underline">{s.student_name}</Link> : s.student_name}
                              <span className="text-xs font-normal text-muted-foreground"> · {s.phone}</span>
                              {!s.student_id && <span className="ml-2 text-[10px] rounded bg-amber-500/10 text-amber-600 px-1.5 py-0.5">not linked to a student</span>}
                            </p>
                            <p className="text-xs text-muted-foreground">{s.course || "No course"} · with {s.counsellor || "unassigned"}</p>
                            {s.notes && <p className="text-xs mt-1 text-muted-foreground italic">“{s.notes}”</p>}
                          </div>
                          <div className="flex items-center gap-3">
                            {s.outcome && <span className="text-xs rounded-md bg-muted px-2 py-1" title="Result recorded when the session was completed">Outcome: <b className="font-medium">{s.outcome}</b></span>}
                            <SessionStatusBadge status={s.status} />
                          </div>
                          <div className="flex gap-1.5">
                            {s.status === "scheduled" && <>
                              <button className={btnGhost + " !h-8 !px-2.5 text-xs text-emerald-600"} onClick={() => setCompleting(s)} title="The session has happened: record its outcome and mark it as completed"><CheckCircle2 className="h-3.5 w-3.5" /> Mark completed</button>
                              <button className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => setRescheduling(s)} title="Change the date or time"><CalendarSync className="h-3.5 w-3.5" /> Reschedule</button>
                              <button className={btnGhost + " !h-8 !px-2.5 text-xs text-red-600"} onClick={() => setStatus(s, "no_show")} title="The student did not turn up"><UserX className="h-3.5 w-3.5" /> No-show</button>
                              <button className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => setStatus(s, "cancelled")} title="Cancel this session"><Ban className="h-3.5 w-3.5" /> Cancel</button>
                            </>}
                            <button className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => remove(s)} title="Delete session" aria-label="Delete session"><Trash2 className="h-3.5 w-3.5" /></button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
      </Card>

      <ScheduleModal open={scheduling} onClose={() => setScheduling(false)} onCreated={() => { setScheduling(false); toast.success("Session scheduled"); refresh(); }} />
      <CompleteModal session={completing} onClose={() => setCompleting(null)} onDone={() => { setCompleting(null); toast.success("Outcome saved"); refresh(); }} />
      <RescheduleModal session={rescheduling} onClose={() => setRescheduling(null)} onDone={() => { setRescheduling(null); toast.success("Session rescheduled"); refresh(); }} />
    </StudentPage>
  );
}

// ───────── Follow-ups (pending, due soonest first) ─────────
function FollowupsPanel({ onChanged }: { onChanged: () => void }) {
  const { data, loading, error, reload } = useLoad(() => studentApi.listFollowups({ status: "pending" }), { followups: [] as Followup[], total: 0 });
  const [done, setDone] = useState<Followup | null>(null);
  async function cancel(f: Followup) {
    try { await studentApi.updateFollowup(f.id, { status: "cancelled" }); toast.success("Follow-up cancelled"); reload(); onChanged(); } catch (e: any) { toast.error(e.message); }
  }
  return (
    <div className="p-4 space-y-2">
      {error && <ErrorBox message={error} />}
      {loading && <Loading />}
      {!loading && data.followups.length === 0 && <Empty text="No pending follow-ups" />}
      {data.followups.map((f) => {
        const overdue = new Date(f.due_at) < new Date();
        return (
          <div key={f.id} className="flex flex-wrap items-center gap-4 rounded-xl border p-3.5">
            <Avatar name={f.student_name ?? "?"} />
            <div className="flex-1 min-w-[200px]">
              <p className="font-medium leading-tight"><Link to="/students/$studentId" params={{ studentId: f.student_id }} className="hover:underline">{f.student_name}</Link></p>
              <p className="text-xs text-muted-foreground capitalize">{f.followup_type} · <span className={overdue ? "text-red-600 font-medium" : ""}>{fmtDate(f.due_at)} {fmtTime(f.due_at)}{overdue ? " (overdue)" : ""}</span></p>
              {f.notes && <p className="text-xs mt-1 text-muted-foreground italic">“{f.notes}”</p>}
            </div>
            <div className="flex gap-1.5">
              <button className={btnGhost + " !h-8 !px-2.5 text-xs text-emerald-600"} onClick={() => setDone(f)}><Check className="h-3.5 w-3.5" /> Done</button>
              <button className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => cancel(f)}>Cancel</button>
            </div>
          </div>
        );
      })}
      <PromptModal open={!!done} title="Complete follow-up" label="Result (required)" submitLabel="Mark done" onClose={() => setDone(null)}
        onSubmit={async (result) => { await studentApi.updateFollowup(done!.id, { status: "done", result }); toast.success("Follow-up completed"); setDone(null); reload(); onChanged(); }} />
    </div>
  );
}

// ───────── Schedule: pick an existing student from a searchable list, or type a walk-in's name + phone ─────────
function ScheduleModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const blank = { student_name: "", phone: "", course: "", counsellor: COUNSELLORS[0], date: "", time: "11:00", mode: "In person" as SessionMode, notes: "" };
  const [f, setF] = useState(blank);
  const [who, setWho] = useState<"existing" | "new">("existing");
  const [picked, setPicked] = useState<Student | null>(null);
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<any>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const { data: found, loading: searching } = useLoad(
    () => (open && who === "existing" && !picked ? studentApi.listStudents({ search: search.trim() || undefined, limit: 20 }) : Promise.resolve({ students: [] as Student[], total: 0 })),
    { students: [] as Student[], total: 0 }, [open, who, search, picked?.id],
  );
  const options = found.students.filter((s) => s.stage !== "dropped");

  const reset = () => { setF(blank); setWho("existing"); setPicked(null); setQ(""); setErr(""); };
  const close = () => { reset(); onClose(); };
  const switchWho = (w: "existing" | "new") => { setWho(w); setPicked(null); setQ(""); setErr(""); setF((p) => ({ ...p, student_name: "", phone: "" })); };
  const pick = (s: Student) => { setPicked(s); setErr(""); setF((p) => ({ ...p, student_name: s.name, phone: s.phone, course: s.course || "", counsellor: s.counsellor || p.counsellor })); };
  const unpick = () => { setPicked(null); setF((p) => ({ ...p, student_name: "", phone: "" })); };

  async function submit() {
    if (who === "existing" && !picked) return setErr("Select a student from the list, or switch to “New person”");
    if (who === "new" && (!f.student_name.trim() || !f.phone.trim())) return setErr("Student name and mobile number are required");
    if (!f.date) return setErr("Pick a date for the session");
    setBusy(true); setErr("");
    try {
      await studentApi.createSession({
        student_profile_id: picked?.id ?? null, student_name: f.student_name.trim(), phone: f.phone.trim(), course: f.course || null,
        counsellor: f.counsellor || null, scheduled_at: new Date(`${f.date}T${f.time}`).toISOString(), mode: f.mode, notes: f.notes || null,
      });
      reset(); onCreated();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  const tabBtn = (active: boolean) => "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors " + (active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground");

  return (
    <Modal open={open} onClose={close} title="Schedule counselling session" width="max-w-xl"
      footer={<><button className={btnGhost} onClick={close}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={submit}>{busy ? "Saving…" : "Schedule"}</button></>}>
      {err && <ErrorBox message={err} />}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2 space-y-2">
          <span className="text-xs font-medium text-muted-foreground">Student *</span>
          <div className="inline-flex rounded-lg border p-0.5 ml-3">
            <button type="button" className={tabBtn(who === "existing")} onClick={() => switchWho("existing")}><Users className="h-3.5 w-3.5" /> Existing student</button>
            <button type="button" className={tabBtn(who === "new")} onClick={() => switchWho("new")}><UserPlus className="h-3.5 w-3.5" /> New person</button>
          </div>

          {who === "existing" && (picked ? (
            <div className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3">
              <Avatar name={picked.name} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium leading-tight">{picked.name}</p>
                <p className="text-xs text-muted-foreground truncate">{picked.phone}{picked.course ? ` · ${picked.course}` : ""} · {picked.student_number}</p>
              </div>
              <button type="button" className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={unpick}>Change</button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input className={inputCls + " !pl-9"} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or phone" autoFocus />
              </div>
              <div className="max-h-52 overflow-y-auto rounded-lg border divide-y">
                {searching && options.length === 0 && <p className="px-3 py-3 text-xs text-muted-foreground">Loading students…</p>}
                {!searching && options.length === 0 && (
                  <p className="px-3 py-3 text-xs text-muted-foreground">{q.trim() ? "No student found. Use “New person” to schedule a walk-in." : "No students yet. Use “New person”."}</p>
                )}
                {options.map((s) => (
                  <button key={s.id} type="button" onClick={() => pick(s)} className="w-full flex items-center gap-3 text-left px-3 py-2 hover:bg-muted/50">
                    <Avatar name={s.name} size="h-7 w-7" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm leading-tight truncate">{s.name}</span>
                      <span className="block text-xs text-muted-foreground truncate">{s.phone}{s.course ? ` · ${s.course}` : ""}</span>
                    </span>
                    <span className="text-[11px] capitalize text-muted-foreground">{s.stage}</span>
                  </button>
                ))}
              </div>
              {found.total > options.length && <p className="text-[11px] text-muted-foreground">Showing the first {options.length} of {found.total}. Type to narrow the list.</p>}
            </div>
          ))}

          {who === "new" && (
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Name *"><input className={inputCls} value={f.student_name} onChange={set("student_name")} placeholder="Full name" autoFocus /></Field>
              <Field label="Mobile *"><input className={inputCls} value={f.phone} onChange={set("phone")} inputMode="numeric" /></Field>
              <p className="sm:col-span-2 text-xs text-muted-foreground -mt-1">For someone who is not a student yet. If a student with this mobile number already exists, the session is linked to them automatically.</p>
            </div>
          )}
        </div>

        <Field label="Course"><select className={inputCls} value={f.course} onChange={set("course")}><option value="">—</option>{f.course && !COURSES.some((c) => c.name === f.course) && <option>{f.course}</option>}{COURSES.map((c) => <option key={c.name}>{c.name}</option>)}</select></Field>
        <Field label="Counsellor"><select className={inputCls} value={f.counsellor} onChange={set("counsellor")}><option value="">—</option>{COUNSELLORS.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Date *"><input type="date" className={inputCls} value={f.date} onChange={set("date")} /></Field>
        <Field label="Time"><input type="time" className={inputCls} value={f.time} onChange={set("time")} /></Field>
        <Field label="Mode" className="sm:col-span-2"><select className={inputCls} value={f.mode} onChange={set("mode")}><option>In person</option><option>Phone</option><option>Video</option></select></Field>
        <Field label="Agenda" className="sm:col-span-2"><textarea rows={2} className={inputCls + " !h-auto py-2"} value={f.notes} onChange={set("notes")} /></Field>
      </div>
    </Modal>
  );
}

function CompleteModal({ session, onClose, onDone }: { session: Session | null; onClose: () => void; onDone: () => void }) {
  const [outcome, setOutcome] = useState("");
  const [notes, setNotes] = useState("");
  const [fu, setFu] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // start clean every time a different session is opened
  useEffect(() => { setOutcome(""); setNotes(""); setFu(""); setErr(""); }, [session?.id]);
  return (
    <Modal open={!!session} onClose={onClose} title={`Mark completed${session ? ` · ${session.student_name}` : ""}`}
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button>
        <button className={btnPrimary} disabled={busy || !outcome} onClick={async () => {
          setBusy(true); setErr("");
          try {
            await studentApi.updateSession(session!.id, { status: "completed", outcome, notes: notes || session!.notes || undefined, followup_at: fu ? new Date(fu).toISOString() : undefined });
            onDone();
          } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
        }}>{busy ? "Saving…" : "Save & mark completed"}</button></>}>
      {err && <ErrorBox message={err} />}
      <p className="text-xs text-muted-foreground">Record how the session went. Saving marks it as <b>Completed</b>; it then moves to History.</p>
      <Field label="Outcome * (how did it go?)">
        <select className={inputCls} value={outcome} onChange={(e) => setOutcome(e.target.value)}>
          <option value="">Select an outcome…</option>
          {OUTCOMES.map((o) => <option key={o}>{o}</option>)}
        </select>
      </Field>
      <Field label="Session notes"><textarea rows={3} className={inputCls + " !h-auto py-2"} defaultValue={session?.notes} onChange={(e) => setNotes(e.target.value)} placeholder="What was discussed, objections, next step…" /></Field>
      <Field label="Schedule next follow-up (optional)">
        <input type="datetime-local" className={inputCls} value={fu} onChange={(e) => setFu(e.target.value)} />
        {!session?.student_id && fu && <p className="text-xs text-amber-600 mt-1">This session is not linked to a student, so no follow-up will be created.</p>}
      </Field>
    </Modal>
  );
}

function RescheduleModal({ session, onClose, onDone }: { session: Session | null; onClose: () => void; onDone: () => void }) {
  const [at, setAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const value = at || (session ? toLocalInput(session.scheduled_at) : "");
  return (
    <Modal open={!!session} onClose={onClose} title={`Reschedule${session ? ` · ${session.student_name}` : ""}`}
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button>
        <button className={btnPrimary} disabled={busy || !value} onClick={async () => {
          setBusy(true); setErr("");
          try { await studentApi.updateSession(session!.id, { scheduled_at: new Date(value).toISOString() }); setAt(""); onDone(); }
          catch (e: any) { setErr(e.message); } finally { setBusy(false); }
        }}>{busy ? "Saving…" : "Reschedule"}</button></>}>
      {err && <ErrorBox message={err} />}
      <Field label="New date & time"><input type="datetime-local" className={inputCls} value={value} onChange={(e) => setAt(e.target.value)} /></Field>
    </Modal>
  );
}