// src/routes/_authenticated/students/$studentId.tsx
// Student 360 page (data layer: src/lib/student-api.ts). Uses the backend endpoints under /api/v1/student that the current pages don't touch yet:
//   GET/PATCH /students/{id}, PUT /students/{id}/academics, POST /students/{id}/drop
//   PUT /students/{id}/counselling-needs, POST /students/{id}/followups, PATCH /followups/{id}
//   POST/PATCH /counselling, POST /applications, PATCH /applications/{id}/status, POST /applications/{id}/enroll
//   GET/POST /applications/{id}/documents, PATCH /documents/{id}/verify
//   PATCH /students/{id}/enrollment, GET/POST /students/{id}/payments, POST /students/{id}/fee-reminder
// Link to it from the All Students table:  <Link to="/students/$studentId" params={{ studentId: r.id }}>
import { useState, type ReactNode } from "react";
import { PaymentDialog } from "@/components/student/payment-dialog";
import { ApplicationDialog } from "@/components/student/application-dialogs";
import { defineRoute, Link } from "@/lib/router-compat";
import { ArrowLeft, Pencil, UserMinus, CalendarPlus, BellRing, Plus, IndianRupee, Check, X, Phone, Mail, MapPin, Users, GraduationCap, Wallet, BookOpen } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Card, StatCard, Modal, Loading, Empty, ErrorBox, Field, Tabs, Notice, PromptModal, inputCls, btnPrimary, btnGhost, th, td } from "@/components/fintech/ui";
import { StudentPage, Avatar, StudentStageBadge, AppStatusBadge, SessionStatusBadge, FeeBar, Bar, useLoad, attendanceTone } from "@/components/student/ui";
import { studentApi, fmtMoney, fmtDate, fmtTime, COURSES, BRANCHES, COUNSELLORS, SOURCES, OUTCOMES, type SessionMode, type StudentDetail as Detail, type Session as SessionRow, type Followup, type Application as AppRow, type Enrollment, type Needs, type Qualification, type Exam } from "@/lib/student-api";

export const Route = defineRoute("/_authenticated/students/$studentId")({
  head: () => ({ meta: [{ title: "Student Profile — DigiCRM" }] }),
  component: StudentDetailRoute,
});

const toIso = (local: string) => new Date(local).toISOString();

