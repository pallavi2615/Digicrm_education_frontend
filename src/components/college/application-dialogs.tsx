// Dialogs for the college application review queue.
import { useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, Pill, ErrorBox, Loading, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import {
  collegeApplicationApi as api, applicationDropdowns, APPLICATION_PRIORITIES, APPLICATION_SOURCES, REVIEW_ACTIONS, isFinalStatus,
  type ApplicationActivity, type ApplicationPriority, type ApplicationSource, type CollegeApplication, type ReviewAction,
} from "@/lib/college-application.api";
import type { StaffUser } from "@/lib/college.api";
import { appText, emptyNames, fmtDate, label, nameOf, userName, type Names } from "@/components/college/application-utils";
import { DocumentPanel } from "@/components/college/document-panel";
import { IdPicker, StudentApplicationPicker } from "@/components/college/id-picker";
import type { Option } from "@/lib/college-lookups";

// re-exported so existing imports keep working
export { fmtDate, label, userName };

// ───────── shared helpers ─────────

const STATUS_TONE: Record<string, string> = {
  submitted: "bg-slate-500/15 text-slate-600",
  assigned: "bg-blue-500/15 text-blue-600",
  under_review: "bg-amber-500/15 text-amber-600",
  information_requested: "bg-orange-500/15 text-orange-600",
  approved: "bg-emerald-500/15 text-emerald-600",
  rejected: "bg-red-500/15 text-red-600",
  withdrawn: "bg-zinc-500/15 text-zinc-600",
};
const PRIORITY_TONE: Record<string, string> = {
  low: "bg-slate-500/15 text-slate-600",
  normal: "bg-blue-500/15 text-blue-600",
  high: "bg-orange-500/15 text-orange-600",
  urgent: "bg-red-500/15 text-red-600",
};
export const StatusPill = ({ status }: { status: string }) => <Pill tone={STATUS_TONE[status] ?? STATUS_TONE.submitted}>{label(status)}</Pill>;
export const PriorityPill = ({ priority }: { priority: string }) => <Pill tone={PRIORITY_TONE[priority] ?? PRIORITY_TONE.normal}>{label(priority)}</Pill>;

const posInt = (v: string) => (v.trim() === "" ? undefined : Number(v));

// ───────── add / edit application ─────────
// Create: POST /college/applications.  Edit: PUT /college/applications/{id} (needs the whole form again).
export function ApplicationFormModal({ collegeId, record, appLabel, onClose, onSaved }: {
  collegeId: number; record?: CollegeApplication | null; appLabel?: string; onClose: () => void; onSaved: () => void;
}) {
  const isEdit = !!record;
  const [f, setF] = useState({
    application_id: record ? String(record.application_id) : "",
    program_id: record?.program_id ? String(record.program_id) : "",
    campus_id: record?.campus_id ? String(record.campus_id) : "",
    academic_session_id: record?.academic_session_id ? String(record.academic_session_id) : "",
    source: (record?.source ?? "direct") as ApplicationSource,
    priority: (record?.priority ?? "normal") as ApplicationPriority,
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  // GET /college/dropdowns/{programs,campuses,academic-sessions}?college_id=
  const toOptions = (rows: { id: number; label: string }[]): Option[] => rows.map((r) => ({ id: r.id, label: r.label }));
  const programs = useLoad(() => applicationDropdowns.programs(collegeId).then(toOptions), [] as Option[], [collegeId]);
  const campuses = useLoad(() => applicationDropdowns.campuses(collegeId).then(toOptions), [] as Option[], [collegeId]);
  const sessions = useLoad(() => applicationDropdowns.sessions(collegeId).then(toOptions), [] as Option[], [collegeId]);

  async function save() {
    setErr("");
    if (!f.application_id) return setErr("Select the student application");
    setBusy(true);
    try {
      const body = {
        college_id: collegeId, application_id: Number(f.application_id),
        program_id: posInt(f.program_id), campus_id: posInt(f.campus_id), academic_session_id: posInt(f.academic_session_id),
        source: f.source, priority: f.priority,
      };
      if (record) await api.update(record.id, body); else await api.create(body);
      toast.success(isEdit ? "Application updated" : "Application added to the review queue");
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title={isEdit ? `Edit application #${record!.id}` : "Add application"} width="max-w-xl"
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{isEdit ? "Save changes" : "Add to queue"}</button></>}>
      {err && <ErrorBox message={err} />}
      {isEdit ? (
        <Field label="Student application"><div className="h-9 flex items-center rounded-lg border bg-muted/40 px-3 text-sm">{appLabel || `Application #${record!.application_id}`}</div></Field>
      ) : (
        <StudentApplicationPicker collegeId={collegeId} value={f.application_id} onChange={set("application_id")} />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <IdPicker label="Program" value={f.program_id} onChange={set("program_id")} options={programs.data} loading={programs.loading} emptyHint="No program is open for applications" />
        <IdPicker label="Campus" value={f.campus_id} onChange={set("campus_id")} options={campuses.data} loading={campuses.loading} emptyHint="No active campus" />
      </div>
      <IdPicker label="Academic session" value={f.academic_session_id} onChange={set("academic_session_id")} options={sessions.data} loading={sessions.loading} emptyHint="No academic session yet" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Source"><select className={inputCls} value={f.source} onChange={(e) => set("source")(e.target.value)}>{APPLICATION_SOURCES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
        <Field label="Priority"><select className={inputCls} value={f.priority} onChange={(e) => set("priority")(e.target.value)}>{APPLICATION_PRIORITIES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
      </div>
      <p className="text-xs text-muted-foreground">
        Program, campus and session are optional but must belong to this college. Only programs that are active and open for applications, and active campuses, are listed.
        {isEdit && " Clearing a field removes it from the application."}
      </p>
    </Modal>
  );
}

// ───────── assign ─────────
export function AssignModal({ record, users, onClose, onSaved }: { record: CollegeApplication; users: StaffUser[]; onClose: () => void; onSaved: () => void }) {
  const [userId, setUserId] = useState(record.assigned_to ? String(record.assigned_to) : "");
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!userId) return toast.error("Select a user");
    setBusy(true);
    try { await api.assign(record.id, Number(userId), remarks.trim() || undefined); toast.success("Application assigned"); onSaved(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={`Assign application #${record.id}`}
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Assign</button></>}>
      <Field label="Assign to *">
        <select className={inputCls} value={userId} onChange={(e) => setUserId(e.target.value)}>
          <option value="">Select a user</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.full_name || u.email}{u.role ? ` — ${u.role}` : ""}</option>)}
        </select>
      </Field>
      <Field label="Remarks"><textarea rows={3} className={inputCls + " !h-auto py-2"} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></Field>
      <p className="text-xs text-muted-foreground">Non-admin users must already be assigned to this college (Colleges → Staff access).</p>
    </Modal>
  );
}

// ───────── review ─────────
export function ReviewModal({ record, onClose, onSaved }: { record: CollegeApplication; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState<ReviewAction>("under_review");
  const [remarks, setRemarks] = useState("");
  const [reason, setReason] = useState("");
  const [info, setInfo] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setErr("");
    if (status === "rejected" && !reason.trim()) return setErr("Rejection reason is required");
    if (status === "information_requested" && !info.trim()) return setErr("Describe the information requested");
    setBusy(true);
    try {
      await api.review(record.id, {
        review_status: status,
        ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
        ...(status === "rejected" ? { rejection_reason: reason.trim() } : {}),
        ...(status === "information_requested" ? { information_requested: info.trim() } : {}),
      });
      toast.success(`Application ${label(status).toLowerCase()}`);
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  const final = status === "approved" || status === "rejected" || status === "withdrawn";
  return (
    <Modal open onClose={onClose} title={`Review application #${record.id}`}
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save review</button></>}>
      {err && <ErrorBox message={err} />}
      <div className="flex items-center gap-2 text-sm"><span className="text-muted-foreground">Current status</span><StatusPill status={record.review_status} /></div>
      <Field label="Decision *">
        <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as ReviewAction)}>
          {REVIEW_ACTIONS.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
      </Field>
      {status === "rejected" && <Field label="Rejection reason *"><textarea rows={3} className={inputCls + " !h-auto py-2"} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>}
      {status === "information_requested" && <Field label="Information requested *"><textarea rows={3} className={inputCls + " !h-auto py-2"} value={info} onChange={(e) => setInfo(e.target.value)} placeholder="Documents or details the applicant must provide" /></Field>}
      <Field label="Remarks"><textarea rows={2} className={inputCls + " !h-auto py-2"} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></Field>
      {final && <p className="text-xs text-orange-600">Approved, rejected and withdrawn are final — the application cannot be reviewed again.</p>}
    </Modal>
  );
}

// ───────── details + timeline ─────────
const Row = ({ k, children }: { k: string; children: ReactNode }) => (
  <div><p className="text-xs text-muted-foreground">{k}</p><div className="text-sm mt-0.5 break-words">{children || <span className="text-muted-foreground">—</span>}</div></div>
);

export function DetailModal({ record, users, names = emptyNames(), onClose, onChanged, onAssign, onReview, onEdit }: {
  record: CollegeApplication; users: StaffUser[]; names?: Names; onClose: () => void; onChanged: () => void; onAssign: () => void; onReview: () => void; onEdit?: () => void;
}) {
  const acts = useLoad(() => api.activities(record.id), [] as ApplicationActivity[], [record.id, record.updated_at]);
  const [busy, setBusy] = useState(false);
  const final = isFinalStatus(record.review_status);

  async function changePriority(p: ApplicationPriority) {
    setBusy(true);
    try { await api.setPriority(record.id, p); toast.success("Priority updated"); onChanged(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} width="max-w-2xl" title={`Application #${record.id}`}
      footer={<>
        {onEdit && <button className={btnGhost} onClick={onEdit}>Edit</button>}
        <button className={btnGhost} onClick={onAssign}>Assign</button>
        <button className={btnPrimary} disabled={final} onClick={onReview} title={final ? "Already in a final state" : undefined}>Review</button>
      </>}>
      <div className="flex flex-wrap items-center gap-2"><StatusPill status={record.review_status} /><PriorityPill priority={record.priority} /><Pill tone="bg-slate-500/15 text-slate-600">{label(record.source)}</Pill></div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Row k="Student application">{appText(names, record.application_id)}{names.apps.get(record.application_id)?.course ? <span className="block text-xs text-muted-foreground">{names.apps.get(record.application_id)!.course}</span> : null}</Row>
        <Row k="Program">{nameOf(names.programs, record.program_id)}</Row>
        <Row k="Campus">{nameOf(names.campuses, record.campus_id)}</Row>
        <Row k="Academic session">{nameOf(names.sessions, record.academic_session_id)}</Row>
        <Row k="Assigned to">{record.assigned_to ? userName(users, record.assigned_to) : null}</Row>
        <Row k="Assigned at">{record.assigned_at ? fmtDate(record.assigned_at) : null}</Row>
        <Row k="Created">{fmtDate(record.created_at)}</Row>
        <Row k="Last updated">{fmtDate(record.updated_at)}</Row>
        <Row k="Updated by">{record.updated_by ? userName(users, record.updated_by) : null}</Row>
      </div>
      {record.remarks && <Row k="Remarks">{record.remarks}</Row>}
      {record.rejection_reason && <Row k="Rejection reason"><span className="text-red-600">{record.rejection_reason}</span></Row>}
      {record.information_requested && <Row k="Information requested"><span className="text-orange-600">{record.information_requested}</span></Row>}

      <Field label="Change priority">
        <select className={inputCls + " !w-auto"} value={record.priority} disabled={busy} onChange={(e) => changePriority(e.target.value as ApplicationPriority)}>
          {APPLICATION_PRIORITIES.map((p) => <option key={p} value={p}>{label(p)}</option>)}
        </select>
      </Field>

      <DocumentPanel application={record} users={users} />

      <div>
        <p className="text-sm font-semibold mb-2">Activity</p>
        {acts.loading ? <Loading /> : acts.error ? <ErrorBox message={acts.error} /> : !acts.data.length ? <p className="text-sm text-muted-foreground">No activity yet.</p> : (
          <ol className="relative border-l ml-2 space-y-4">
            {acts.data.map((a) => (
              <li key={a.id} className="ml-4">
                <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-primary" />
                <p className="text-sm font-medium">{label(a.action)}{a.new_status && a.new_status !== a.old_status && <span className="ml-2 inline-flex items-center gap-1 text-xs text-muted-foreground">{a.old_status && <>{label(a.old_status)} →</>} {label(a.new_status)}</span>}</p>
                {a.remarks && <p className="text-sm text-muted-foreground">{a.remarks}</p>}
                <p className="text-xs text-muted-foreground">{fmtDate(a.created_at)}{a.performed_by ? ` · ${userName(users, a.performed_by)}` : ""}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Modal>
  );
}
