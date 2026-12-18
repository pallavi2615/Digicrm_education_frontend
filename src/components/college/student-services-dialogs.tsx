// Dialogs for College Enrollment & Batches, Fees & Payments and Scholarships.
import { useState, type ReactNode } from "react";
import { Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, Pill, ErrorBox, Loading, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { IdPicker } from "@/components/college/id-picker";
import { StudentPicker } from "@/components/college/college-scope";
import { fmtDate, label } from "@/components/college/application-utils";
import type { Option } from "@/lib/college-lookups";
import { studentIdentities, studentName, type CollegeStudent, type StudentIdentity } from "@/lib/college-student.api";
import {
  batchApi, feeApi, scholarshipApi, inr, num,
  FEE_FREQUENCIES, PAYMENT_MODES, SCHOLARSHIP_TYPES,
  type Batch, type FeeFrequency, type FeeReceipt, type FeeStructure, type PaymentMode, type Scholarship, type ScholarshipType, type StudentScholarship,
} from "@/lib/college-student-services.api";

const orNull = (v: string) => (v.trim() === "" ? null : v.trim());
const TextArea = ({ v, set, rows = 3 }: { v: string; set: (s: string) => void; rows?: number }) => (
  <textarea rows={rows} className={inputCls + " !h-auto py-2"} value={v} onChange={(e) => set(e.target.value)} />
);
const footer = (busy: boolean, onClose: () => void, save: () => void, text: string, disabled = false) => (
  <><button className={btnGhost} disabled={busy} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy || disabled} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{text}</button></>
);
const Check = ({ checked, onChange, children }: { checked: boolean; onChange: (b: boolean) => void; children: ReactNode }) => (
  <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={checked} onChange={(e) => onChange(e.target.checked)} />{children}</label>
);
const Row = ({ k, children }: { k: string; children: ReactNode }) => (
  <div><p className="text-xs text-muted-foreground">{k}</p><div className="text-sm mt-0.5 break-words">{children || "—"}</div></div>
);

export const ACTIVE_PILL = (on: boolean) => <Pill tone={on ? "bg-emerald-500/15 text-emerald-600" : "bg-slate-500/15 text-slate-600"}>{on ? "Active" : "Inactive"}</Pill>;
const STATUS_TONE: Record<string, string> = {
  pending: "bg-amber-500/15 text-amber-600", partial: "bg-blue-500/15 text-blue-600", paid: "bg-emerald-500/15 text-emerald-600",
  approved: "bg-emerald-500/15 text-emerald-600", rejected: "bg-red-500/15 text-red-600",
};
export const StatusPill = ({ status }: { status?: string | null }) => <Pill tone={STATUS_TONE[status ?? ""] ?? "bg-slate-500/15 text-slate-600"}>{label(status)}</Pill>;

