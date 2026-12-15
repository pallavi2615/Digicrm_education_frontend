// Dialogs for the college application review queue.
import { useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, Pill, ErrorBox, Loading, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import {
  collegeApplicationApi as api, APPLICATION_PRIORITIES, APPLICATION_SOURCES, REVIEW_ACTIONS, isFinalStatus,
  type ApplicationActivity, type ApplicationPriority, type ApplicationSource, type CollegeApplication, type ReviewAction,
} from "@/lib/college-application.api";
import type { StaffUser } from "@/lib/college.api";

// ───────── shared helpers ─────────
export const label = (s?: string | null) => (s ? s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : "—");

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

export const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
export const userName = (users: StaffUser[], id?: number | null) => {
  if (!id) return "—";
  const u = users.find((x) => x.id === id);
  return u ? u.full_name || u.email : `User #${id}`;
};

const posInt = (v: string) => (v.trim() === "" ? undefined : Number(v));
const isPosInt = (v: string) => v.trim() === "" || (Number.isInteger(Number(v)) && Number(v) > 0);

// ───────── add application to a college ─────────
export function CreateApplicationModal({ collegeId, onClose, onSaved }: { collegeId: number; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ application_id: "", program_id: "", campus_id: "", academic_session_id: "", source: "direct" as ApplicationSource, priority: "normal" as ApplicationPriority });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<any>) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function save() {
    setErr("");
    if (!f.application_id.trim() || !isPosInt(f.application_id)) return setErr("Enter a valid student application ID");
    for (const [name, v] of [["Program ID", f.program_id], ["Campus ID", f.campus_id], ["Session ID", f.academic_session_id]] as const) if (!isPosInt(v)) return setErr(`${name} must be a positive number`);
    setBusy(true);
    try {
      await api.create({
        college_id: collegeId, application_id: Number(f.application_id),
        program_id: posInt(f.program_id), campus_id: posInt(f.campus_id), academic_session_id: posInt(f.academic_session_id),
        source: f.source, priority: f.priority,
      });
      toast.success("Application added to the review queue");
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title="Add application"
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Add to queue</button></>}>
      {err && <ErrorBox message={err} />}
      <Field label="Student application ID *"><input className={inputCls} inputMode="numeric" value={f.application_id} onChange={set("application_id")} placeholder="e.g. 128" /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Program ID"><input className={inputCls} inputMode="numeric" value={f.program_id} onChange={set("program_id")} /></Field>
        <Field label="Campus ID"><input className={inputCls} inputMode="numeric" value={f.campus_id} onChange={set("campus_id")} /></Field>
        <Field label="Session ID"><input className={inputCls} inputMode="numeric" value={f.academic_session_id} onChange={set("academic_session_id")} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Source"><select className={inputCls} value={f.source} onChange={set("source")}>{APPLICATION_SOURCES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
        <Field label="Priority"><select className={inputCls} value={f.priority} onChange={set("priority")}>{APPLICATION_PRIORITIES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
      </div>
      <p className="text-xs text-muted-foreground">Program, campus and session must belong to this college. The program must be active and visible for applications.</p>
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

export function DetailModal({ record, users, onClose, onChanged, onAssign, onReview }: {
  record: CollegeApplication; users: StaffUser[]; onClose: () => void; onChanged: () => void; onAssign: () => void; onReview: () => void;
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
        <button className={btnGhost} onClick={onAssign}>Assign</button>
        <button className={btnPrimary} disabled={final} onClick={onReview} title={final ? "Already in a final state" : undefined}>Review</button>
      </>}>
      <div className="flex flex-wrap items-center gap-2"><StatusPill status={record.review_status} /><PriorityPill priority={record.priority} /><Pill tone="bg-slate-500/15 text-slate-600">{label(record.source)}</Pill></div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Row k="Student application ID">{record.application_id}</Row>
        <Row k="Program ID">{record.program_id}</Row>
        <Row k="Campus ID">{record.campus_id}</Row>
        <Row k="Session ID">{record.academic_session_id}</Row>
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
