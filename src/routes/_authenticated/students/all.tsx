// All Students — server-side filters/search/pagination (GET /students) + dashboard cards (GET /overview).
import { useState } from "react";
import { defineRoute, Link, useNavigate } from "@/lib/router-compat";
import { Search, UserPlus, Upload, Users, GraduationCap, IndianRupee, Wallet, ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader, Card, StatCard, Tabs, Loading, Empty, ErrorBox, inputCls, btnPrimary, btnGhost, th, td } from "@/components/fintech/ui";
import { StudentPage, Avatar, StudentStageBadge, FeeBar, useLoad, useDebounced } from "@/components/student/ui";
import { AddStudentDialog } from "@/components/student/add-student-dialog";
import { StudentCsvImportDialog } from "@/components/student/student-csv-import-dialog";
import { studentApi, fmtCompact, fmtDate, COURSES, BRANCHES, COUNSELLORS, type Student, type StudentStage, type Overview } from "@/lib/student-api";

export const Route = defineRoute("/_authenticated/students/all")({
  head: () => ({ meta: [{ title: "All Students — DigiCRM" }] }),
  component: StudentsPage,
});

const PAGE = 50;
type StageTab = "" | StudentStage;
const EMPTY_OVERVIEW: Overview = {
  total_students: 0, by_stage: { lead: 0, counselling: 0, applied: 0, enrolled: 0, dropped: 0 },
  applications_by_status: {}, enrolled_fees: { total: 0, collected: 0, pending: 0 }, followups_due: 0,
};

