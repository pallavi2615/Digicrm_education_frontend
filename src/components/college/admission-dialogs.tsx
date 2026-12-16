// Dialogs for College Admission Management (/college/admissions).
import { useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, Pill, ErrorBox, Loading, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import {
  collegeAdmissionApi as api, studentInfoByApplication, NEXT_STATUSES,
  type AdmissionActivity, type AdmissionStudent, type CollegeAdmission, type EligibleApplication,
} from "@/lib/college-admission.api";
import type { StaffUser } from "@/lib/college.api";
import { fmtDate, label, userName } from "@/components/college/application-utils";

const STATUS_TONE: Record<string, string> = {
  provisional: "bg-amber-500/15 text-amber-600",
  confirmed: "bg-emerald-500/15 text-emerald-600",
  cancelled: "bg-red-500/15 text-red-600",
};
export const AdmissionStatusPill = ({ status }: { status: string }) => <Pill tone={STATUS_TONE[status] ?? "bg-slate-500/15 text-slate-600"}>{label(status)}</Pill>;

const Row = ({ k, children }: { k: string; children: ReactNode }) => (
  <div><p className="text-xs text-muted-foreground">{k}</p><div className="text-sm mt-0.5">{children || "—"}</div></div>
);
const dateOnly = (d?: string | null) => (d ? d.slice(0, 10) : "");

// ───────── admit an approved application ─────────
// POST /college/admissions  { college_application_id, joining_date?, remarks? }
export function AdmitModal({ collegeId, programs, onClose, onSaved }: {
  collegeId: number; programs: Map<number, string>; onClose: () => void; onSaved: () => void;
}) {
  const [pick, setPick] = useState("");
  const [search, setSearch] = useState("");
  const [joining, setJoining] = useState("");
  const [remarks, setRemarks] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // GET /college/admissions/eligible-applications → approved applications without an admission
  const res = useLoad(async () => {
    const page = await api.eligible({ college_id: collegeId, limit: 100 });
    const info = await studentInfoByApplication(page.applications.map((a) => a.application_id));
    return { page, info };
  }, { page: { total: 0, skip: 0, limit: 100, applications: [] as EligibleApplication[] }, info: new Map() as Awaited<ReturnType<typeof studentInfoByApplication>> }, [collegeId]);

  const text = (a: EligibleApplication) => {
    const s = res.data.info.get(a.application_id);
    return { name: s?.name || s?.number || `Application #${a.application_id}`, number: s?.number ?? "", course: s?.course ?? "" };
  };
  const q = search.trim().toLowerCase();
  const rows = res.data.page.applications.filter((a) => {
    if (!q) return true;
    const t = text(a);
    return `${t.name} ${t.number} ${t.course} ${a.college_application_id}`.toLowerCase().includes(q);
  });

  async function save() {
    setErr("");
    if (!pick) return setErr("Select an approved application");
    setBusy(true);
    try {
      const a = await api.create({
        college_application_id: Number(pick),
        joining_date: joining || null,
        ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
      });
      toast.success(`Admission ${a.admission_number} created`);
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title="Admit student" width="max-w-xl"
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Create admission</button></>}>
      {err && <ErrorBox message={err} />}
      <Field label="Approved application *">
        <div className="space-y-2">
          <input className={inputCls} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by student name, application number or course…" />
          <select className={inputCls} value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">{res.loading ? "Loading…" : rows.length ? `Select an application (${rows.length} available)` : q ? "No match" : "No approved applications waiting for admission"}</option>
            {rows.map((a) => {
              const t = text(a);
              return <option key={a.college_application_id} value={a.college_application_id}>{t.name}{t.number ? ` · ${t.number}` : ""}{a.program_id ? ` · ${programs.get(a.program_id) ?? `Program #${a.program_id}`}` : ""}</option>;
            })}
          </select>
          {res.error && <span className="block text-xs text-red-600">{res.error}</span>}
          {!res.loading && !res.error && !res.data.page.applications.length && <span className="block text-[11px] text-muted-foreground">Only applications with status “Approved” can be admitted. Approve one in College Applications first.</span>}
        </div>
      </Field>
      <Field label="Joining date"><input type="date" className={inputCls} value={joining} onChange={(e) => setJoining(e.target.value)} /></Field>
      <Field label="Remarks"><textarea rows={3} maxLength={5000} className={inputCls + " !h-auto py-2"} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></Field>
    </Modal>
  );
}

// ───────── edit (provisional only) ─────────
// PATCH /college/admissions/{id}  { joining_date, remarks }
export function EditAdmissionModal({ record, studentName, onClose, onSaved }: { record: CollegeAdmission; studentName: string; onClose: () => void; onSaved: () => void }) {
  const [joining, setJoining] = useState(dateOnly(record.joining_date));
  const [remarks, setRemarks] = useState(record.remarks ?? "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    setErr(""); setBusy(true);
    try {
      await api.update(record.id, { joining_date: joining || null, remarks: remarks.trim() || null });
      toast.success("Admission updated");
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={`Edit admission ${record.admission_number}`}
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save changes</button></>}>
      {err && <ErrorBox message={err} />}
      <Field label="Student"><div className="h-9 flex items-center rounded-lg border bg-muted/40 px-3 text-sm">{studentName}</div></Field>
      <Field label="Joining date"><input type="date" className={inputCls} value={joining} onChange={(e) => setJoining(e.target.value)} /></Field>
      <Field label="Remarks"><textarea rows={3} maxLength={5000} className={inputCls + " !h-auto py-2"} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></Field>
    </Modal>
  );
}

// ───────── confirm / cancel ─────────
// PATCH /college/admissions/{id}/status  { admission_status, remarks }
// Confirm needs every document of the application to be approved; cancel needs a reason.
export function AdmissionStatusModal({ record, target, studentName, onClose, onSaved }: {
  record: CollegeAdmission; target: "confirmed" | "cancelled"; studentName: string; onClose: () => void; onSaved: () => void;
}) {
  const [remarks, setRemarks] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const cancel = target === "cancelled";
  async function save() {
    setErr("");
    if (cancel && !remarks.trim()) return setErr("Cancellation reason is required");
    setBusy(true);
    try {
      await api.setStatus(record.id, { admission_status: target, ...(remarks.trim() ? { remarks: remarks.trim() } : {}) });
      toast.success(`Admission ${cancel ? "cancelled" : "confirmed"}`);
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={`${cancel ? "Cancel" : "Confirm"} admission ${record.admission_number}`}
      footer={<><button className={btnGhost} onClick={onClose}>Back</button><button className={btnPrimary + (cancel ? " !bg-red-600" : "")} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{cancel ? "Cancel admission" : "Confirm admission"}</button></>}>
      {err && <ErrorBox message={err} />}
      <div className="flex flex-wrap items-center gap-2 text-sm"><span className="font-medium">{studentName}</span><AdmissionStatusPill status={record.admission_status} /><span className="text-muted-foreground">→</span><AdmissionStatusPill status={target} /></div>
      {cancel
        ? <Field label="Cancellation reason *"><textarea rows={3} maxLength={5000} className={inputCls + " !h-auto py-2"} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></Field>
        : <>
            <p className="text-xs text-muted-foreground">An admission can be confirmed only when the application has documents and every document is approved.</p>
            <Field label="Remarks"><textarea rows={3} maxLength={5000} className={inputCls + " !h-auto py-2"} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></Field>
          </>}
      {cancel && <p className="text-xs text-orange-600">A cancelled admission is final and cannot be changed again.</p>}
    </Modal>
  );
}

// ───────── detail + history ─────────
export function AdmissionDetailModal({ record, student, studentName, programName, campusName, users, onClose, onEdit, onStatus }: {
  record: CollegeAdmission; student?: AdmissionStudent; studentName: string; programName: string; campusName: string; users: StaffUser[];
  onClose: () => void; onEdit: () => void; onStatus: (t: "confirmed" | "cancelled") => void;
}) {
  const history = useLoad(() => api.history(record.id), [] as AdmissionActivity[], [record.id, record.updated_at]);
  const next = NEXT_STATUSES[record.admission_status] ?? [];
  return (
    <Modal open onClose={onClose} title={`Admission ${record.admission_number}`} width="max-w-2xl"
      footer={<>
        <button className={btnGhost} onClick={onClose}>Close</button>
        {record.admission_status === "provisional" && <button className={btnGhost} onClick={onEdit}>Edit</button>}
        {next.includes("cancelled") && <button className={btnGhost + " !text-red-600"} onClick={() => onStatus("cancelled")}>Cancel admission</button>}
        {next.includes("confirmed") && <button className={btnPrimary} onClick={() => onStatus("confirmed")}>Confirm</button>}
      </>}>
      <div className="flex flex-wrap items-center gap-2"><AdmissionStatusPill status={record.admission_status} /></div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Row k="Student">{studentName}{student?.number ? <span className="block text-xs text-muted-foreground">{student.number}</span> : null}</Row>
        <Row k="Program">{programName}{student?.course ? <span className="block text-xs text-muted-foreground">{student.course}</span> : null}</Row>
        <Row k="Campus">{campusName}</Row>
        <Row k="Joining date">{record.joining_date ? new Date(record.joining_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : ""}</Row>
        <Row k="Created">{fmtDate(record.created_at)}{record.created_by ? <span className="block text-xs text-muted-foreground">by {userName(users, record.created_by)}</span> : null}</Row>
        {record.confirmed_at && <Row k="Confirmed">{fmtDate(record.confirmed_at)}{record.confirmed_by ? <span className="block text-xs text-muted-foreground">by {userName(users, record.confirmed_by)}</span> : null}</Row>}
      </div>
      {record.remarks && <Row k="Remarks"><span className="whitespace-pre-wrap">{record.remarks}</span></Row>}
      {record.cancellation_reason && <Row k="Cancellation reason"><span className="whitespace-pre-wrap text-red-600">{record.cancellation_reason}</span></Row>}

      <div>
        <p className="text-sm font-semibold mb-2">History</p>
        {history.loading && !history.data.length ? <Loading /> : history.error ? <ErrorBox message={history.error} /> : !history.data.length ? <p className="text-sm text-muted-foreground">No activity yet.</p> : (
          <ol className="space-y-3 border-l pl-4">
            {history.data.map((h) => (
              <li key={h.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                <p className="text-sm font-medium">{label(h.action.replace(/^admission_/, ""))}{h.new_status && h.old_status !== h.new_status ? <span className="font-normal text-muted-foreground"> · {h.old_status ? `${label(h.old_status)} → ` : ""}{label(h.new_status)}</span> : null}</p>
                {h.remarks && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{h.remarks}</p>}
                <p className="text-xs text-muted-foreground">{fmtDate(h.created_at)}{h.performed_by ? ` · ${userName(users, h.performed_by)}` : ""}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Modal>
  );
}