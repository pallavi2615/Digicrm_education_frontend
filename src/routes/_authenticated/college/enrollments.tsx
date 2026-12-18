// College enrollment & batch management (/college/enrollments)
// Backend: /college/enrollments*, /college/batches*  (see lib/college-student-services.api.ts)
import { useEffect, useState, type ReactNode } from "react";
import { defineRoute } from "@/lib/router-compat";
import { ClipboardList, Plus, Eye, Pencil, UserPlus, Users, Power, PowerOff, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Modal, Tabs, Loading, ErrorBox, Empty, StatCard, inputCls, btnPrimary, btnGhost, th } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { ScopeGate, ScopeSelects, useCollegeScope } from "@/components/college/college-scope";
import { ACTIVE_PILL, AssignToBatchModal, BatchModal, BatchStudentsModal, StatusPill } from "@/components/college/student-services-dialogs";
import { emptyNames, fmtDate, label, nameOf, type Names } from "@/components/college/application-utils";
import { collegeLookups2, collegeNames, type Option } from "@/lib/college-lookups";
import { STUDENT_STATUSES, studentIdentities, studentName, type CollegeStudent, type StudentIdentity } from "@/lib/college-student.api";
import { batchApi, enrollmentApi, type Batch, type EnrollmentList } from "@/lib/college-student-services.api";

export const Route = defineRoute("/_authenticated/college/enrollments")({
  head: () => ({ meta: [{ title: "Enrollment & Batches — DigiCRM" }] }),
  component: EnrollmentPage,
});

const PAGE_SIZE = 20;
type Tab = "enrollments" | "batches";

function EnrollmentPage() {
  const scope = useCollegeScope();
  const { collegeId } = scope;
  const [tab, setTab] = useState<Tab>("enrollments");

  const sessions = useLoad(() => (collegeId ? collegeLookups2.sessions(Number(collegeId)) : Promise.resolve([] as Option[])), [] as Option[], [collegeId]);
  const programs = useLoad(() => (collegeId ? collegeLookups2.programs(Number(collegeId)) : Promise.resolve([] as Option[])), [] as Option[], [collegeId]);
  const names = useLoad(
    async () => !collegeId ? emptyNames() : ({ ...emptyNames(), programs: await collegeNames.programs(Number(collegeId)), sessions: await collegeNames.sessions(Number(collegeId)) }),
    emptyNames() as Names, [collegeId],
  );

  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><ClipboardList className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>Enrollment &amp; Batches</h1>
          <p className="text-sm text-muted-foreground">Enrolled students by session, program and batch — create batches and assign students to them</p>
        </div>
        <div className="flex flex-wrap items-center gap-2"><ScopeSelects scope={scope} /></div>
      </div>

      <ScopeGate scope={scope}>
        <Tabs<Tab> tabs={[{ key: "enrollments", label: "Enrollments" }, { key: "batches", label: "Batches" }]} value={tab} onChange={setTab} />
        {tab === "enrollments"
          ? <EnrollmentsTab collegeId={Number(collegeId)} sessions={sessions.data} programs={programs.data} names={names.data} />
          : <BatchesTab collegeId={Number(collegeId)} sessions={sessions.data} programs={programs.data} names={names.data} />}
      </ScopeGate>
    </div>
  );
}