function StudentsPage() {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<StageTab>("");
  const [course, setCourse] = useState("");
  const [branch, setBranch] = useState("");
  const [counsellor, setCounsellor] = useState("");
  const [page, setPage] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const search = useDebounced(q);

  const { data: ov, reload: reloadOv } = useLoad(() => studentApi.overview(), EMPTY_OVERVIEW);
  const { data, loading, error, reload } = useLoad(
    () => studentApi.listStudents({ stage, search, course, branch, counsellor, limit: PAGE, offset: page * PAGE }),
    { students: [] as Student[], total: 0 },
    [stage, search, course, branch, counsellor, page],
  );

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(0); };
  const tabs: { key: StageTab; label: string }[] = [
    { key: "", label: `All (${ov.total_students})` },
    { key: "lead", label: `New lead (${ov.by_stage.lead})` },
    { key: "counselling", label: `Counselling (${ov.by_stage.counselling})` },
    { key: "applied", label: `Applied (${ov.by_stage.applied})` },
    { key: "enrolled", label: `Enrolled (${ov.by_stage.enrolled})` },
    { key: "dropped", label: `Dropped (${ov.by_stage.dropped})` },
  ];
  const pages = Math.max(1, Math.ceil(data.total / PAGE));

  return (
    <StudentPage>
      <PageHeader
        title="All Students"
        subtitle="Every lead, applicant and enrolled student in one place"
        actions={<>
          <button type="button" className={btnGhost} onClick={() => setImportOpen(true)}><Upload className="h-4 w-4" /> Import CSV</button>
          <button type="button" className={btnPrimary} onClick={() => setAddOpen(true)}><UserPlus className="h-4 w-4" /> Add Student</button>
        </>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<Users className="h-5 w-5" />} label="Total students" value={ov.total_students} hint={`${ov.by_stage.lead} new leads`} tone="blue" />
        <StatCard icon={<GraduationCap className="h-5 w-5" />} label="Enrolled" value={ov.by_stage.enrolled} hint={`${ov.total_students ? Math.round((ov.by_stage.enrolled / ov.total_students) * 100) : 0}% of all records`} tone="green" />
        <StatCard icon={<IndianRupee className="h-5 w-5" />} label="Fee collected (enrolled)" value={fmtCompact(ov.enrolled_fees.collected)} tone="purple" />
        <StatCard icon={<Wallet className="h-5 w-5" />} label="Fee pending (enrolled)" value={fmtCompact(ov.enrolled_fees.pending)} hint={ov.followups_due ? `${ov.followups_due} follow-ups due` : undefined} tone="orange" />
      </div>

      <Card>
        <div className="px-4 pt-2 overflow-x-auto"><Tabs tabs={tabs} value={stage} onChange={reset(setStage)} /></div>
        <div className="p-4 border-b flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input className={inputCls + " !pl-9"} placeholder="Search name, phone, email or student no." value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
          </div>
          <select className={inputCls + " !w-auto"} value={course} onChange={(e) => reset(setCourse)(e.target.value)}><option value="">All courses</option>{COURSES.map((c) => <option key={c.name}>{c.name}</option>)}</select>
          <select className={inputCls + " !w-auto"} value={branch} onChange={(e) => reset(setBranch)(e.target.value)}><option value="">All branches</option>{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select>
          <select className={inputCls + " !w-auto"} value={counsellor} onChange={(e) => reset(setCounsellor)(e.target.value)}><option value="">All counsellors</option>{COUNSELLORS.map((c) => <option key={c}>{c}</option>)}</select>
          <span className="ml-auto text-xs text-muted-foreground">{data.total} result{data.total === 1 ? "" : "s"}</span>
        </div>

        {error && <div className="p-4"><ErrorBox message={error} /></div>}

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/40">
              <tr>
                <th className={th}>Student</th><th className={th}>Course</th><th className={th}>Batch</th><th className={th}>Counsellor</th>
                <th className={th}>Stage</th><th className={th}>Fee</th><th className={th}>Added</th>
              </tr>
            </thead>
            <tbody>
              {data.students.map((r) => (
                <tr key={r.id} className="border-t hover:bg-muted/40 cursor-pointer" onClick={() => nav({ to: "/students/$studentId", params: { studentId: r.id } })}>
                  <td className={td}>
                    <div className="flex items-center gap-3">
                      <Avatar name={r.name} />
                      <div>
                        <Link to="/students/$studentId" params={{ studentId: r.id }} onClick={(e: any) => e.stopPropagation()} className="font-medium leading-tight hover:underline">{r.name}</Link>
                        <p className="text-xs text-muted-foreground">{r.student_number} · {r.phone}{r.city ? ` · ${r.city}` : ""}</p>
                      </div>
                    </div>
                  </td>
                  <td className={td}>{r.course || "—"}{r.branch && <p className="text-xs text-muted-foreground">{r.branch}</p>}</td>
                  <td className={td + " text-muted-foreground"}>{r.batch ?? "—"}</td>
                  <td className={td + " text-muted-foreground"}>{r.counsellor || "—"}</td>
                  <td className={td}><StudentStageBadge stage={r.stage} /></td>
                  <td className={td}>
                    {r.fee_total > 0 ? <FeeBar paid={r.fee_paid} total={r.fee_total} /> : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className={td + " text-muted-foreground"}>{fmtDate(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && <Loading />}
          {!loading && data.students.length === 0 && <Empty text="No students match these filters" />}
        </div>

        {data.total > PAGE && (
          <div className="p-3 border-t flex items-center justify-end gap-2 text-sm">
            <span className="text-muted-foreground mr-2">Page {page + 1} of {pages}</span>
            <button className={btnGhost + " !h-8"} disabled={page === 0} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" /></button>
            <button className={btnGhost + " !h-8"} disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}><ChevronRight className="h-4 w-4" /></button>
          </div>
        )}
      </Card>

      <StudentCsvImportDialog open={importOpen} onClose={() => setImportOpen(false)} onImported={() => { setPage(0); reload(); reloadOv(); }} />
      <AddStudentDialog open={addOpen} onClose={() => setAddOpen(false)} onRegistered={() => { reload(); reloadOv(); }} />
    </StudentPage>
  );
}
