// Enrolled Students — GET /enrolled (server-side batch/branch/course/fee_status/search), GET /enrolled/stats,
// POST /students/{id}/payments, POST /students/{id}/fee-reminder (the backend QUEUES the reminder).
import { useMemo, useState } from "react";
import { defineRoute, Link } from "@/lib/router-compat";
import { BellRing, GraduationCap, IndianRupee, AlertTriangle, Wallet, Search, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Card, StatCard, Pill, Loading, Empty, ErrorBox, inputCls, btnGhost, th, td } from "@/components/fintech/ui";
import { StudentPage, Avatar, FeeBar, Bar, attendanceTone, useLoad, useDebounced } from "@/components/student/ui";
import { PaymentDialog } from "@/components/student/payment-dialog";
import { studentApi, fmtCompact, fmtMoney, pct, BRANCHES, COURSES, type EnrolledStudent, type EnrolledStats, type FeeStatus } from "@/lib/student-api";
import { cn } from "@/lib/utils";

export const Route = defineRoute("/_authenticated/students/enrolled")({
  head: () => ({ meta: [{ title: "Enrolled Students — DigiCRM" }] }),
  component: EnrolledPage,
});

const EMPTY_STATS: EnrolledStats = { total_enrolled: 0, fee_total: 0, fee_collected: 0, fee_pending: 0, fee_cleared_students: 0, by_batch: [], by_course: [] };
const atRisk = (s: EnrolledStudent) => (s.attendance !== null && s.attendance < 75) || (s.fee.total > 0 && pct(s.fee.paid, s.fee.total) < 50);
const PAGE = 50;