// ───────── Enrollments ─────────
function EnrollmentsTab({ collegeId, sessions, programs, names }: { collegeId: number; sessions: Option[]; programs: Option[]; names: Names }) {
  const [fSession, setFSession] = useState("");
  const [fProgram, setFProgram] = useState("");
  const [fBatch, setFBatch] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => { setFSession(""); setFProgram(""); setFBatch(""); setFStatus(""); }, [collegeId]);
  useEffect(() => { setPage(0); }, [collegeId, fSession, fProgram, fBatch, fStatus]);

  const batches = useLoad(() => batchApi.list({ college_id: collegeId }).catch(() => [] as Batch[]), [] as Batch[], [collegeId]);
  const batchNames = Array.from(new Set(batches.data.map((b) => b.batch_name)));

  const list = useLoad(
    () => enrollmentApi.list({
      college_id: collegeId, academic_session_id: fSession ? Number(fSession) : "", program_id: fProgram ? Number(fProgram) : "",
      batch_name: fBatch, student_status: fStatus, skip: page * PAGE_SIZE, limit: PAGE_SIZE,
    }),
    { total: 0, items: [] } as EnrollmentList, [collegeId, fSession, fProgram, fBatch, fStatus, page],
  );
  const who = useLoad(() => studentIdentities(list.data.items.map((s) => s.id)), new Map() as Map<number, StudentIdentity>, [list.data]);
  const [detail, setDetail] = useState<CollegeStudent | null>(null);
  const { total, items } = list.data;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select className={inputCls + " !w-auto"} value={fSession} onChange={(e) => setFSession(e.target.value)}><option value="">All sessions</option>{sessions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        <select className={inputCls + " !w-auto"} value={fProgram} onChange={(e) => setFProgram(e.target.value)}><option value="">All programs</option>{programs.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        <select className={inputCls + " !w-auto"} value={fBatch} onChange={(e) => setFBatch(e.target.value)}><option value="">All batches</option>{batchNames.map((b) => <option key={b}>{b}</option>)}</select>
        <select className={inputCls + " !w-auto"} value={fStatus} onChange={(e) => setFStatus(e.target.value)}><option value="">All statuses</option>{STUDENT_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
        <span className="ml-auto self-center text-sm text-muted-foreground">{total} {total === 1 ? "enrollment" : "enrollments"}</span>
      </div>

      {list.loading && !items.length ? <Loading /> : list.error ? <ErrorBox message={list.error} /> : !items.length ? <Empty text="No enrollments found" /> : (
        <>
          <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
            <table className="w-full">
              <thead className="border-b bg-muted/40"><tr>{["Sr. No.", "Enrollment no.", "Student", "Program", "Session", "Batch / Section", "Roll no.", "Status", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr></thead>
              <tbody className="divide-y">
                {items.map((r, i) => {
                  const w = who.data.get(r.id);
                  return (
                    <tr key={r.id} className="hover:bg-muted/30">
                      <td className="px-3 py-3 text-sm">{page * PAGE_SIZE + i + 1}</td>
                      <td className="px-3 py-3 text-sm font-medium whitespace-nowrap">{r.enrollment_number}</td>
                      <td className="px-3 py-3 text-sm"><p className="font-medium">{studentName(r, who.data)}</p>{(w?.email || w?.phone) && <p className="text-xs text-muted-foreground">{[w.email, w.phone].filter(Boolean).join(" · ")}</p>}</td>
                      <td className="px-3 py-3 text-sm text-muted-foreground">{nameOf(names.programs, r.program_id) || "—"}</td>
                      <td className="px-3 py-3 text-sm text-muted-foreground">{nameOf(names.sessions, r.academic_session_id) || "—"}</td>
                      <td className="px-3 py-3 text-sm text-muted-foreground">{[r.batch_name, r.section].filter(Boolean).join(" / ") || "—"}</td>
                      <td className="px-3 py-3 text-sm text-muted-foreground">{r.roll_number || "—"}</td>
                      <td className="px-3 py-3"><StatusPill status={r.student_status} /></td>
                      <td className="px-3 py-3"><div className="flex justify-end"><button title="View enrollment" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setDetail(r)}><Eye className="h-4 w-4" /></button></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Showing {page * PAGE_SIZE + 1}–{page * PAGE_SIZE + items.length} of {total}</span>
            <div className="flex items-center gap-2">
              <button className={btnGhost} disabled={page === 0} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" />Previous</button>
              <span>Page {page + 1} / {pages}</span>
              <button className={btnGhost} disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>Next<ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
        </>
      )}
      {detail && <EnrollmentDetailModal id={detail.id} name={studentName(detail, who.data)} names={names} onClose={() => setDetail(null)} />}
    </div>
  );
}

const Row = ({ k, v }: { k: string; v: ReactNode }) => <div><p className="text-xs text-muted-foreground">{k}</p><div className="text-sm mt-0.5 break-words">{v || "—"}</div></div>;

/** GET /college/enrollments/{id} */
function EnrollmentDetailModal({ id, name, names, onClose }: { id: number; name: string; names: Names; onClose: () => void }) {
  const res = useLoad(() => enrollmentApi.get(id), null as CollegeStudent | null, [id]);
  const s = res.data;
  return (
    <Modal open onClose={onClose} title={`Enrollment — ${name}`} width="max-w-xl" footer={<button className={btnGhost} onClick={onClose}>Close</button>}>
      {res.loading ? <Loading /> : res.error ? <ErrorBox message={res.error} /> : s && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Row k="Enrollment no." v={s.enrollment_number} />
          <Row k="Status" v={<StatusPill status={s.student_status} />} />
          <Row k="Program" v={nameOf(names.programs, s.program_id)} />
          <Row k="Academic session" v={nameOf(names.sessions, s.academic_session_id)} />
          <Row k="Batch" v={s.batch_name} />
          <Row k="Section" v={s.section} />
          <Row k="Roll number" v={s.roll_number} />
          <Row k="Portal access" v={s.portal_access_enabled ? "Enabled" : "Disabled"} />
          <Row k="Enrolled on" v={fmtDate(s.created_at)} />
          <Row k="Last updated" v={fmtDate(s.updated_at)} />
          {s.internal_notes && <div className="sm:col-span-2"><Row k="Internal notes" v={s.internal_notes} /></div>}
        </div>
      )}
    </Modal>
  );
}

// ───────── Batches ─────────
function BatchesTab({ collegeId, sessions, programs, names }: { collegeId: number; sessions: Option[]; programs: Option[]; names: Names }) {
  const [fSession, setFSession] = useState("");
  const [fProgram, setFProgram] = useState("");
  const [fActive, setFActive] = useState<"" | "true" | "false">("");
  useEffect(() => { setFSession(""); setFProgram(""); setFActive(""); }, [collegeId]);

  const list = useLoad(
    () => batchApi.list({ college_id: collegeId, academic_session_id: fSession ? Number(fSession) : "", program_id: fProgram ? Number(fProgram) : "", is_active: fActive === "" ? "" : fActive === "true" }),
    [] as Batch[], [collegeId, fSession, fProgram, fActive],
  );
  const stats = { total: list.data.length, active: list.data.filter((b) => b.is_active).length, seats: list.data.filter((b) => b.is_active).reduce((n, b) => n + b.capacity, 0) };

  const [editing, setEditing] = useState<Batch | "new" | null>(null);
  const [assigning, setAssigning] = useState<Batch | null>(null);
  const [viewing, setViewing] = useState<Batch | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function toggle(b: Batch) {
    setBusyId(b.id);
    try { await batchApi.update(b.id, { is_active: !b.is_active }); toast.success(b.is_active ? "Batch deactivated" : "Batch activated"); list.reload(); }
    catch (e: any) { toast.error(e.message); } finally { setBusyId(null); }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-3">
        <StatCard icon={<Users className="h-5 w-5" />} label="Batches" value={stats.total} tone="blue" />
        <StatCard icon={<Users className="h-5 w-5" />} label="Active batches" value={stats.active} tone="green" />
        <StatCard icon={<Users className="h-5 w-5" />} label="Capacity (active, 0 = no limit)" value={stats.seats} tone="purple" />
      </div>
      <div className="flex flex-wrap gap-2">
        <select className={inputCls + " !w-auto"} value={fSession} onChange={(e) => setFSession(e.target.value)}><option value="">All sessions</option>{sessions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        <select className={inputCls + " !w-auto"} value={fProgram} onChange={(e) => setFProgram(e.target.value)}><option value="">All programs</option>{programs.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        <select className={inputCls + " !w-auto"} value={fActive} onChange={(e) => setFActive(e.target.value as any)}><option value="">Active &amp; inactive</option><option value="true">Active</option><option value="false">Inactive</option></select>
        <button className={btnPrimary + " ml-auto"} onClick={() => setEditing("new")}><Plus className="h-4 w-4" />Add batch</button>
      </div>

      {list.loading && !list.data.length ? <Loading /> : list.error ? <ErrorBox message={list.error} /> : !list.data.length ? <Empty text="No batches found" /> : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
          <table className="w-full">
            <thead className="border-b bg-muted/40"><tr>{["Code", "Batch", "Program", "Session", "Section", "Dates", "Capacity", "Status", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr></thead>
            <tbody className="divide-y">
              {list.data.map((b) => {
                const busy = busyId === b.id;
                return (
                  <tr key={b.id} className={"hover:bg-muted/30 " + (b.is_active ? "" : "opacity-60")}>
                    <td className="px-3 py-3 text-sm font-medium whitespace-nowrap">{b.batch_code}</td>
                    <td className="px-3 py-3 text-sm"><button className="font-medium hover:underline text-left" onClick={() => setViewing(b)}>{b.batch_name}</button></td>
                    <td className="px-3 py-3 text-sm text-muted-foreground">{nameOf(names.programs, b.program_id) || "All"}</td>
                    <td className="px-3 py-3 text-sm text-muted-foreground">{nameOf(names.sessions, b.academic_session_id) || "All"}</td>
                    <td className="px-3 py-3 text-sm text-muted-foreground">{b.section || "—"}</td>
                    <td className="px-3 py-3 text-sm text-muted-foreground whitespace-nowrap">{b.start_date || b.end_date ? `${fmtDate(b.start_date) || "…"} → ${fmtDate(b.end_date) || "…"}` : "—"}</td>
                    <td className="px-3 py-3 text-sm">{b.capacity || "No limit"}</td>
                    <td className="px-3 py-3">{ACTIVE_PILL(b.is_active)}</td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-1">
                        {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground self-center" />}
                        <button title="View students" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setViewing(b)}><Users className="h-4 w-4" /></button>
                        <button title={b.is_active ? "Assign student" : "Activate to assign students"} disabled={!b.is_active} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-40" onClick={() => setAssigning(b)}><UserPlus className="h-4 w-4" /></button>
                        <button title="Edit" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setEditing(b)}><Pencil className="h-4 w-4" /></button>
                        <button title={b.is_active ? "Deactivate" : "Activate"} disabled={busy} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-50" onClick={() => toggle(b)}>
                          {b.is_active ? <PowerOff className="h-4 w-4 text-red-600" /> : <Power className="h-4 w-4 text-emerald-600" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && <BatchModal collegeId={collegeId} batch={editing === "new" ? null : editing} sessions={sessions} programs={programs} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
      {assigning && <AssignToBatchModal batch={assigning} collegeId={collegeId} onClose={() => setAssigning(null)} onSaved={() => { setAssigning(null); list.reload(); }} />}
      {viewing && <BatchStudentsModal batch={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