// ═════════════ Batches ═════════════
// POST /college/batches · PATCH /college/batches/{id}
export function BatchModal({ collegeId, batch, sessions, programs, onClose, onSaved }: {
  collegeId: number; batch: Batch | null; sessions: Option[]; programs: Option[]; onClose: () => void; onSaved: () => void;
}) {
  const [f, setF] = useState({
    batch_code: batch?.batch_code ?? "", batch_name: batch?.batch_name ?? "", section: batch?.section ?? "",
    program_id: batch?.program_id ? String(batch.program_id) : "", academic_session_id: batch?.academic_session_id ? String(batch.academic_session_id) : "",
    start_date: batch?.start_date?.slice(0, 10) ?? "", end_date: batch?.end_date?.slice(0, 10) ?? "",
    capacity: String(batch?.capacity ?? 0), remarks: batch?.remarks ?? "", is_active: batch?.is_active ?? true,
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  async function save() {
    setErr("");
    if (!batch && !f.batch_code.trim()) return setErr("Batch code is required");
    if (!f.batch_name.trim()) return setErr("Batch name is required");
    if (f.start_date && f.end_date && f.end_date < f.start_date) return setErr("End date cannot be before start date");
    const cap = Number(f.capacity || 0);
    if (!Number.isInteger(cap) || cap < 0) return setErr("Capacity must be 0 or a positive whole number (0 = unlimited)");
    setBusy(true);
    try {
      const common = {
        batch_name: f.batch_name.trim(), section: orNull(f.section), capacity: cap, remarks: orNull(f.remarks),
        program_id: f.program_id ? Number(f.program_id) : null, academic_session_id: f.academic_session_id ? Number(f.academic_session_id) : null,
        start_date: f.start_date || null, end_date: f.end_date || null,
      };
      if (batch) { await batchApi.update(batch.id, { ...common, is_active: f.is_active }); toast.success("Batch updated"); }
      else { await batchApi.create({ ...common, college_id: collegeId, batch_code: f.batch_code.trim() }); toast.success("Batch created"); }
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title={batch ? `Edit batch — ${batch.batch_code}` : "Add batch"} width="max-w-2xl" footer={footer(busy, onClose, save, batch ? "Save changes" : "Create batch")}>
      {err && <ErrorBox message={err} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={batch ? "Batch code" : "Batch code *"}><input className={inputCls} maxLength={80} value={f.batch_code} disabled={!!batch} onChange={(e) => set("batch_code")(e.target.value)} placeholder="e.g. BTECH-CS-26" /></Field>
        <Field label="Batch name *" className="sm:col-span-2"><input className={inputCls} maxLength={150} value={f.batch_name} onChange={(e) => set("batch_name")(e.target.value)} placeholder="e.g. B.Tech CS 2026–2030" /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <IdPicker label="Program" value={f.program_id} onChange={set("program_id")} options={programs} emptyHint="No programs" />
        <IdPicker label="Academic session" value={f.academic_session_id} onChange={set("academic_session_id")} options={sessions} emptyHint="No sessions" />
      </div>
      <p className="text-[11px] text-muted-foreground -mt-2">If a program / session is set, only students of that program / session can be assigned to the batch.</p>
      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Section"><input className={inputCls} maxLength={100} value={f.section} onChange={(e) => set("section")(e.target.value)} /></Field>
        <Field label="Start date"><input type="date" className={inputCls} value={f.start_date} onChange={(e) => set("start_date")(e.target.value)} /></Field>
        <Field label="End date"><input type="date" className={inputCls} value={f.end_date} onChange={(e) => set("end_date")(e.target.value)} /></Field>
        <Field label="Capacity (0 = no limit)"><input type="number" min={0} className={inputCls} value={f.capacity} onChange={(e) => set("capacity")(e.target.value)} /></Field>
      </div>
      <Field label="Remarks"><TextArea v={f.remarks} set={set("remarks") as (s: string) => void} rows={2} /></Field>
      {batch && <Check checked={f.is_active} onChange={set("is_active")}>Batch is active (inactive batches cannot receive students)</Check>}
    </Modal>
  );
}

// POST /college/batches/{id}/assign-student
export function AssignToBatchModal({ batch, collegeId, onClose, onSaved }: { batch: Batch; collegeId: number; onClose: () => void; onSaved: () => void }) {
  const [pick, setPick] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    setErr("");
    if (!pick) return setErr("Select a student");
    setBusy(true);
    try {
      const r = await batchApi.assignStudent(batch.id, Number(pick));
      toast.success(r.old_batch && r.old_batch !== r.batch_name ? `Moved from ${r.old_batch} to ${r.batch_name}` : r.message);
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={`Assign student — ${batch.batch_name}`} footer={footer(busy, onClose, save, "Assign to batch")}>
      {err && <ErrorBox message={err} />}
      <StudentPicker collegeId={collegeId} value={pick} onChange={setPick}
        hint={`${batch.capacity ? `Capacity ${batch.capacity}. ` : ""}Student's program and session must match the batch when the batch has them set.`} />
    </Modal>
  );
}

// GET /college/batches/{id}/students
export function BatchStudentsModal({ batch, onClose }: { batch: Batch; onClose: () => void }) {
  const res = useLoad(async () => {
    const rows = await batchApi.students(batch.id);
    return { rows, who: await studentIdentities(rows.map((r) => r.id)) };
  }, { rows: [] as CollegeStudent[], who: new Map() as Map<number, StudentIdentity> }, [batch.id]);
  return (
    <Modal open onClose={onClose} title={`Students — ${batch.batch_name}`} width="max-w-2xl" footer={<button className={btnGhost} onClick={onClose}>Close</button>}>
      {res.loading ? <Loading /> : res.error ? <ErrorBox message={res.error} /> : !res.data.rows.length ? <p className="text-sm text-muted-foreground text-center py-6">No students in this batch yet.</p> : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 border-b"><tr>{["#", "Student", "Enrollment no.", "Roll no.", "Section", "Status"].map((h) => <th key={h} className="text-left text-xs font-medium text-muted-foreground px-3 py-2">{h}</th>)}</tr></thead>
            <tbody className="divide-y">
              {res.data.rows.map((s, i) => (
                <tr key={s.id}>
                  <td className="px-3 py-2">{i + 1}</td><td className="px-3 py-2 font-medium">{studentName(s, res.data.who)}</td>
                  <td className="px-3 py-2">{s.enrollment_number}</td><td className="px-3 py-2">{s.roll_number || "—"}</td>
                  <td className="px-3 py-2">{s.section || "—"}</td><td className="px-3 py-2"><StatusPill status={s.student_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">{res.data.rows.length}{batch.capacity ? ` of ${batch.capacity}` : ""} students</p>
    </Modal>
  );
}

// ═════════════ Fee structures ═════════════
// POST /college/fee-structures · PATCH /college/fee-structures/{id}
export function FeeStructureModal({ collegeId, structure, sessions, programs, onClose, onSaved }: {
  collegeId: number; structure: FeeStructure | null; sessions: Option[]; programs: Option[]; onClose: () => void; onSaved: () => void;
}) {
  const [f, setF] = useState({
    fee_code: structure?.fee_code ?? "", fee_name: structure?.fee_name ?? "", fee_type: structure?.fee_type ?? "tuition",
    amount: structure ? String(num(structure.amount)) : "", frequency: (structure?.frequency ?? "one_time") as string,
    program_id: structure?.program_id ? String(structure.program_id) : "", academic_session_id: structure?.academic_session_id ? String(structure.academic_session_id) : "",
    due_date: structure?.due_date?.slice(0, 10) ?? "", description: structure?.description ?? "",
    is_mandatory: structure?.is_mandatory ?? true, is_active: structure?.is_active ?? true,
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  async function save() {
    setErr("");
    if (!structure && !f.fee_code.trim()) return setErr("Fee code is required");
    if (!f.fee_name.trim()) return setErr("Fee name is required");
    const amount = Number(f.amount);
    if (!(amount > 0)) return setErr("Amount must be greater than 0");
    setBusy(true);
    try {
      const common = {
        fee_name: f.fee_name.trim(), fee_type: f.fee_type.trim() || "tuition", amount, frequency: f.frequency as FeeFrequency,
        due_date: f.due_date || null, description: orNull(f.description), is_mandatory: f.is_mandatory,
      };
      if (structure) { await feeApi.updateStructure(structure.id, { ...common, is_active: f.is_active }); toast.success("Fee structure updated"); }
      else {
        await feeApi.createStructure({
          ...common, college_id: collegeId, fee_code: f.fee_code.trim(),
          program_id: f.program_id ? Number(f.program_id) : null, academic_session_id: f.academic_session_id ? Number(f.academic_session_id) : null,
        });
        toast.success("Fee structure created");
      }
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title={structure ? `Edit fee — ${structure.fee_code}` : "Add fee structure"} width="max-w-2xl" footer={footer(busy, onClose, save, structure ? "Save changes" : "Create fee")}>
      {err && <ErrorBox message={err} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={structure ? "Fee code" : "Fee code *"}><input className={inputCls} maxLength={80} value={f.fee_code} disabled={!!structure} onChange={(e) => set("fee_code")(e.target.value)} placeholder="e.g. TUI-2026" /></Field>
        <Field label="Fee name *" className="sm:col-span-2"><input className={inputCls} maxLength={180} value={f.fee_name} onChange={(e) => set("fee_name")(e.target.value)} placeholder="e.g. Tuition fee — Year 1" /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Fee type"><input className={inputCls} maxLength={50} value={f.fee_type} onChange={(e) => set("fee_type")(e.target.value)} placeholder="tuition / hostel / exam" /></Field>
        <Field label="Amount (₹) *"><input type="number" min={0} step="0.01" className={inputCls} value={f.amount} onChange={(e) => set("amount")(e.target.value)} /></Field>
        <Field label="Frequency"><select className={inputCls} value={f.frequency} onChange={(e) => set("frequency")(e.target.value)}>{FEE_FREQUENCIES.map((x) => <option key={x} value={x}>{label(x)}</option>)}</select></Field>
        <Field label="Due date"><input type="date" className={inputCls} value={f.due_date} onChange={(e) => set("due_date")(e.target.value)} /></Field>
      </div>
      {!structure && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <IdPicker label="Program" value={f.program_id} onChange={set("program_id")} options={programs} emptyHint="No programs" />
            <IdPicker label="Academic session" value={f.academic_session_id} onChange={set("academic_session_id")} options={sessions} emptyHint="No sessions" />
          </div>
          <p className="text-[11px] text-muted-foreground -mt-2">Leave both empty for a fee that applies to every student. Program / session cannot be changed after creation.</p>
        </>
      )}
      <Field label="Description"><TextArea v={f.description} set={set("description") as (s: string) => void} rows={2} /></Field>
      <div className="flex flex-wrap gap-6">
        <Check checked={f.is_mandatory} onChange={set("is_mandatory")}>Mandatory</Check>
        {structure && <Check checked={f.is_active} onChange={set("is_active")}>Active (inactive fees cannot be assigned)</Check>}
      </div>
    </Modal>
  );
}

// POST /college/students/{id}/fees
export function AssignFeeModal({ studentId, structures, onClose, onSaved }: { studentId: number; structures: FeeStructure[]; onClose: () => void; onSaved: () => void }) {
  const [pick, setPick] = useState("");
  const [amount, setAmount] = useState("");
  const [discount, setDiscount] = useState("0");
  const [due, setDue] = useState("");
  const [remarks, setRemarks] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const chosen = structures.find((s) => String(s.id) === pick);

  async function save() {
    setErr("");
    if (!chosen) return setErr("Select a fee structure");
    const amt = amount.trim() ? Number(amount) : undefined;
    if (amt !== undefined && !(amt > 0)) return setErr("Amount must be greater than 0");
    const disc = Number(discount || 0);
    if (!(disc >= 0)) return setErr("Discount cannot be negative");
    if (disc > (amt ?? num(chosen.amount))) return setErr("Discount cannot be greater than fee amount");
    setBusy(true);
    try {
      await feeApi.assign(studentId, { fee_structure_id: chosen.id, ...(amt !== undefined ? { amount: amt } : {}), discount_amount: disc, due_date: due || null, remarks: orNull(remarks) });
      toast.success("Fee assigned");
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Assign fee to student" footer={footer(busy, onClose, save, "Assign fee")}>
      {err && <ErrorBox message={err} />}
      <Field label="Fee structure *">
        <select className={inputCls} value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">{structures.length ? "Select a fee" : "No active fee structures"}</option>
          {structures.map((s) => <option key={s.id} value={s.id}>{s.fee_name} ({s.fee_code}) — {inr(s.amount)}</option>)}
        </select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Amount override (₹)"><input type="number" min={0} step="0.01" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={chosen ? String(num(chosen.amount)) : "Structure amount"} /></Field>
        <Field label="Discount (₹)"><input type="number" min={0} step="0.01" className={inputCls} value={discount} onChange={(e) => setDiscount(e.target.value)} /></Field>
        <Field label="Due date"><input type="date" className={inputCls} value={due} onChange={(e) => setDue(e.target.value)} /></Field>
      </div>
      <Field label="Remarks"><TextArea v={remarks} set={setRemarks} rows={2} /></Field>
      <p className="text-xs text-muted-foreground">Only fees that match the student's program and session can be assigned. A fee can be assigned to a student once.</p>
    </Modal>
  );
}

// POST /college/students/{id}/fee-payments
export function PaymentModal({ studentId, balance, onClose, onSaved }: { studentId: number; balance: number; onClose: () => void; onSaved: (paymentId: number) => void }) {
  const [amount, setAmount] = useState(balance > 0 ? String(balance) : "");
  const [mode, setMode] = useState<PaymentMode>("cash");
  const [reference, setReference] = useState("");
  const [paidOn, setPaidOn] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setErr("");
    const amt = Number(amount);
    if (!(amt > 0)) return setErr("Amount must be greater than 0");
    if (amt > balance) return setErr(`Payment exceeds outstanding balance (${inr(balance)})`);
    setBusy(true);
    try {
      const r = await feeApi.pay(studentId, { amount: amt, mode, reference: orNull(reference), paid_on: paidOn || null, note: orNull(note) });
      toast.success(`Payment recorded — receipt ${r.payment.receipt_number}`);
      onSaved(r.payment.id);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Record payment" footer={footer(busy, onClose, save, "Record payment", balance <= 0)}>
      {err && <ErrorBox message={err} />}
      <div className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">Outstanding balance: <b>{inr(balance)}</b></div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Amount (₹) *"><input type="number" min={0} step="0.01" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Mode"><select className={inputCls} value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)}>{PAYMENT_MODES.map((m) => <option key={m} value={m}>{m.toUpperCase()}</option>)}</select></Field>
        <Field label="Paid on"><input type="date" className={inputCls} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} /></Field>
      </div>
      <Field label="Reference (UTR / cheque / txn no.)"><input className={inputCls} maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
      <Field label="Note"><TextArea v={note} set={setNote} rows={2} /></Field>
      {balance <= 0 && <p className="text-xs text-amber-600">Nothing is outstanding — assign a fee first or the balance is already cleared.</p>}
    </Modal>
  );
}

// GET /college/fee-payments/{id}/receipt
export function ReceiptModal({ paymentId, studentLabel, onClose }: { paymentId: number; studentLabel?: string; onClose: () => void }) {
  const res = useLoad(() => feeApi.receipt(paymentId), null as FeeReceipt | null, [paymentId]);
  const r = res.data;
  return (
    <Modal open onClose={onClose} title="Fee receipt" footer={<>
      <button className={btnGhost} onClick={onClose}>Close</button>
      <button className={btnPrimary} disabled={!r} onClick={() => window.print()}><Printer className="h-4 w-4" />Print</button>
    </>}>
      {res.loading ? <Loading /> : res.error ? <ErrorBox message={res.error} /> : r && (
        <div className="space-y-4">
          <div className="text-center border-b pb-3">
            <p className="text-xs text-muted-foreground">Receipt no.</p>
            <p className="text-lg font-bold">{r.receipt_number}</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">{inr(r.amount)}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {studentLabel && <Row k="Student">{studentLabel}</Row>}
            <Row k="Paid on">{fmtDate(r.paid_on)}</Row>
            <Row k="Mode">{r.mode ? r.mode.toUpperCase() : ""}</Row>
            <Row k="Reference">{r.reference}</Row>
            <Row k="Recorded at">{fmtDate(r.created_at)}</Row>
            <Row k="Note">{r.note}</Row>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ═════════════ Scholarships ═════════════
// POST /college/scholarships · PATCH /college/scholarships/{id}
export function ScholarshipModal({ collegeId, scholarship, onClose, onSaved }: { collegeId: number; scholarship: Scholarship | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    scholarship_code: scholarship?.scholarship_code ?? "", scholarship_name: scholarship?.scholarship_name ?? "",
    scholarship_type: (scholarship?.scholarship_type ?? "percentage") as string, value: scholarship ? String(num(scholarship.value)) : "",
    max_amount: scholarship?.max_amount != null ? String(num(scholarship.max_amount)) : "",
    eligibility_criteria: scholarship?.eligibility_criteria ?? "", description: scholarship?.description ?? "", is_active: scholarship?.is_active ?? true,
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string | boolean) => setF((p) => ({ ...p, [k]: v }));
  const pct = f.scholarship_type === "percentage";

  async function save() {
    setErr("");
    if (!scholarship && !f.scholarship_code.trim()) return setErr("Scholarship code is required");
    if (!f.scholarship_name.trim()) return setErr("Scholarship name is required");
    const value = Number(f.value);
    if (!(value > 0)) return setErr("Value must be greater than 0");
    if (pct && value > 100) return setErr("Percentage scholarship cannot exceed 100");
    const max = f.max_amount.trim() ? Number(f.max_amount) : null;
    if (max !== null && !(max > 0)) return setErr("Max amount must be greater than 0");
    setBusy(true);
    try {
      const common = {
        scholarship_name: f.scholarship_name.trim(), scholarship_type: f.scholarship_type as ScholarshipType, value, max_amount: max,
        eligibility_criteria: orNull(f.eligibility_criteria), description: orNull(f.description),
      };
      if (scholarship) { await scholarshipApi.update(scholarship.id, { ...common, is_active: f.is_active }); toast.success("Scholarship updated"); }
      else { await scholarshipApi.create({ ...common, college_id: collegeId, scholarship_code: f.scholarship_code.trim() }); toast.success("Scholarship created"); }
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={scholarship ? `Edit scholarship — ${scholarship.scholarship_code}` : "Add scholarship"} width="max-w-2xl" footer={footer(busy, onClose, save, scholarship ? "Save changes" : "Create scholarship")}>
      {err && <ErrorBox message={err} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={scholarship ? "Code" : "Code *"}><input className={inputCls} maxLength={80} value={f.scholarship_code} disabled={!!scholarship} onChange={(e) => set("scholarship_code")(e.target.value)} placeholder="e.g. MERIT-10" /></Field>
        <Field label="Name *" className="sm:col-span-2"><input className={inputCls} maxLength={180} value={f.scholarship_name} onChange={(e) => set("scholarship_name")(e.target.value)} placeholder="e.g. Merit scholarship" /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Type"><select className={inputCls} value={f.scholarship_type} onChange={(e) => set("scholarship_type")(e.target.value)}>{SCHOLARSHIP_TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></Field>
        <Field label={pct ? "Value (% of fees) *" : "Value (₹) *"}><input type="number" min={0} step="0.01" max={pct ? 100 : undefined} className={inputCls} value={f.value} onChange={(e) => set("value")(e.target.value)} /></Field>
        <Field label="Max amount (₹)"><input type="number" min={0} step="0.01" className={inputCls} value={f.max_amount} onChange={(e) => set("max_amount")(e.target.value)} placeholder="No cap" /></Field>
      </div>
      <Field label="Eligibility criteria"><TextArea v={f.eligibility_criteria} set={set("eligibility_criteria") as (s: string) => void} rows={2} /></Field>
      <Field label="Description"><TextArea v={f.description} set={set("description") as (s: string) => void} rows={2} /></Field>
      {scholarship && <Check checked={f.is_active} onChange={set("is_active")}>Active (inactive scholarships cannot be applied for or approved)</Check>}
    </Modal>
  );
}

// POST /college/students/{id}/scholarships
export function ApplyScholarshipModal({ studentId, scholarships, onClose, onSaved }: { studentId: number; scholarships: Scholarship[]; onClose: () => void; onSaved: () => void }) {
  const [pick, setPick] = useState("");
  const [requested, setRequested] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const chosen = scholarships.find((s) => String(s.id) === pick);

  async function save() {
    setErr("");
    if (!chosen) return setErr("Select a scholarship");
    const req = requested.trim() ? Number(requested) : undefined;
    if (req !== undefined && !(req > 0)) return setErr("Requested amount must be greater than 0");
    setBusy(true);
    try {
      await scholarshipApi.apply(studentId, { scholarship_id: chosen.id, ...(req !== undefined ? { requested_amount: req } : {}), application_note: orNull(note) });
      toast.success("Scholarship application submitted");
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Apply scholarship for student" footer={footer(busy, onClose, save, "Submit application")}>
      {err && <ErrorBox message={err} />}
      <Field label="Scholarship *">
        <select className={inputCls} value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">{scholarships.length ? "Select a scholarship" : "No active scholarships"}</option>
          {scholarships.map((s) => <option key={s.id} value={s.id}>{s.scholarship_name} ({s.scholarship_code}) — {valueText(s)}</option>)}
        </select>
      </Field>
      {chosen?.eligibility_criteria && <p className="text-xs rounded-lg border bg-muted/30 px-3 py-2"><b>Eligibility:</b> {chosen.eligibility_criteria}</p>}
      <Field label="Requested amount (₹)"><input type="number" min={0} step="0.01" className={inputCls} value={requested} onChange={(e) => setRequested(e.target.value)} placeholder="Optional" /></Field>
      <Field label="Application note"><TextArea v={note} set={setNote} rows={3} /></Field>
      <p className="text-xs text-muted-foreground">A student can apply for each scholarship once.</p>
    </Modal>
  );
}

export const valueText = (s: Scholarship) => (s.scholarship_type === "percentage" ? `${num(s.value)}%` : inr(s.value)) + (s.max_amount != null ? ` (max ${inr(s.max_amount)})` : "");

// PATCH /college/student-scholarships/{id}/decision
export function DecisionModal({ record, scholarship, studentLabel, onClose, onSaved }: { record: StudentScholarship; scholarship?: Scholarship; studentLabel: string; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState<"approved" | "rejected">("approved");
  const [amount, setAmount] = useState(record.requested_amount != null ? String(num(record.requested_amount)) : "");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const fixed = scholarship?.scholarship_type === "fixed";

  async function save() {
    setErr("");
    let approved: number | undefined;
    if (status === "approved") {
      if (amount.trim()) { approved = Number(amount); if (!(approved >= 0)) return setErr("Approved amount cannot be negative"); }
      else if (fixed) return setErr("Approved amount is required for a fixed scholarship");
    }
    setBusy(true);
    try {
      await scholarshipApi.decide(record.id, { status, ...(approved !== undefined ? { approved_amount: approved } : {}), decision_note: orNull(note) });
      toast.success(status === "approved" ? "Scholarship approved" : "Scholarship rejected");
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Scholarship decision" footer={footer(busy, onClose, save, status === "approved" ? "Approve" : "Reject")}>
      {err && <ErrorBox message={err} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Row k="Student">{studentLabel}</Row>
        <Row k="Scholarship">{scholarship ? `${scholarship.scholarship_name} — ${valueText(scholarship)}` : `#${record.scholarship_id}`}</Row>
        <Row k="Requested">{record.requested_amount != null ? inr(record.requested_amount) : ""}</Row>
        <Row k="Application note">{record.application_note}</Row>
      </div>
      <Field label="Decision">
        <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as "approved" | "rejected")}><option value="approved">Approve</option><option value="rejected">Reject</option></select>
      </Field>
      {status === "approved" && (
        <Field label={fixed ? "Approved amount (₹) *" : "Approved amount cap (₹)"}>
          <input type="number" min={0} step="0.01" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={fixed ? "" : "Leave empty to use the calculated amount"} />
        </Field>
      )}
      {status === "approved" && !fixed && <p className="text-xs text-muted-foreground">Percentage scholarships are calculated on the student's assigned fees (capped by the scholarship's max amount); a value here can only lower it.</p>}
      <Field label="Decision note"><TextArea v={note} set={setNote} rows={2} /></Field>
      <p className="text-xs text-muted-foreground">A decision is final — only pending applications can be decided.</p>
    </Modal>
  );
}