// ───────────────────────── small helpers ─────────────────────────
function useAction() {
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string, after?: () => void) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); after?.(); }
    catch (e: any) { toast.error(e?.message ?? "Something went wrong"); }
    finally { setBusy(false); }
  };
  return { busy, run };
}
const Info = ({ icon, v }: { icon: ReactNode; v?: string | null }) => (
  <div className="flex items-center gap-2 text-sm"><span className="text-muted-foreground">{icon}</span><span>{v || "—"}</span></div>
);
const KV = ({ k, v }: { k: string; v?: ReactNode }) => (
  <div><p className="text-xs text-muted-foreground">{k}</p><p className="text-sm">{v || "—"}</p></div>
);
const num = (v: string) => (v === "" ? null : Number(v));
const Section = ({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) => (
  <Card>
    <div className="px-4 py-3 border-b flex items-center justify-between gap-2"><h3 className="font-semibold text-sm">{title}</h3><div className="flex gap-2">{actions}</div></div>
    <div className="p-4">{children}</div>
  </Card>
);

// ───────────────────────── page ─────────────────────────
function StudentDetailRoute() {
  const { studentId } = Route.useParams();
  return <StudentDetail key={studentId} id={Number(studentId)} />;
}

type TabKey = "overview" | "counselling" | "applications" | "fees" | "history";

function StudentDetail({ id }: { id: number }) {
  const { data: s, loading, error, reload } = useLoad(() => studentApi.getStudent(id), null as Detail | null);
  const [tab, setTab] = useState<TabKey>("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [dropOpen, setDropOpen] = useState(false);

  if (loading && !s) return <StudentPage><Loading /></StudentPage>;
  if (!s) return <StudentPage><Link to="/students/all" className={btnGhost + " w-fit"}><ArrowLeft className="h-4 w-4" /> Back</Link><ErrorBox message={error || "Student not found"} /></StudentPage>;

  const dropped = s.stage === "dropped";
  return (
    <StudentPage>
      <Link to="/students/all" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground w-fit"><ArrowLeft className="h-4 w-4" /> All students</Link>

      <PageHeader
        title={s.name}
        subtitle={`${s.student_number}${s.enrollment_number ? ` · ${s.enrollment_number}` : ""} · added ${fmtDate(s.created_at)}`}
        actions={<>
          <StudentStageBadge stage={s.stage} />
          <button className={btnGhost} onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</button>
          {!dropped && <button className={btnGhost + " !text-red-600"} onClick={() => setDropOpen(true)}><UserMinus className="h-4 w-4" /> Drop</button>}
        </>}
      />
      {error && <ErrorBox message={error} />}
      {dropped && <Notice tone="warn">This student has been dropped{s.enrollment?.drop_reason ? `: ${s.enrollment.drop_reason}` : s.stage_history[0]?.remarks ? `: ${s.stage_history[0].remarks}` : ""}. Payments and new applications are blocked.</Notice>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<BookOpen className="h-5 w-5" />} label="Course" value={s.course || "—"} hint={s.batch ?? s.branch} tone="blue" />
        <StatCard icon={<IndianRupee className="h-5 w-5" />} label="Fee paid" value={fmtMoney(s.fee.paid)} hint={`of ${fmtMoney(s.fee.total)}`} tone="green" />
        <StatCard icon={<Wallet className="h-5 w-5" />} label="Fee pending" value={fmtMoney(s.fee.pending)} hint={s.fee.status} tone="orange" />
        <StatCard icon={<GraduationCap className="h-5 w-5" />} label="Counsellor" value={s.counsellor || "—"} hint={s.source ? `via ${s.source}` : undefined} tone="purple" />
      </div>

      <Tabs<TabKey>
        value={tab} onChange={setTab}
        tabs={[
          { key: "overview", label: "Overview" },
          { key: "counselling", label: `Counselling (${s.counselling_sessions.length})` },
          { key: "applications", label: `Applications (${s.applications.length})` },
          { key: "fees", label: "Enrollment & fees" },
          { key: "history", label: "History" },
        ]}
      />

      {tab === "overview" && <OverviewTab s={s} reload={reload} />}
      {tab === "counselling" && <CounsellingTab s={s} reload={reload} />}
      {tab === "applications" && <ApplicationsTab s={s} reload={reload} />}
      {tab === "fees" && <FeesTab s={s} reload={reload} />}
      {tab === "history" && <HistoryTab s={s} />}

      <EditModal open={editOpen} s={s} onClose={() => setEditOpen(false)} onSaved={() => { setEditOpen(false); reload(); }} />
      <PromptModal
        open={dropOpen} title={`Drop ${s.name}`} label="Reason" minLength={3} submitLabel="Drop student"
        hint="Pending follow-ups will be cancelled and the enrollment (if any) is marked dropped."
        onClose={() => setDropOpen(false)}
        onSubmit={async (reason) => { await studentApi.dropStudent(id, reason); toast.success("Student dropped"); setDropOpen(false); reload(); }}
      />
    </StudentPage>
  );
}

// ───────────────────────── Edit student ─────────────────────────
const EDIT_FIELDS = ["name", "phone", "email", "city", "state", "address", "guardian_name", "guardian_phone", "course", "branch", "counsellor", "source", "notes"] as const;

function EditModal({ open, s, onClose, onSaved }: { open: boolean; s: Detail; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Record<string, string>>({});
  const [fee, setFee] = useState("");
  const { busy, run } = useAction();
  const [seed, setSeed] = useState(false);
  if (open && !seed) {
    setSeed(true);
    setF(Object.fromEntries(EDIT_FIELDS.map((k) => [k, (s as any)[k] ?? ""])));
    setFee(String(s.fee_total ?? 0));
  }
  if (!open && seed) setSeed(false);
  const set = (k: string) => (e: any) => setF((p) => ({ ...p, [k]: e.target.value }));
  const text = (k: string, label: string, type = "text") => <Field label={label}><input type={type} className={inputCls} value={f[k] ?? ""} onChange={set(k)} /></Field>;
  const pick = (k: string, label: string, opts: string[]) => (
    <Field label={label}>
      <select className={inputCls} value={f[k] ?? ""} onChange={set(k)}>
        <option value="">—</option>
        {f[k] && !opts.includes(f[k]) && <option>{f[k]}</option>}
        {opts.map((o) => <option key={o}>{o}</option>)}
      </select>
    </Field>
  );

  function save() {
    const diff: Record<string, unknown> = {};
    for (const k of EDIT_FIELDS) {
      const old = (s as any)[k] ?? "";
      if ((f[k] ?? "") !== old) diff[k] = f[k] === "" ? null : f[k].trim();
    }
    if (Number(fee) !== s.fee_total) diff.fee_total = Number(fee);
    if (!Object.keys(diff).length) return onClose();
    run(() => studentApi.updateStudent(s.id, diff), "Student updated", onSaved);
  }

  return (
    <Modal open={open} onClose={onClose} title="Edit student" width="max-w-2xl"
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></>}>
      <div className="grid sm:grid-cols-2 gap-3">
        {text("name", "Full name")}{text("phone", "Phone")}{text("email", "Email", "email")}{text("city", "City")}
        {text("state", "State")}{text("address", "Address")}{text("guardian_name", "Guardian name")}{text("guardian_phone", "Guardian phone")}
        {pick("course", "Course", COURSES.map((c) => c.name))}{pick("branch", "Branch", BRANCHES)}
        {pick("counsellor", "Counsellor", COUNSELLORS)}{pick("source", "Source", SOURCES)}
        <Field label={`Total fee (paid so far ${fmtMoney(s.fee_paid)})`}><input type="number" min={0} className={inputCls} value={fee} onChange={(e) => setFee(e.target.value)} /></Field>
      </div>
      <Field label="Notes"><textarea className={inputCls + " h-20 py-2"} value={f.notes ?? ""} onChange={set("notes")} /></Field>
    </Modal>
  );
}

// ───────────────────────── Overview ─────────────────────────
function OverviewTab({ s, reload }: { s: Detail; reload: () => void }) {
  const [acadOpen, setAcadOpen] = useState(false);
  const quals = s.academic_info?.qualifications ?? [];
  const exams = s.academic_info?.entrance_exams ?? [];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title="Contact">
        <div className="flex items-center gap-3 mb-4"><Avatar name={s.name} size="h-12 w-12 text-sm" /><div><p className="font-medium">{s.name}</p><p className="text-xs text-muted-foreground">{s.gender ?? "—"} · DOB {fmtDate(s.date_of_birth)}</p></div></div>
        <div className="grid sm:grid-cols-2 gap-3">
          <Info icon={<Phone className="h-4 w-4" />} v={s.phone} />
          <Info icon={<Mail className="h-4 w-4" />} v={s.email} />
          <Info icon={<MapPin className="h-4 w-4" />} v={[s.address, s.city, s.state, s.postal_code, s.country].filter(Boolean).join(", ")} />
          <Info icon={<Users className="h-4 w-4" />} v={[s.guardian_name, s.guardian_relationship && `(${s.guardian_relationship})`, s.guardian_phone].filter(Boolean).join(" ")} />
        </div>
        <div className="grid sm:grid-cols-2 gap-3 mt-4 pt-4 border-t">
          <KV k="Guardian email" v={s.guardian_email} />
          <KV k="Emergency contact" v={[s.emergency_contact_name, s.emergency_contact_phone].filter(Boolean).join(" · ")} />
          <KV k="Nationality" v={s.nationality} />
          <KV k="Branch" v={s.branch} />
        </div>
        {s.notes && <p className="mt-4 pt-4 border-t text-sm text-muted-foreground whitespace-pre-wrap">{s.notes}</p>}
      </Section>

      <Section title="Academics" actions={<button className={btnGhost + " !h-8"} onClick={() => setAcadOpen(true)}><Pencil className="h-3.5 w-3.5" /> Edit</button>}>
        <div className="grid sm:grid-cols-2 gap-3 mb-4">
          <KV k="Last qualification" v={s.last_qualification} />
          <KV k="Institution" v={s.previous_institution} />
          <KV k="Passing year" v={s.passing_year} />
          <KV k="Percentage" v={s.percentage} />
        </div>
        {quals.length === 0 && exams.length === 0 ? <Empty text="No qualifications or entrance exams added" /> : (
          <div className="space-y-3">
            {quals.map((q, i) => (
              <div key={i} className="rounded-lg border p-3 text-sm flex justify-between gap-3">
                <div><p className="font-medium">{q.qualification}{q.stream ? ` · ${q.stream}` : ""}</p><p className="text-xs text-muted-foreground">{[q.institution, q.board_university, q.year].filter(Boolean).join(" · ")}</p></div>
                <span className="font-semibold">{q.percentage != null ? `${q.percentage}%` : ""}</span>
              </div>
            ))}
            {exams.map((e, i) => (
              <div key={i} className="rounded-lg border p-3 text-sm flex justify-between gap-3">
                <div><p className="font-medium">{e.name}{e.year ? ` ${e.year}` : ""}</p><p className="text-xs text-muted-foreground">{e.roll_number ? `Roll ${e.roll_number}` : ""}</p></div>
                <span className="text-right">{e.score != null && <span className="font-semibold block">{e.score}</span>}{e.rank != null && <span className="text-xs text-muted-foreground">AIR {e.rank}</span>}</span>
              </div>
            ))}
          </div>
        )}
      </Section>

      <AcademicsModal open={acadOpen} s={s} onClose={() => setAcadOpen(false)} onSaved={() => { setAcadOpen(false); reload(); }} />
    </div>
  );
}

function AcademicsModal({ open, s, onClose, onSaved }: { open: boolean; s: Detail; onClose: () => void; onSaved: () => void }) {
  const [quals, setQuals] = useState<Qualification[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [seed, setSeed] = useState(false);
  const { busy, run } = useAction();
  if (open && !seed) { setSeed(true); setQuals(s.academic_info?.qualifications ?? []); setExams(s.academic_info?.entrance_exams ?? []); }
  if (!open && seed) setSeed(false);
  const upQ = (i: number, p: Partial<Qualification>) => setQuals((a) => a.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const upE = (i: number, p: Partial<Exam>) => setExams((a) => a.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const save = () => {
    if (quals.some((q) => !q.qualification?.trim()) || exams.some((e) => !e.name?.trim())) return toast.error("Every row needs a name");
    run(() => studentApi.setAcademics(s.id, { qualifications: quals, entrance_exams: exams }), "Academic details saved", onSaved);
  };
  return (
    <Modal open={open} onClose={onClose} title="Academic details" width="max-w-3xl"
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</button></>}>
      <div className="flex items-center justify-between"><h4 className="text-sm font-semibold">Qualifications</h4><button className={btnGhost + " !h-8"} onClick={() => setQuals((a) => [...a, { qualification: "" }])}><Plus className="h-3.5 w-3.5" /> Add</button></div>
      {quals.map((q, i) => (
        <div key={i} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
          <Field label="Qualification" className="sm:col-span-2"><input className={inputCls} placeholder="10th / 12th / Graduation" value={q.qualification} onChange={(e) => upQ(i, { qualification: e.target.value })} /></Field>
          <Field label="Board / University" className="sm:col-span-2"><input className={inputCls} value={q.board_university ?? ""} onChange={(e) => upQ(i, { board_university: e.target.value })} /></Field>
          <Field label="Year"><input type="number" className={inputCls} value={q.year ?? ""} onChange={(e) => upQ(i, { year: num(e.target.value) })} /></Field>
          <Field label="%"><input type="number" min={0} max={100} className={inputCls} value={q.percentage ?? ""} onChange={(e) => upQ(i, { percentage: num(e.target.value) })} /></Field>
          <button className={btnGhost + " !h-9"} onClick={() => setQuals((a) => a.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
        </div>
      ))}
      <div className="flex items-center justify-between pt-2"><h4 className="text-sm font-semibold">Entrance exams</h4><button className={btnGhost + " !h-8"} onClick={() => setExams((a) => [...a, { name: "" }])}><Plus className="h-3.5 w-3.5" /> Add</button></div>
      {exams.map((e, i) => (
        <div key={i} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
          <Field label="Exam" className="sm:col-span-2"><input className={inputCls} placeholder="NEET / JEE / CUET" value={e.name} onChange={(ev) => upE(i, { name: ev.target.value })} /></Field>
          <Field label="Year"><input type="number" className={inputCls} value={e.year ?? ""} onChange={(ev) => upE(i, { year: num(ev.target.value) })} /></Field>
          <Field label="Score"><input type="number" className={inputCls} value={e.score ?? ""} onChange={(ev) => upE(i, { score: num(ev.target.value) })} /></Field>
          <Field label="Rank"><input type="number" min={1} className={inputCls} value={e.rank ?? ""} onChange={(ev) => upE(i, { rank: num(ev.target.value) })} /></Field>
          <button className={btnGhost + " !h-9"} onClick={() => setExams((a) => a.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
        </div>
      ))}
    </Modal>
  );
}

// ───────────────────────── Counselling ─────────────────────────
function CounsellingTab({ s, reload }: { s: Detail; reload: () => void }) {
  const [schedOpen, setSchedOpen] = useState(false);
  const [closing, setClosing] = useState<SessionRow | null>(null);
  const [fuOpen, setFuOpen] = useState(false);
  const [doneFu, setDoneFu] = useState<Followup | null>(null);
  const { run } = useAction();
  const blocked = s.stage === "dropped";

  return (
    <div className="space-y-4">
      <NeedsCard s={s} reload={reload} />

      <Section title="Sessions" actions={!blocked && <button className={btnPrimary + " !h-8"} onClick={() => setSchedOpen(true)}><CalendarPlus className="h-3.5 w-3.5" /> Schedule</button>}>
        {s.counselling_sessions.length === 0 ? <Empty text="No counselling sessions yet" /> : (
          <div className="overflow-x-auto -m-4">
            <table className="w-full">
              <thead className="bg-muted/40"><tr><th className={th}>When</th><th className={th}>Counsellor</th><th className={th}>Mode</th><th className={th}>Status</th><th className={th}>Outcome</th><th className={th}></th></tr></thead>
              <tbody>
                {s.counselling_sessions.map((x) => (
                  <tr key={x.id} className="border-t">
                    <td className={td}>{fmtDate(x.scheduled_at)} · {fmtTime(x.scheduled_at)}</td>
                    <td className={td + " text-muted-foreground"}>{x.counsellor || "—"}</td>
                    <td className={td}>{x.mode}</td>
                    <td className={td}><SessionStatusBadge status={x.status} /></td>
                    <td className={td + " text-muted-foreground"}>{x.outcome ?? "—"}</td>
                    <td className={td + " text-right"}>
                      {x.status === "scheduled" && (
                        <div className="flex justify-end gap-1.5">
                          <button className={btnGhost + " !h-8"} onClick={() => setClosing(x)}><Check className="h-3.5 w-3.5" /> Complete</button>
                          <button className={btnGhost + " !h-8"} onClick={() => run(() => studentApi.updateSession(x.id, { status: "no_show" }), "Marked no-show", reload)}>No show</button>
                          <button className={btnGhost + " !h-8"} onClick={() => run(() => studentApi.updateSession(x.id, { status: "cancelled" }), "Session cancelled", reload)}>Cancel</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Pending follow-ups" actions={!blocked && <button className={btnGhost + " !h-8"} onClick={() => setFuOpen(true)}><Plus className="h-3.5 w-3.5" /> Add</button>}>
        {s.pending_followups.length === 0 ? <Empty text="No pending follow-ups" /> : (
          <ul className="divide-y -my-2">
            {s.pending_followups.map((f) => {
              const overdue = new Date(f.due_at) < new Date();
              return (
                <li key={f.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium capitalize">{f.followup_type} <span className={overdue ? "text-red-600 font-normal" : "text-muted-foreground font-normal"}>· {fmtDate(f.due_at)} {fmtTime(f.due_at)}{overdue ? " (overdue)" : ""}</span></p>
                    {f.notes && <p className="text-xs text-muted-foreground">{f.notes}</p>}
                  </div>
                  <div className="flex gap-1.5">
                    <button className={btnGhost + " !h-8"} onClick={() => setDoneFu(f)}><Check className="h-3.5 w-3.5" /> Done</button>
                    <button className={btnGhost + " !h-8"} onClick={() => run(() => studentApi.updateFollowup(f.id, { status: "cancelled" }), "Follow-up cancelled", reload)}>Cancel</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <ScheduleModal open={schedOpen} s={s} onClose={() => setSchedOpen(false)} onSaved={() => { setSchedOpen(false); reload(); }} />
      <CompleteSessionModal row={closing} onClose={() => setClosing(null)} onSaved={() => { setClosing(null); reload(); }} />
      <FollowupModal open={fuOpen} studentId={s.id} onClose={() => setFuOpen(false)} onSaved={() => { setFuOpen(false); reload(); }} />
      <PromptModal open={!!doneFu} title="Complete follow-up" label="Result" onClose={() => setDoneFu(null)}
        onSubmit={async (result) => { await studentApi.updateFollowup(doneFu!.id, { status: "done", result }); toast.success("Follow-up completed"); setDoneFu(null); reload(); }} />
    </div>
  );
}

const EMPTY_NEEDS: Needs = { preferred_courses: [], min_budget: null, max_budget: null, budget_type: null, preferred_city: null, preferred_state: null, study_mode: null, hostel_required: false, loan_required: false, career_goals: null, additional_requirements: null };

function NeedsCard({ s, reload }: { s: Detail; reload: () => void }) {
  const [n, setN] = useState<Needs>(s.counselling_needs ?? EMPTY_NEEDS);
  const [courses, setCourses] = useState((s.counselling_needs?.preferred_courses ?? []).join(", "));
  const { busy, run } = useAction();
  const up = (p: Partial<Needs>) => setN((x) => ({ ...x, ...p }));
  const save = () => {
    if (n.min_budget != null && n.max_budget != null && n.min_budget > n.max_budget) return toast.error("Min budget cannot be greater than max budget");
    run(() => studentApi.saveNeeds(s.id, { ...n, preferred_courses: courses.split(",").map((c) => c.trim()).filter(Boolean) }), "Counselling needs saved", reload);
  };
  return (
    <Section title="Student needs" actions={<button className={btnPrimary + " !h-8"} onClick={save} disabled={busy}>{busy ? "Saving…" : "Save needs"}</button>}>
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label="Preferred courses (comma separated)" className="sm:col-span-3"><input className={inputCls} value={courses} onChange={(e) => setCourses(e.target.value)} /></Field>
        <Field label="Min budget"><input type="number" min={0} className={inputCls} value={n.min_budget ?? ""} onChange={(e) => up({ min_budget: num(e.target.value) })} /></Field>
        <Field label="Max budget"><input type="number" min={0} className={inputCls} value={n.max_budget ?? ""} onChange={(e) => up({ max_budget: num(e.target.value) })} /></Field>
        <Field label="Budget type">
          <select className={inputCls} value={n.budget_type ?? ""} onChange={(e) => up({ budget_type: (e.target.value || null) as Needs["budget_type"] })}><option value="">—</option><option value="annual">Annual</option><option value="total">Total</option></select>
        </Field>
        <Field label="Preferred city"><input className={inputCls} value={n.preferred_city ?? ""} onChange={(e) => up({ preferred_city: e.target.value || null })} /></Field>
        <Field label="Preferred state"><input className={inputCls} value={n.preferred_state ?? ""} onChange={(e) => up({ preferred_state: e.target.value || null })} /></Field>
        <Field label="Study mode">
          <select className={inputCls} value={n.study_mode ?? ""} onChange={(e) => up({ study_mode: (e.target.value || null) as Needs["study_mode"] })}><option value="">—</option><option value="regular">Regular</option><option value="distance">Distance</option><option value="online">Online</option></select>
        </Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={n.hostel_required} onChange={(e) => up({ hostel_required: e.target.checked })} /> Hostel required</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={n.loan_required} onChange={(e) => up({ loan_required: e.target.checked })} /> Education loan required</label>
        <span />
        <Field label="Career goals" className="sm:col-span-3"><textarea className={inputCls + " h-16 py-2"} value={n.career_goals ?? ""} onChange={(e) => up({ career_goals: e.target.value || null })} /></Field>
        <Field label="Additional requirements" className="sm:col-span-3"><textarea className={inputCls + " h-16 py-2"} value={n.additional_requirements ?? ""} onChange={(e) => up({ additional_requirements: e.target.value || null })} /></Field>
      </div>
    </Section>
  );
}

function ScheduleModal({ open, s, onClose, onSaved }: { open: boolean; s: Detail; onClose: () => void; onSaved: () => void }) {
  const [at, setAt] = useState(""); const [mode, setMode] = useState<SessionMode>("In person");
  const [counsellor, setCounsellor] = useState(s.counsellor); const [notes, setNotes] = useState("");
  const { busy, run } = useAction();
  const save = () => {
    if (!at) return toast.error("Pick a date and time");
    run(() => studentApi.createSession({ student_profile_id: s.id, student_name: s.name, phone: s.phone, course: s.course || null, counsellor: counsellor || null, scheduled_at: toIso(at), mode, notes: notes || null }), "Session scheduled", () => { setAt(""); setNotes(""); onSaved(); });
  };
  return (
    <Modal open={open} onClose={onClose} title="Schedule counselling"
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "Saving…" : "Schedule"}</button></>}>
      <Field label="Date & time"><input type="datetime-local" className={inputCls} value={at} onChange={(e) => setAt(e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Mode"><select className={inputCls} value={mode} onChange={(e) => setMode(e.target.value as SessionMode)}><option>In person</option><option>Phone</option><option>Video</option></select></Field>
        <Field label="Counsellor"><select className={inputCls} value={counsellor} onChange={(e) => setCounsellor(e.target.value)}><option value="">—</option>{COUNSELLORS.map((c) => <option key={c}>{c}</option>)}</select></Field>
      </div>
      <Field label="Notes"><textarea className={inputCls + " h-20 py-2"} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
    </Modal>
  );
}

function CompleteSessionModal({ row, onClose, onSaved }: { row: SessionRow | null; onClose: () => void; onSaved: () => void }) {
  const [outcome, setOutcome] = useState(OUTCOMES[0]); const [notes, setNotes] = useState(""); const [fu, setFu] = useState("");
  const { busy, run } = useAction();
  if (!row) return null;
  const save = () => run(() => studentApi.updateSession(row.id, { status: "completed", outcome, notes: notes || row.notes || undefined, followup_at: fu ? toIso(fu) : undefined }), "Session completed", onSaved);
  return (
    <Modal open onClose={onClose} title="Complete session"
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "Saving…" : "Mark completed"}</button></>}>
      <Field label="Outcome (required)"><select className={inputCls} value={outcome} onChange={(e) => setOutcome(e.target.value)}>{OUTCOMES.map((o) => <option key={o}>{o}</option>)}</select></Field>
      <Field label="Notes"><textarea className={inputCls + " h-20 py-2"} defaultValue={row.notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <Field label="Schedule next follow-up (optional)"><input type="datetime-local" className={inputCls} value={fu} onChange={(e) => setFu(e.target.value)} /></Field>
    </Modal>
  );
}

function FollowupModal({ open, studentId, onClose, onSaved }: { open: boolean; studentId: number; onClose: () => void; onSaved: () => void }) {
  const [due, setDue] = useState(""); const [type, setType] = useState("call"); const [notes, setNotes] = useState("");
  const { busy, run } = useAction();
  const save = () => {
    if (!due) return toast.error("Pick a due date");
    run(() => studentApi.addFollowup(studentId, { due_at: toIso(due), followup_type: type, notes: notes || null }), "Follow-up added", () => { setDue(""); setNotes(""); onSaved(); });
  };
  return (
    <Modal open={open} onClose={onClose} title="Add follow-up"
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "Saving…" : "Add"}</button></>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Due"><input type="datetime-local" className={inputCls} value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        <Field label="Type"><select className={inputCls} value={type} onChange={(e) => setType(e.target.value)}><option value="call">Call</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="meeting">Meeting</option></select></Field>
      </div>
      <Field label="Notes"><textarea className={inputCls + " h-20 py-2"} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
    </Modal>
  );
}

// ───────────────────────── Applications ─────────────────────────
function ApplicationsTab({ s, reload }: { s: Detail; reload: () => void }) {
  const [newOpen, setNewOpen] = useState(false);
  const [manage, setManage] = useState<AppRow | null>(null);
  const canApply = s.stage !== "dropped" && s.stage !== "enrolled";
  return (
    <>
      <Section title="Applications" actions={canApply && <button className={btnPrimary + " !h-8"} onClick={() => setNewOpen(true)}><Plus className="h-3.5 w-3.5" /> New application</button>}>
        {s.applications.length === 0 ? <Empty text="No applications yet" /> : (
          <div className="overflow-x-auto -m-4">
            <table className="w-full">
              <thead className="bg-muted/40"><tr><th className={th}>Application</th><th className={th}>Course</th><th className={th}>Status</th><th className={th}>Documents</th><th className={th}>Applied</th><th className={th}></th></tr></thead>
              <tbody>
                {s.applications.map((a) => (
                  <tr key={a.id} className="border-t">
                    <td className={td}><p className="font-medium">{a.application_number}</p><p className="text-xs text-muted-foreground">{a.scholarship || "No scholarship"}</p></td>
                    <td className={td}>{a.course}<p className="text-xs text-muted-foreground">{a.branch}</p></td>
                    <td className={td}><AppStatusBadge status={a.status} />{a.rejection_reason && <p className="text-xs text-red-600 mt-1">{a.rejection_reason}</p>}</td>
                    <td className={td}><div className="w-28"><p className="text-xs text-muted-foreground mb-1">{a.docs_uploaded}/{a.docs_total} uploaded</p><Bar value={a.docs_total ? (a.docs_uploaded / a.docs_total) * 100 : 0} /></div></td>
                    <td className={td + " text-muted-foreground"}>{fmtDate(a.applied_on)}</td>
                    <td className={td + " text-right"}><button className={btnGhost + " !h-8"} onClick={() => setManage(a)}>Manage</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      <NewApplicationModal open={newOpen} s={s} onClose={() => setNewOpen(false)} onSaved={() => { setNewOpen(false); reload(); }} />
      {manage && <ApplicationDialog applicationId={manage.id} studentName={s.name} onClose={() => setManage(null)} onChanged={reload} />}
    </>
  );
}

function NewApplicationModal({ open, s, onClose, onSaved }: { open: boolean; s: Detail; onClose: () => void; onSaved: () => void }) {
  const [course, setCourse] = useState(s.course); const [branch, setBranch] = useState(s.branch);
  const [scholarship, setScholarship] = useState(""); const [score, setScore] = useState("");
  const { busy, run } = useAction();
  const save = () => {
    if (!course.trim()) return toast.error("Course is required");
    run(() => studentApi.createApplication({ student_id: s.id, course, branch: branch || null, scholarship: scholarship || null, score_pct: num(score) }), "Application created", onSaved);
  };
  return (
    <Modal open={open} onClose={onClose} title="New application"
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "Creating…" : "Create"}</button></>}>
      <p className="text-xs text-muted-foreground">Default checklist: Passport Photo, ID Proof (Aadhaar), 10th & 12th Marksheet.</p>
      <Field label="Course"><select className={inputCls} value={course} onChange={(e) => setCourse(e.target.value)}><option value="">Select…</option>{course && !COURSES.some((c) => c.name === course) && <option>{course}</option>}{COURSES.map((c) => <option key={c.name}>{c.name}</option>)}</select></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Branch"><select className={inputCls} value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">—</option>{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select></Field>
        <Field label="Entrance score %"><input type="number" min={0} max={100} className={inputCls} value={score} onChange={(e) => setScore(e.target.value)} /></Field>
      </div>
      <Field label="Scholarship"><input className={inputCls} placeholder="Merit / Need-based" value={scholarship} onChange={(e) => setScholarship(e.target.value)} /></Field>
    </Modal>
  );
}

// ───────────────────────── Enrollment & fees ─────────────────────────
function FeesTab({ s, reload }: { s: Detail; reload: () => void }) {
  const { data, loading, error, reload: reloadPay } = useLoad(() => studentApi.listPayments(s.id), { fee: s.fee, payments: [] as Payment[] });
  const [payOpen, setPayOpen] = useState(false);
  const [enrOpen, setEnrOpen] = useState(false);
  const { busy, run } = useAction();
  const both = () => { reload(); reloadPay(); };
  const e = s.enrollment;
  const fee = data.fee;
  return (
    <div className="space-y-4">
      {e && (
        <Section title={`Enrollment ${e.enrollment_number}`} actions={e.status !== "dropped" && <button className={btnGhost + " !h-8"} onClick={() => setEnrOpen(true)}><Pencil className="h-3.5 w-3.5" /> Edit</button>}>
          <div className="grid sm:grid-cols-4 gap-3">
            <KV k="Status" v={<span className="capitalize">{e.status}</span>} />
            <KV k="Batch" v={e.batch} /><KV k="Branch" v={e.branch} />
            <KV k="Joining date" v={fmtDate(e.joining_date)} />
          </div>
          <div className="mt-4 pt-4 border-t grid sm:grid-cols-2 gap-4">
            <div><p className="text-xs text-muted-foreground mb-1">Attendance {s.attendance ?? "—"}{s.attendance != null && "%"}</p><Bar value={s.attendance ?? 0} tone={attendanceTone(s.attendance)} /></div>
            <KV k="Last score" v={s.last_score} />
          </div>
        </Section>
      )}

      <Section title="Fees"
        actions={<>
          {fee.pending > 0 && <button className={btnGhost + " !h-8"} disabled={busy} onClick={() => run(() => studentApi.sendFeeReminder(s.id), "Fee reminder queued")}><BellRing className="h-3.5 w-3.5" /> Reminder</button>}
          {s.stage !== "dropped" && <button className={btnPrimary + " !h-8"} onClick={() => setPayOpen(true)}><Plus className="h-3.5 w-3.5" /> Record payment</button>}
        </>}>
        <div className="grid sm:grid-cols-4 gap-3 mb-4">
          <KV k="Total" v={fmtMoney(fee.total)} /><KV k="Paid" v={fmtMoney(fee.paid)} /><KV k="Pending" v={fmtMoney(fee.pending)} /><KV k="Status" v={<span className="capitalize">{fee.status}</span>} />
        </div>
        <FeeBar paid={fee.paid} total={fee.total} />
        {fee.total <= 0 && <div className="mt-3"><Notice tone="warn">Set the total fee (Edit student) before recording payments.</Notice></div>}
        {error && <div className="mt-3"><ErrorBox message={error} /></div>}
        <div className="mt-4 overflow-x-auto -mx-4 -mb-4 border-t">
          {loading ? <Loading /> : data.payments.length === 0 ? <Empty text="No payments recorded" /> : (
            <table className="w-full">
              <thead className="bg-muted/40"><tr><th className={th}>Receipt</th><th className={th}>Date</th><th className={th}>Mode</th><th className={th}>Reference</th><th className={th + " text-right"}>Amount</th></tr></thead>
              <tbody>
                {data.payments.map((p) => (
                  <tr key={p.id} className="border-t">
                    <td className={td + " font-medium"}>{p.receipt_number}</td><td className={td}>{fmtDate(p.paid_on)}</td>
                    <td className={td + " uppercase text-xs"}>{p.mode}</td><td className={td + " text-muted-foreground"}>{p.reference ?? p.note ?? "—"}</td>
                    <td className={td + " text-right font-medium"}>{fmtMoney(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Section>

      {!e && <Notice tone="info">Not enrolled yet. Accept an application, then use “Enroll student” from the Applications tab.</Notice>}

      <PaymentDialog open={payOpen} studentId={s.id} pending={fee.pending} onClose={() => setPayOpen(false)} onSaved={() => { setPayOpen(false); both(); }} />
      {e && <EnrollmentModal open={enrOpen} s={s} e={e} onClose={() => setEnrOpen(false)} onSaved={() => { setEnrOpen(false); reload(); }} />}
    </div>
  );
}

function EnrollmentModal({ open, s, e, onClose, onSaved }: { open: boolean; s: Detail; e: Enrollment; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ batch: e.batch ?? "", branch: e.branch ?? "", joining_date: e.joining_date?.slice(0, 10) ?? "", status: e.status === "completed" ? "completed" : "active", attendance: s.attendance != null ? String(s.attendance) : "", last_score: s.last_score != null ? String(s.last_score) : "" });
  const { busy, run } = useAction();
  const set = (k: keyof typeof f) => (ev: any) => setF((p) => ({ ...p, [k]: ev.target.value }));
  const save = () => run(() => studentApi.updateEnrollment(s.id, {
    batch: f.batch || null, branch: f.branch || null, joining_date: f.joining_date || null, status: f.status,
    attendance: num(f.attendance), last_score: num(f.last_score),
  }), "Enrollment updated", onSaved);
  return (
    <Modal open={open} onClose={onClose} title="Edit enrollment"
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</button></>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Batch"><input className={inputCls} value={f.batch} onChange={set("batch")} /></Field>
        <Field label="Branch"><select className={inputCls} value={f.branch} onChange={set("branch")}><option value="">—</option>{f.branch && !BRANCHES.includes(f.branch) && <option>{f.branch}</option>}{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select></Field>
        <Field label="Joining date"><input type="date" className={inputCls} value={f.joining_date} onChange={set("joining_date")} /></Field>
        <Field label="Status"><select className={inputCls} value={f.status} onChange={set("status")}><option value="active">Active</option><option value="completed">Completed</option></select></Field>
        <Field label="Attendance %"><input type="number" min={0} max={100} className={inputCls} value={f.attendance} onChange={set("attendance")} /></Field>
        <Field label="Last score"><input type="number" min={0} max={100} className={inputCls} value={f.last_score} onChange={set("last_score")} /></Field>
      </div>
    </Modal>
  );
}

// ───────────────────────── History ─────────────────────────
function HistoryTab({ s }: { s: Detail }) {
  const label = (x: string | null) => (x ? x.charAt(0).toUpperCase() + x.slice(1) : "—");
  return (
    <Section title="Stage history">
      {s.stage_history.length === 0 ? <Empty text="No history yet" /> : (
        <ol className="relative border-l ml-2 space-y-5">
          {s.stage_history.map((h, i) => (
            <li key={i} className="pl-5 relative">
              <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
              <p className="text-sm font-medium">{h.old_stage ? `${label(h.old_stage)} → ${label(h.new_stage)}` : label(h.new_stage)}</p>
              <p className="text-xs text-muted-foreground">{fmtDate(h.created_at)} {fmtTime(h.created_at)}{h.remarks ? ` · ${h.remarks}` : ""}</p>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}
