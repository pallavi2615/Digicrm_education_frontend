// Applications — GET /applications (server-side status/search), POST /applications, PATCH /applications/{id}/status,
// documents + enrolment through the shared ApplicationDialog. NOTE: "accepted" does NOT enrol the student by itself —
// the backend needs POST /applications/{id}/enroll, so accepted rows get an "Enroll" action.
//
// Easy flow for the agent:  1 New application (pick student + documents)  →  2 Upload documents  →  3 Verify documents
//                           →  4 Send offer  →  5 Mark accepted  →  6 Enroll.
// The strip below the title shows where every application is; each row says what to do next and has ONE main button.
import { useState } from "react";
import { defineRoute, Link } from "@/lib/router-compat";
import { ArrowRight, Ban, Plus, Search, RotateCcw, GraduationCap, FolderOpen, Upload, ChevronRight, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Card, Tabs, Modal, Field, Loading, Empty, ErrorBox, PromptModal, inputCls, btnPrimary, btnGhost, th, td } from "@/components/fintech/ui";
import { StudentPage, Avatar, AppStatusBadge, Bar, StudentStageBadge, useLoad, useDebounced } from "@/components/student/ui";
import { ApplicationDialog, EnrollDialog, moveLabel, nextStepHint } from "@/components/student/application-dialogs";
import { studentApi, fmtDate, fmtMoney, pct, COURSES, BRANCHES, COUNSELLORS, APP_STATUS_LABEL, type Application, type AppStatus, type Student } from "@/lib/student-api";

export const Route = defineRoute("/_authenticated/students/applications")({
  head: () => ({ meta: [{ title: "Applications — DigiCRM" }] }),
  component: ApplicationsPage,
});

const STATUSES: AppStatus[] = ["submitted", "docs_pending", "under_review", "offer_sent", "accepted", "rejected"];
type Tab = "all" | AppStatus;
const PAGE = 50;

// The pipeline strip: what the agent does at each stage
const FLOW: { key: AppStatus; title: string; todo: string }[] = [
  { key: "submitted", title: "Submitted", todo: "Collect documents" },
  { key: "docs_pending", title: "Docs pending", todo: "Upload what is missing" },
  { key: "under_review", title: "Under review", todo: "Verify each document" },
  { key: "offer_sent", title: "Offer sent", todo: "Wait for the reply" },
  { key: "accepted", title: "Accepted", todo: "Enroll the student" },
];

/** The ONE main button of a row. kind: "docs" opens the documents dialog, "move" changes status, "enroll" opens enrolment. */
type Primary = { label: string; kind: "docs" | "move" | "enroll"; to?: AppStatus; icon: "upload" | "folder" | "arrow" | "cap" | "undo" };
function primaryAction(a: Application): Primary | null {
  const allDocs = a.docs_total > 0 && a.docs_uploaded >= a.docs_total;
  switch (a.status) {
    case "submitted":
    case "docs_pending":
      return allDocs ? { label: moveLabel(a.status, "under_review"), kind: "move", to: "under_review", icon: "arrow" } : { label: "Upload documents", kind: "docs", icon: "upload" };
    case "under_review": return { label: "Verify documents", kind: "docs", icon: "folder" };
    case "offer_sent": return { label: moveLabel(a.status, "accepted"), kind: "move", to: "accepted", icon: "arrow" };
    case "accepted": return { label: "Enroll student", kind: "enroll", icon: "cap" };
    case "rejected": return { label: "Reopen", kind: "move", to: "submitted", icon: "undo" };
  }
}
const ICON = { upload: Upload, folder: FolderOpen, arrow: ArrowRight, cap: GraduationCap, undo: RotateCcw };

