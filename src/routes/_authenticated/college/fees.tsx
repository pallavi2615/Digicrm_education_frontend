// College fees & payment management (/college/fees)
// Backend: /college/fee-structures*, /college/students/{id}/fee*, /college/fee-payments/{id}/receipt  (see lib/college-student-services.api.ts)
import { useEffect, useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Wallet, Plus, Pencil, Power, PowerOff, Receipt, BadgeIndianRupee, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Tabs, Loading, ErrorBox, Empty, StatCard, Pill, inputCls, btnPrimary, btnGhost, th } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { ScopeGate, ScopeSelects, StudentPicker, useCollegeScope } from "@/components/college/college-scope";
import { ACTIVE_PILL, AssignFeeModal, FeeStructureModal, PaymentModal, ReceiptModal, StatusPill } from "@/components/college/student-services-dialogs";
import { emptyNames, fmtDate, label, nameOf, type Names } from "@/components/college/application-utils";
import { collegeLookups2, collegeNames, type Option } from "@/lib/college-lookups";
import type { CollegeStudent } from "@/lib/college-student.api";
import { feeApi, inr, num, type FeePayment, type FeeStructure, type FeeSummary } from "@/lib/college-student-services.api";

export const Route = defineRoute("/_authenticated/college/fees")({
  head: () => ({ meta: [{ title: "Fees & Payments — DigiCRM" }] }),
  component: FeesPage,
});

type Tab = "structures" | "students";

function FeesPage() {
  const scope = useCollegeScope();
  const { collegeId } = scope;
  const [tab, setTab] = useState<Tab>("structures");

  const sessions = useLoad(() => (collegeId ? collegeLookups2.sessions(Number(collegeId)) : Promise.resolve([] as Option[])), [] as Option[], [collegeId]);
  const programs = useLoad(() => (collegeId ? collegeLookups2.programs(Number(collegeId)) : Promise.resolve([] as Option[])), [] as Option[], [collegeId]);
  const names = useLoad(
    async () => !collegeId ? emptyNames() : ({ ...emptyNames(), programs: await collegeNames.programs(Number(collegeId)), sessions: await collegeNames.sessions(Number(collegeId)) }),
    emptyNames() as Names, [collegeId],
  );

  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><Wallet className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>Fees &amp; Payments</h1>
          <p className="text-sm text-muted-foreground">Fee structures, fees assigned to students, payments and receipts</p>
        </div>
        <div className="flex flex-wrap items-center gap-2"><ScopeSelects scope={scope} /></div>
      </div>

      <ScopeGate scope={scope}>
        <Tabs<Tab> tabs={[{ key: "structures", label: "Fee structures" }, { key: "students", label: "Student fees & payments" }]} value={tab} onChange={setTab} />
        {tab === "structures"
          ? <StructuresTab collegeId={Number(collegeId)} sessions={sessions.data} programs={programs.data} names={names.data} />
          : <StudentFeesTab collegeId={Number(collegeId)} />}
      </ScopeGate>
    </div>
  );
}