function EnrolledPage() {
  const [batch, setBatch] = useState("");
  const [branch, setBranch] = useState("");
  const [course, setCourse] = useState("");
  const [feeStatus, setFeeStatus] = useState<FeeStatus | "">("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [onlyRisk, setOnlyRisk] = useState(false);
  const [sending, setSending] = useState<number | null>(null);
  const [paying, setPaying] = useState<EnrolledStudent | null>(null);
  const search = useDebounced(q);

  const { data: stats, reload: reloadStats } = useLoad(() => studentApi.enrolledStats(), EMPTY_STATS);
  const { data, loading, error, reload } = useLoad(
    () => studentApi.listEnrolled({ batch: batch === "Unassigned" ? "" : batch, branch, course, fee_status: feeStatus, search, limit: PAGE, offset: page * PAGE }),
    { students: [] as EnrolledStudent[], total: 0 }, [batch, branch, course, feeStatus, search, page],
  );
  const refresh = () => { reload(); reloadStats(); };

  const rows = useMemo(() => {
    let r = data.students;
    if (batch === "Unassigned") r = r.filter((s) => !s.batch);
    if (onlyRisk) r = r.filter(atRisk);
    return r;
  }, [data.students, batch, onlyRisk]);

  const avgAtt = useMemo(() => {
    const withAtt = data.students.filter((s) => s.attendance !== null);
    return withAtt.length ? Math.round(withAtt.reduce((a, s) => a + (s.attendance ?? 0), 0) / withAtt.length) : null;
  }, [data.students]);
  const riskCount = data.students.filter(atRisk).length;

  async function remind(s: EnrolledStudent) {
    setSending(s.id);
    try { const r = await studentApi.sendFeeReminder(s.id); toast.success(`Reminder queued for ${s.guardian_name || s.name} (pending ${fmtMoney(r.pending_amount)})`); }
    catch (e: any) { toast.error(e.message); } finally { setSending(null); }
  }
  const resetPage = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(0); };

  return (
    <StudentPage>
      <PageHeader title="Enrolled Students" subtitle="Batch health, attendance and fee status for enrolled students" />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<GraduationCap className="h-5 w-5" />} label="Enrolled students" value={stats.total_enrolled} hint={`${stats.by_batch.length} batches · ${stats.fee_cleared_students} fee cleared`} tone="blue" />
        <StatCard icon={<IndianRupee className="h-5 w-5" />} label="Fee collected" value={fmtCompact(stats.fee_collected)} hint={`of ${fmtCompact(stats.fee_total)}`} tone="green" />
        <StatCard icon={<Wallet className="h-5 w-5" />} label="Fee pending" value={fmtCompact(stats.fee_pending)} tone="purple" />
        <StatCard icon={<AlertTriangle className="h-5 w-5" />} label="Need attention (this view)" value={riskCount} hint={avgAtt !== null ? `Avg. attendance ${avgAtt}%` : "Low attendance or fee under 50%"} tone="red" />
      </div>

      {stats.by_batch.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {stats.by_batch.map((b) => {
            const active = batch === b.batch;
            return (
              <button key={b.batch} onClick={() => resetPage(setBatch)(active ? "" : b.batch)}
                className={cn("text-left rounded-xl border bg-card p-4 shadow-sm transition hover:border-primary/50", active && "border-primary ring-2 ring-primary/20")}>
                <p className="font-medium leading-tight">{b.batch}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{b.count} student{b.count > 1 ? "s" : ""}</p>
              </button>
            );
          })}
        </div>
      )}

      <Card>
        <div className="p-4 border-b flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input className={inputCls + " !pl-9"} placeholder="Name, phone or enrollment no." value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
          </div>
          <select className={inputCls + " !w-auto"} value={course} onChange={(e) => resetPage(setCourse)(e.target.value)}><option value="">All courses</option>{COURSES.map((c) => <option key={c.name}>{c.name}</option>)}</select>
          <select className={inputCls + " !w-auto"} value={branch} onChange={(e) => resetPage(setBranch)(e.target.value)}><option value="">All branches</option>{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select>
          <select className={inputCls + " !w-auto"} value={feeStatus} onChange={(e) => resetPage(setFeeStatus)(e.target.value as FeeStatus | "")}><option value="">Any fee status</option><option value="pending">Nothing paid</option><option value="partial">Partly paid</option><option value="cleared">Cleared</option></select>
          {batch && <button className="text-xs text-primary hover:underline" onClick={() => resetPage(setBatch)("")}>Clear batch: {batch}</button>}
          <label className="ml-auto flex items-center gap-2 text-sm cursor-pointer select-none">
            <input type="checkbox" className="h-4 w-4 accent-[var(--primary)]" checked={onlyRisk} onChange={(e) => setOnlyRisk(e.target.checked)} />
            Only students needing attention
          </label>
        </div>
        {error && <div className="p-4"><ErrorBox message={error} /></div>}

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/40">
              <tr>
                <th className={th}>Student</th><th className={th}>Course</th><th className={th}>Batch</th><th className={th}>Attendance</th>
                <th className={th}>Last score</th><th className={th}>Fee status</th><th className={th}>Health</th><th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const due = s.fee.pending;
                const lowAtt = s.attendance !== null && s.attendance < 75;
                const lowFee = s.fee.total > 0 && pct(s.fee.paid, s.fee.total) < 50;
                return (
                  <tr key={s.id} className="border-t hover:bg-muted/40">
                    <td className={td}>
                      <div className="flex items-center gap-3">
                        <Avatar name={s.name} />
                        <div>
                          <Link to="/students/$studentId" params={{ studentId: s.id }} className="font-medium leading-tight hover:underline">{s.name}</Link>
                          <p className="text-xs text-muted-foreground">{s.enrollment_number} · {s.phone}</p>
                        </div>
                      </div>
                    </td>
                    <td className={td}>{s.course}<p className="text-xs text-muted-foreground">{s.branch}</p></td>
                    <td className={td + " text-muted-foreground"}>{s.batch ?? "—"}</td>
                    <td className={td}>
                      {s.attendance === null ? <span className="text-muted-foreground">Not recorded</span> : (
                        <div className="w-24"><p className={cn("text-xs mb-1", lowAtt && "text-red-600 font-medium")}>{s.attendance}%</p><Bar value={s.attendance} tone={attendanceTone(s.attendance)} /></div>
                      )}
                    </td>
                    <td className={td + " text-muted-foreground"}>{s.last_score ?? "—"}</td>
                    <td className={td}>
                      <FeeBar paid={s.fee.paid} total={s.fee.total} />
                      <p className="text-[11px] text-muted-foreground mt-1">{s.fee.total <= 0 ? "Fee not set" : due > 0 ? `${fmtMoney(due)} due` : "Fully paid"}</p>
                    </td>
                    <td className={td}>
                      {s.enrollment_status === "completed" ? <Pill tone="bg-blue-500/10 text-blue-600">Completed</Pill>
                        : lowAtt || lowFee
                          ? <Pill tone="bg-red-500/10 text-red-600">{lowAtt && lowFee ? "Attendance & fee" : lowAtt ? "Low attendance" : "Fee overdue"}</Pill>
                          : <Pill tone="bg-emerald-500/10 text-emerald-600">On track</Pill>}
                    </td>
                    <td className={td}>
                      {due > 0 && (
                        <div className="flex gap-1.5">
                          <button className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => setPaying(s)}><Plus className="h-3.5 w-3.5" /> Payment</button>
                          <button className={btnGhost + " !h-8 !px-2.5 text-xs"} disabled={sending === s.id} onClick={() => remind(s)}><BellRing className="h-3.5 w-3.5" /> Remind</button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {loading && <Loading />}
          {!loading && rows.length === 0 && <Empty text={onlyRisk ? "Everyone here is on track 🎉" : "No enrolled students match these filters"} />}
        </div>
        {data.total > PAGE && (
          <div className="p-3 border-t flex items-center justify-end gap-2 text-sm">
            <span className="text-muted-foreground mr-2">Page {page + 1} of {Math.ceil(data.total / PAGE)}</span>
            <button className={btnGhost + " !h-8"} disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Prev</button>
            <button className={btnGhost + " !h-8"} disabled={(page + 1) * PAGE >= data.total} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        )}
      </Card>

      {paying && <PaymentDialog open studentId={paying.id} studentName={paying.name} pending={paying.fee.pending} onClose={() => setPaying(null)} onSaved={() => { setPaying(null); refresh(); }} />}
    </StudentPage>
  );
}