function ApplicationsPage() {
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const search = useDebounced(q);
  const { data: ov, reload: reloadOv } = useLoad(() => studentApi.overview(), null as Awaited<ReturnType<typeof studentApi.overview>> | null);
  const { data, loading, error, reload } = useLoad(
    () => studentApi.listApplications({ status: tab === "all" ? "" : tab, search, limit: PAGE, offset: page * PAGE }),
    { applications: [] as Application[], total: 0 }, [tab, search, page],
  );
  const [newOpen, setNewOpen] = useState(false);
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [manage, setManage] = useState<{ id: number; name?: string } | null>(null);
  const [enroll, setEnroll] = useState<Application | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const by = ov?.applications_by_status ?? {};
  const count = (s: AppStatus) => by[s] ?? 0;
  const totalApps = STATUSES.reduce((a, s) => a + count(s), 0);
  const refresh = () => { reload(); reloadOv(); };
  const pick = (t: Tab) => { setTab(t); setPage(0); };
  const tabs = [{ key: "all" as Tab, label: `All (${totalApps})` }, ...STATUSES.map((s) => ({ key: s as Tab, label: `${APP_STATUS_LABEL[s]} (${count(s)})` }))];

  async function go(a: Application, to: AppStatus) {
    setBusy(a.id);
    try { await studentApi.setApplicationStatus(a.id, to); toast.success(`${a.student_name ?? "Application"} → ${APP_STATUS_LABEL[to]}`); refresh(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  }
  function run(a: Application, p: Primary) {
    if (p.kind === "docs") setManage({ id: a.id, name: a.student_name });
    else if (p.kind === "enroll") setEnroll(a);
    else if (p.to) go(a, p.to);
  }

  return (
    <StudentPage>
      <PageHeader title="Applications" subtitle="Admission applications from first form to enrolment"
        actions={<button className={btnPrimary} onClick={() => setNewOpen(true)}><Plus className="h-4 w-4" /> New application</button>} />

      {/* Pipeline: click a step to see only those applications */}
      <Card className="p-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {FLOW.map((st, i) => {
            const active = tab === st.key;
            return (
              <button key={st.key} type="button" onClick={() => pick(active ? "all" : st.key)}
                className={"relative text-left rounded-xl border p-3 transition-colors " + (active ? "border-primary bg-primary/5" : "hover:bg-muted/40")}>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-muted-foreground">Step {i + 1}</span>
                  {i < FLOW.length - 1 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground hidden lg:block" />}
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl font-semibold leading-none">{count(st.key)}</span>
                  <span className="text-sm font-medium">{st.title}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">{st.todo}</p>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground px-1 pt-2">
          {count("rejected")} rejected{count("rejected") > 0 && <> · <button className="text-primary hover:underline" onClick={() => pick("rejected")}>show rejected</button></>}
          {" · "}A student is enrolled only after you click <b>Enroll student</b> on an accepted application.
        </p>
      </Card>

      <Card>
        <div className="px-4 pt-2 overflow-x-auto"><Tabs tabs={tabs} value={tab} onChange={pick} /></div>
        <div className="p-4 border-b">
          <div className="relative max-w-sm">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input className={inputCls + " !pl-9"} placeholder="Search student or application no." value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
          </div>
        </div>
        {error && <div className="p-4"><ErrorBox message={error} /></div>}

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/40">
              <tr>
                <th className={th}>Student</th><th className={th}>Course</th><th className={th}>Documents</th>
                <th className={th}>Score / Scholarship</th><th className={th}>Status &amp; next step</th><th className={th}>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.applications.map((a) => {
                const p = primaryAction(a);
                const Icon = p ? ICON[p.icon] : null;
                const docPct = pct(a.docs_uploaded, a.docs_total);
                return (
                  <tr key={a.id} className="border-t hover:bg-muted/40 align-top">
                    <td className={td}>
                      <div className="flex items-center gap-3">
                        <Avatar name={a.student_name ?? "?"} />
                        <div>
                          <Link to="/students/$studentId" params={{ studentId: a.student_id }} className="font-medium leading-tight hover:underline">{a.student_name}</Link>
                          <p className="text-xs text-muted-foreground"><span className="font-mono">{a.application_number}</span> · {fmtDate(a.applied_on)}</p>
                        </div>
                      </div>
                    </td>
                    <td className={td}>{a.course}<p className="text-xs text-muted-foreground">{[a.branch, a.counsellor].filter(Boolean).join(" · ") || "—"}</p></td>
                    <td className={td}>
                      <button type="button" className="w-28 text-left" onClick={() => setManage({ id: a.id, name: a.student_name })} title="Open documents">
                        <p className="text-[11px] text-muted-foreground mb-1">{a.docs_uploaded}/{a.docs_total} uploaded</p>
                        <Bar value={docPct} tone={docPct === 100 ? "bg-emerald-500" : "bg-amber-500"} />
                      </button>
                    </td>
                    <td className={td}>
                      <p>{a.score_pct !== null ? `${a.score_pct}%` : "—"}</p>
                      <p className="text-xs text-muted-foreground">{a.scholarship && a.scholarship !== "None" ? a.scholarship : "No scholarship"}</p>
                    </td>
                    <td className={td}>
                      <AppStatusBadge status={a.status} />
                      <p className="text-xs text-muted-foreground mt-1 whitespace-normal max-w-[200px]">{nextStepHint(a)}</p>
                      {a.rejection_reason && <p className="text-[11px] text-red-600 mt-0.5 whitespace-normal max-w-[200px]">Reason: {a.rejection_reason}</p>}
                    </td>
                    <td className={td}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {p && Icon && (
                          <button className={btnPrimary + " !h-8 !px-3 text-xs"} disabled={busy === a.id} onClick={() => run(a, p)}>
                            <Icon className="h-3.5 w-3.5" /> {p.label}
                          </button>
                        )}
                        <button className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => setManage({ id: a.id, name: a.student_name })} title="Documents, status and details"><FolderOpen className="h-3.5 w-3.5" /> Details</button>
                        {a.status !== "accepted" && a.status !== "rejected" && (
                          <button className={btnGhost + " !h-8 !px-2.5 text-xs text-red-600"} onClick={() => setRejectId(a.id)} title="Reject this application"><Ban className="h-3.5 w-3.5" /> Reject</button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {loading && <Loading />}
          {!loading && data.applications.length === 0 && <Empty text={tab === "all" ? "No applications yet. Click “New application” to start one" : "No applications in this stage"} />}
        </div>
        {data.total > PAGE && (
          <div className="p-3 border-t flex items-center justify-end gap-2 text-sm">
            <span className="text-muted-foreground mr-2">Page {page + 1} of {Math.ceil(data.total / PAGE)}</span>
            <button className={btnGhost + " !h-8"} disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Prev</button>
            <button className={btnGhost + " !h-8"} disabled={(page + 1) * PAGE >= data.total} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        )}
      </Card>

      <PromptModal
        open={rejectId !== null} title="Reject application" label="Reason for rejection" minLength={3} submitLabel="Reject"
        onClose={() => setRejectId(null)}
        onSubmit={async (reason) => { await studentApi.setApplicationStatus(rejectId!, "rejected", reason); toast.success("Application rejected"); setRejectId(null); refresh(); }}
      />
      {manage && <ApplicationDialog applicationId={manage.id} studentName={manage.name} onClose={() => setManage(null)} onChanged={refresh} />}
      {enroll && <EnrollDialog application={enroll} onClose={() => setEnroll(null)} onDone={() => { setEnroll(null); refresh(); }} />}
      <NewApplicationModal open={newOpen} onClose={() => setNewOpen(false)}
        onCreated={(id, name) => { setNewOpen(false); refresh(); setManage({ id, name }); /* straight to the documents step */ }} />
    </StudentPage>
  );
}

// ───────── New application: pick a student from the list, fill the details, choose the documents to collect ─────────
const SCHOLARSHIPS = ["None", "Merit", "Need-based"];
const DEFAULT_DOCS = ["Passport Photo", "ID Proof (Aadhaar)", "10th Marksheet", "12th Marksheet"];
const BLANK = { course: "", branch: "", counsellor: "", scholarship: "None", score_pct: "" };

function NewApplicationModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (applicationId: number, studentName: string) => void }) {
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [student, setStudent] = useState<Student | null>(null);
  const [f, setF] = useState(BLANK);
  const [docs, setDocs] = useState<string[]>(DEFAULT_DOCS);
  const [extra, setExtra] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof BLANK) => (e: React.ChangeEvent<any>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const { data: found, loading } = useLoad(
    () => (open && !student ? studentApi.listStudents({ search: search.trim() || undefined, limit: 30 }) : Promise.resolve({ students: [] as Student[], total: 0 })),
    { students: [] as Student[], total: 0 }, [open, search, student?.id],
  );
  const eligible = found.students.filter((s) => s.stage !== "dropped" && s.stage !== "enrolled");
  const course = COURSES.find((c) => c.name === f.course);

  const reset = () => { setStudent(null); setQ(""); setF(BLANK); setDocs(DEFAULT_DOCS); setExtra(""); setErr(""); };
  const close = () => { reset(); onClose(); };
  const pickStudent = (s: Student) => { setStudent(s); setErr(""); setF((p) => ({ ...p, course: s.course || "", branch: s.branch || "", counsellor: s.counsellor || "" })); };
  const toggleDoc = (d: string) => setDocs((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d]));
  const addExtra = () => {
    const v = extra.trim();
    if (!v) return;
    if (!docs.some((d) => d.toLowerCase() === v.toLowerCase())) setDocs((p) => [...p, v]);
    setExtra("");
  };

  async function submit() {
    if (!student) return setErr("Select the student this application is for");
    if (!f.course.trim()) return setErr("Select a course");
    const score = f.score_pct === "" ? null : Number(f.score_pct);
    if (score !== null && (Number.isNaN(score) || score < 0 || score > 100)) return setErr("Entrance score must be between 0 and 100");
    if (docs.length === 0) return setErr("Select at least one document to collect");
    setBusy(true); setErr("");
    try {
      const r = await studentApi.createApplication({
        student_id: student.id, course: f.course, branch: f.branch || null, counsellor: f.counsellor || null,
        scholarship: f.scholarship && f.scholarship !== "None" ? f.scholarship : null, score_pct: score,
        required_documents: docs,
      });
      toast.success(`Application ${r.application_number} created. Now upload the documents`);
      const name = student.name;
      reset();
      onCreated(r.id, name);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={close} title="New application" width="max-w-xl"
      footer={<><button className={btnGhost} onClick={close}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={submit}>{busy ? "Creating…" : "Create & add documents"}</button></>}>
      {err && <ErrorBox message={err} />}

      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">1. Student *</span>
        {student ? (
          <div className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3">
            <Avatar name={student.name} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-tight">{student.name}</p>
              <p className="text-xs text-muted-foreground truncate">{student.student_number} · {student.phone}</p>
            </div>
            <button type="button" className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => setStudent(null)}><X className="h-3.5 w-3.5" /> Change</button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input className={inputCls + " !pl-9"} autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, phone or email" />
            </div>
            <div className="max-h-52 overflow-y-auto rounded-lg border divide-y">
              {loading && eligible.length === 0 && <p className="p-3 text-xs text-muted-foreground">Loading students…</p>}
              {!loading && eligible.length === 0 && (
                <p className="p-3 text-xs text-muted-foreground">{q.trim() ? "No eligible student found." : "No eligible students."} Dropped and already enrolled students cannot apply. New student? Add them from “All Students” first.</p>
              )}
              {eligible.map((s) => (
                <button key={s.id} type="button" onClick={() => pickStudent(s)} className="w-full text-left px-3 py-2 hover:bg-muted/50 flex items-center gap-3">
                  <Avatar name={s.name} size="h-7 w-7" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm leading-tight truncate">{s.name}</span>
                    <span className="block text-xs text-muted-foreground truncate">{s.phone}{s.email ? ` · ${s.email}` : ""}</span>
                  </span>
                  <StudentStageBadge stage={s.stage} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">2. Application details</span>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Course *" className="sm:col-span-2">
            <select className={inputCls} value={f.course} onChange={set("course")}>
              <option value="">Select a course</option>
              {f.course && !COURSES.some((c) => c.name === f.course) && <option>{f.course}</option>}
              {COURSES.map((c) => <option key={c.name}>{c.name}</option>)}
            </select>
            {course && <p className="text-xs text-muted-foreground mt-1">Course fee {fmtMoney(course.fee)} · {course.months} months</p>}
          </Field>
          <Field label="Branch"><select className={inputCls} value={f.branch} onChange={set("branch")}><option value="">—</option>{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select></Field>
          <Field label="Counsellor"><select className={inputCls} value={f.counsellor} onChange={set("counsellor")}><option value="">—</option>{COUNSELLORS.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Entrance score (%)"><input type="number" min={0} max={100} step="0.1" className={inputCls} value={f.score_pct} onChange={set("score_pct")} placeholder="Optional" /></Field>
          <Field label="Scholarship"><select className={inputCls} value={f.scholarship} onChange={set("scholarship")}>{SCHOLARSHIPS.map((s) => <option key={s}>{s}</option>)}</select></Field>
        </div>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">3. Documents to collect from the student</span>
        <div className="grid sm:grid-cols-2 gap-1.5">
          {[...DEFAULT_DOCS, ...docs.filter((d) => !DEFAULT_DOCS.includes(d))].map((d) => (
            <label key={d} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm cursor-pointer hover:bg-muted/40">
              <input type="checkbox" className="accent-[var(--primary)]" checked={docs.includes(d)} onChange={() => toggleDoc(d)} /> {d}
            </label>
          ))}
        </div>
        <div className="flex gap-2">
          <input className={inputCls} value={extra} onChange={(e) => setExtra(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addExtra(); } }} placeholder="Another document, e.g. Transfer Certificate" />
          <button type="button" className={btnGhost} onClick={addExtra}><Plus className="h-4 w-4" /> Add</button>
        </div>
        <p className="text-xs text-muted-foreground">After you click “Create & add documents”, the documents window opens so you can upload the files right away. The student moves to the “Applied” stage.</p>
      </div>
    </Modal>
  );
}
