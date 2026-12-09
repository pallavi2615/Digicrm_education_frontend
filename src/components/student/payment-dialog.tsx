// src/components/student/payment-dialog.tsx — POST /students/{id}/payments (shared by Enrolled page + student profile).
// Backend rules mirrored: amount > 0, cannot exceed pending fee, total fee must be set first, dropped students blocked.
import { useState } from "react";
import { toast } from "sonner";
import { Modal, Field, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { studentApi, fmtMoney, type PayMode } from "@/lib/student-api";

export function PaymentDialog({ open, studentId, studentName, pending, onClose, onSaved }: {
  open: boolean; studentId: number; studentName?: string; pending: number; onClose: () => void; onSaved: () => void;
}) {
  const [amount, setAmount] = useState(""); const [mode, setMode] = useState<PayMode>("upi"); const [ref, setRef] = useState("");
  const [paidOn, setPaidOn] = useState(""); const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    const amt = Number(amount);
    if (!(amt > 0)) return toast.error("Enter a valid amount");
    if (amt > pending + 1e-9) return toast.error(`Amount exceeds pending fee (${fmtMoney(pending)})`);
    setBusy(true);
    try {
      const r = await studentApi.addPayment(studentId, { amount: amt, mode, reference: ref || null, paid_on: paidOn || null, note: note || null });
      toast.success(`Payment recorded · receipt ${r.receipt_number}`);
      setAmount(""); setRef(""); setNote(""); setPaidOn(""); onSaved();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title={`Record payment${studentName ? ` · ${studentName}` : ""}`}
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "Saving…" : "Save payment"}</button></>}>
      <p className="text-sm text-muted-foreground">Pending: <b className="text-foreground">{fmtMoney(pending)}</b></p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount"><input type="number" min={1} className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Mode"><select className={inputCls} value={mode} onChange={(e) => setMode(e.target.value as PayMode)}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank">Bank transfer</option><option value="cheque">Cheque</option></select></Field>
        <Field label="Reference / txn ID"><input className={inputCls} maxLength={100} value={ref} onChange={(e) => setRef(e.target.value)} /></Field>
        <Field label="Paid on (default today)"><input type="date" className={inputCls} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} /></Field>
      </div>
      <Field label="Note"><input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
    </Modal>
  );
}