// ───────── Fee structures ─────────
function StructuresTab({ collegeId, sessions, programs, names }: { collegeId: number; sessions: Option[]; programs: Option[]; names: Names }) {
  const [fSession, setFSession] = useState("");
  const [fProgram, setFProgram] = useState("");
  const [fActive, setFActive] = useState<"" | "true" | "false">("");
  useEffect(() => { setFSession(""); setFProgram(""); setFActive(""); }, [collegeId]);

  const list = useLoad(
    () => feeApi.listStructures({ college_id: collegeId, program_id: fProgram ? Number(fProgram) : "", academic_session_id: fSession ? Number(fSession) : "", is_active: fActive === "" ? "" : fActive === "true" }),
    [] as FeeStructure[], [collegeId, fSession, fProgram, fActive],
  );
  const [editing, setEditing] = useState<FeeStructure | "new" | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function toggle(s: FeeStructure) {
    setBusyId(s.id);
    try { await feeApi.updateStructure(s.id, { is_active: !s.is_active }); toast.success(s.is_active ? "Fee deactivated" : "Fee activated"); list.reload(); }
    catch (e: any) { toast.error(e.message); } finally { setBusyId(null); }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select className={inputCls + " !w-auto"} value={fSession} onChange={(e) => setFSession(e.target.value)}><option value="">All sessions</option>{sessions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        <select className={inputCls + " !w-auto"} value={fProgram} onChange={(e) => setFProgram(e.target.value)}><option value="">All programs</option>{programs.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        <select className={inputCls + " !w-auto"} value={fActive} onChange={(e) => setFActive(e.target.value as any)}><option value="">Active &amp; inactive</option><option value="true">Active</option><option value="false">Inactive</option></select>
        <button className={btnPrimary + " ml-auto"} onClick={() => setEditing("new")}><Plus className="h-4 w-4" />Add fee structure</button>
      </div>
      <p className="text-xs text-muted-foreground -mt-1">When a program / session filter is set, fees that apply to every program / session are shown as well.</p>

      {list.loading && !list.data.length ? <Loading /> : list.error ? <ErrorBox message={list.error} /> : !list.data.length ? <Empty text="No fee structures found" /> : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
          <table className="w-full">
            <thead className="border-b bg-muted/40"><tr>{["Code", "Fee", "Type", "Amount", "Frequency", "Program", "Session", "Due date", "Mandatory", "Status", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr></thead>
            <tbody className="divide-y">
              {list.data.map((s) => {
                const busy = busyId === s.id;
                return (
                  <tr key={s.id} className={"hover:bg-muted/30 " + (s.is_active ? "" : "opacity-60")}>
                    <td className="px-3 py-3 text-sm font-medium whitespace-nowrap">{s.fee_code}</td>
                    <td className="px-3 py-3 text-sm font-medium">{s.fee_name}</td>
                    <td className="px-3 py-3 text-sm text-muted-foreground">{label(s.fee_type)}</td>
                    <td className="px-3 py-3 text-sm font-semibold whitespace-nowrap">{inr(s.amount)}</td>
                    <td className="px-3 py-3 text-sm text-muted-foreground">{label(s.frequency)}</td>
                    <td className="px-3 py-3 text-sm text-muted-foreground">{nameOf(names.programs, s.program_id) || "All"}</td>
                    <td className="px-3 py-3 text-sm text-muted-foreground">{nameOf(names.sessions, s.academic_session_id) || "All"}</td>
                    <td className="px-3 py-3 text-sm text-muted-foreground whitespace-nowrap">{fmtDate(s.due_date) || "—"}</td>
                    <td className="px-3 py-3 text-sm">{s.is_mandatory ? "Yes" : "No"}</td>
                    <td className="px-3 py-3">{ACTIVE_PILL(s.is_active)}</td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-1">
                        {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground self-center" />}
                        <button title="Edit" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setEditing(s)}><Pencil className="h-4 w-4" /></button>
                        <button title={s.is_active ? "Deactivate" : "Activate"} disabled={busy} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-50" onClick={() => toggle(s)}>
                          {s.is_active ? <PowerOff className="h-4 w-4 text-red-600" /> : <Power className="h-4 w-4 text-emerald-600" />}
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
      {editing && <FeeStructureModal collegeId={collegeId} structure={editing === "new" ? null : editing} sessions={sessions} programs={programs} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
    </div>
  );
}

// ───────── Student fees & payments ─────────
function StudentFeesTab({ collegeId }: { collegeId: number }) {
  const [studentId, setStudentId] = useState("");
  const [student, setStudent] = useState<CollegeStudent | null>(null);
  useEffect(() => { setStudentId(""); setStudent(null); }, [collegeId]);
  const sid = studentId ? Number(studentId) : 0;

  const summary = useLoad(() => (sid ? feeApi.summary(sid) : Promise.resolve(null as FeeSummary | null)), null as FeeSummary | null, [sid]);
  const payments = useLoad(() => (sid ? feeApi.payments(sid) : Promise.resolve([] as FeePayment[])), [] as FeePayment[], [sid]);
  // every structure of the college → names for the assignment rows (inactive included); active + matching ones feed the "assign" dialog
  const structures = useLoad(() => feeApi.listStructures({ college_id: collegeId }), [] as FeeStructure[], [collegeId]);
  const structName = (id: number) => { const s = structures.data.find((x) => x.id === id); return s ? `${s.fee_name} (${s.fee_code})` : `Fee #${id}`; };
  const assignable = structures.data.filter((s) => s.is_active
    && (!s.program_id || s.program_id === student?.program_id)
    && (!s.academic_session_id || s.academic_session_id === student?.academic_session_id)
    && !summary.data?.fee_assignments.some((a) => a.fee_structure_id === s.id));

  const [assigning, setAssigning] = useState(false);
  const [paying, setPaying] = useState(false);
  const [receipt, setReceipt] = useState<number | null>(null);
  const refresh = () => { summary.reload(); payments.reload(); };
  const sm = summary.data;
  const balance = sm ? num(sm.balance) : 0;
  const studentLabel = student ? `${student.enrollment_number}${student.batch_name ? ` · ${student.batch_name}` : ""}` : "";

  return (
    <div className="space-y-4">
      <div className="max-w-xl"><StudentPicker collegeId={collegeId} value={studentId} onChange={(id, s) => { setStudentId(id); setStudent(s ?? null); }} label="Student" /></div>

      {!sid ? <p className="text-sm text-muted-foreground">Select a student to see their fees, balance and payment history.</p>
        : summary.loading && !sm ? <Loading /> : summary.error ? <ErrorBox message={summary.error} /> : sm && (
          <>
            <div className="grid gap-3 grid-cols-2 lg:grid-cols-6">
              <StatCard icon={<BadgeIndianRupee className="h-5 w-5" />} label="Total fee" value={inr(sm.total_fee)} tone="blue" />
              <StatCard icon={<BadgeIndianRupee className="h-5 w-5" />} label="Discount" value={inr(sm.discount_amount)} tone="amber" />
              <StatCard icon={<BadgeIndianRupee className="h-5 w-5" />} label="Scholarship" value={inr(sm.approved_scholarship)} tone="purple" />
              <StatCard icon={<BadgeIndianRupee className="h-5 w-5" />} label="Net fee" value={inr(sm.net_fee)} tone="blue" />
              <StatCard icon={<BadgeIndianRupee className="h-5 w-5" />} label="Paid" value={inr(sm.total_paid)} tone="green" />
              <StatCard icon={<BadgeIndianRupee className="h-5 w-5" />} label="Balance" value={inr(sm.balance)} tone={balance > 0 ? "red" : "green"} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold mr-auto">Assigned fees</h3>
              <button className={btnGhost} onClick={() => setAssigning(true)}><Plus className="h-4 w-4" />Assign fee</button>
              <button className={btnPrimary} onClick={() => setPaying(true)} disabled={!sm.fee_assignments.length || balance <= 0}><Receipt className="h-4 w-4" />Record payment</button>
            </div>
            {!sm.fee_assignments.length ? <Empty text="No fee assigned yet — assign a fee structure first" /> : (
              <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
                <table className="w-full">
                  <thead className="border-b bg-muted/40"><tr>{["Fee", "Amount", "Discount", "Net", "Due date", "Status", "Remarks"].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y">
                    {sm.fee_assignments.map((a) => (
                      <tr key={a.id}>
                        <td className="px-3 py-3 text-sm font-medium">{structName(a.fee_structure_id)}</td>
                        <td className="px-3 py-3 text-sm">{inr(a.amount)}</td>
                        <td className="px-3 py-3 text-sm">{inr(a.discount_amount)}</td>
                        <td className="px-3 py-3 text-sm font-semibold">{inr(num(a.amount) - num(a.discount_amount))}</td>
                        <td className="px-3 py-3 text-sm text-muted-foreground whitespace-nowrap">{fmtDate(a.due_date) || "—"}</td>
                        <td className="px-3 py-3"><StatusPill status={a.status ?? "pending"} /></td>
                        <td className="px-3 py-3 text-sm text-muted-foreground">{a.remarks || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <h3 className="font-semibold pt-2">Payment history</h3>
            {payments.loading && !payments.data.length ? <Loading /> : payments.error ? <ErrorBox message={payments.error} /> : !payments.data.length ? <Empty text="No payments recorded" /> : (
              <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
                <table className="w-full">
                  <thead className="border-b bg-muted/40"><tr>{["Receipt no.", "Paid on", "Amount", "Mode", "Reference", "Note", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y">
                    {payments.data.map((p) => (
                      <tr key={p.id} className="hover:bg-muted/30">
                        <td className="px-3 py-3 text-sm font-medium whitespace-nowrap">{p.receipt_number}</td>
                        <td className="px-3 py-3 text-sm text-muted-foreground whitespace-nowrap">{fmtDate(p.paid_on)}</td>
                        <td className="px-3 py-3 text-sm font-semibold text-emerald-600">{inr(p.amount)}</td>
                        <td className="px-3 py-3 text-sm">{p.mode ? <Pill tone="bg-blue-500/10 text-blue-600">{p.mode.toUpperCase()}</Pill> : "—"}</td>
                        <td className="px-3 py-3 text-sm text-muted-foreground">{p.reference || "—"}</td>
                        <td className="px-3 py-3 text-sm text-muted-foreground">{p.note || "—"}</td>
                        <td className="px-3 py-3"><div className="flex justify-end"><button title="View receipt" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setReceipt(p.id)}><Receipt className="h-4 w-4" /></button></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

      {assigning && sid > 0 && <AssignFeeModal studentId={sid} structures={assignable} onClose={() => setAssigning(false)} onSaved={() => { setAssigning(false); refresh(); }} />}
      {paying && sid > 0 && <PaymentModal studentId={sid} balance={balance} onClose={() => setPaying(false)} onSaved={(id) => { setPaying(false); refresh(); setReceipt(id); }} />}
      {receipt && <ReceiptModal paymentId={receipt} studentLabel={studentLabel} onClose={() => setReceipt(null)} />}
    </div>
  );
}
