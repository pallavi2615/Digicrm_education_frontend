// College scholarship management (/college/scholarships)
// Backend: /college/scholarships*, /college/students/{id}/scholarships, /college/student-scholarships/{id}/decision  (see lib/college-student-services.api.ts)
import { useEffect, useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Award, Plus, Pencil, Power, PowerOff, Gavel, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Tabs, Loading, ErrorBox, Empty, inputCls, btnPrimary, btnGhost, th } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { ScopeGate, ScopeSelects, StudentPicker, useCollegeScope } from "@/components/college/college-scope";
import { ACTIVE_PILL, ApplyScholarshipModal, DecisionModal, ScholarshipModal, StatusPill, valueText } from "@/components/college/student-services-dialogs";
import { fmtDate, label } from "@/components/college/application-utils";
import type { CollegeStudent } from "@/lib/college-student.api";
import { inr, scholarshipApi, type Scholarship, type StudentScholarship } from "@/lib/college-student-services.api";

export const Route = defineRoute("/_authenticated/college/scholarships")({
  head: () => ({ meta: [{ title: "Scholarships — DigiCRM" }] }),
  component: ScholarshipsPage,
});

type Tab = "schemes" | "applications";

function ScholarshipsPage() {
  const scope = useCollegeScope();
  const [tab, setTab] = useState<Tab>("schemes");
  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><Award className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>Scholarships</h1>
          <p className="text-sm text-muted-foreground">Scholarship schemes, student applications and approvals</p>
        </div>
        <div className="flex flex-wrap items-center gap-2"><ScopeSelects scope={scope} /></div>
      </div>
      <ScopeGate scope={scope}>
        <Tabs<Tab> tabs={[{ key: "schemes", label: "Scholarship schemes" }, { key: "applications", label: "Student applications" }]} value={tab} onChange={setTab} />
        {tab === "schemes" ? <SchemesTab collegeId={Number(scope.collegeId)} /> : <ApplicationsTab collegeId={Number(scope.collegeId)} />}
      </ScopeGate>
    </div>
  );
}

// ───────── Schemes ─────────
function SchemesTab({ collegeId }: { collegeId: number }) {
  const [fActive, setFActive] = useState<"" | "true" | "false">("");
  useEffect(() => { setFActive(""); }, [collegeId]);
  const list = useLoad(() => scholarshipApi.list({ college_id: collegeId, is_active: fActive === "" ? "" : fActive === "true" }), [] as Scholarship[], [collegeId, fActive]);
  const [editing, setEditing] = useState<Scholarship | "new" | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function toggle(s: Scholarship) {
    setBusyId(s.id);
    try { await scholarshipApi.update(s.id, { is_active: !s.is_active }); toast.success(s.is_active ? "Scholarship deactivated" : "Scholarship activated"); list.reload(); }
    catch (e: any) { toast.error(e.message); } finally { setBusyId(null); }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select className={inputCls + " !w-auto"} value={fActive} onChange={(e) => setFActive(e.target.value as any)}><option value="">Active &amp; inactive</option><option value="true">Active</option><option value="false">Inactive</option></select>
        <button className={btnPrimary + " ml-auto"} onClick={() => setEditing("new")}><Plus className="h-4 w-4" />Add scholarship</button>
      </div>
      {list.loading && !list.data.length ? <Loading /> : list.error ? <ErrorBox message={list.error} /> : !list.data.length ? <Empty text="No scholarships found" /> : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
          <table className="w-full">
            <thead className="border-b bg-muted/40"><tr>{["Code", "Scholarship", "Type", "Value", "Eligibility", "Status", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr></thead>
            <tbody className="divide-y">
              {list.data.map((s) => {
                const busy = busyId === s.id;
                return (
                  <tr key={s.id} className={"hover:bg-muted/30 " + (s.is_active ? "" : "opacity-60")}>
                    <td className="px-3 py-3 text-sm font-medium whitespace-nowrap">{s.scholarship_code}</td>
                    <td className="px-3 py-3 text-sm"><p className="font-medium">{s.scholarship_name}</p>{s.description && <p className="text-xs text-muted-foreground line-clamp-1 max-w-xs">{s.description}</p>}</td>
                    <td className="px-3 py-3 text-sm text-muted-foreground">{label(s.scholarship_type)}</td>
                    <td className="px-3 py-3 text-sm font-semibold whitespace-nowrap">{valueText(s)}</td>
                    <td className="px-3 py-3 text-sm text-muted-foreground max-w-xs"><span className="line-clamp-2">{s.eligibility_criteria || "—"}</span></td>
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
      {editing && <ScholarshipModal collegeId={collegeId} scholarship={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
    </div>
  );
}

// ───────── Applications (per student) ─────────
function ApplicationsTab({ collegeId }: { collegeId: number }) {
  const [studentId, setStudentId] = useState("");
  const [student, setStudent] = useState<CollegeStudent | null>(null);
  useEffect(() => { setStudentId(""); setStudent(null); }, [collegeId]);
  const sid = studentId ? Number(studentId) : 0;

  const schemes = useLoad(() => scholarshipApi.list({ college_id: collegeId }), [] as Scholarship[], [collegeId]);
  const apps = useLoad(() => (sid ? scholarshipApi.forStudent(sid) : Promise.resolve([] as StudentScholarship[])), [] as StudentScholarship[], [sid]);
  const scheme = (id: number) => schemes.data.find((s) => s.id === id);
  const applicable = schemes.data.filter((s) => s.is_active && !apps.data.some((a) => a.scholarship_id === s.id));
  const approvedTotal = apps.data.filter((a) => a.status === "approved").reduce((n, a) => n + Number(a.approved_amount ?? 0), 0);

  const [applying, setApplying] = useState(false);
  const [deciding, setDeciding] = useState<StudentScholarship | null>(null);
  const studentLabel = student ? `${student.enrollment_number}${student.batch_name ? ` · ${student.batch_name}` : ""}` : `Student #${sid}`;

  return (
    <div className="space-y-4">
      <div className="max-w-xl"><StudentPicker collegeId={collegeId} value={studentId} onChange={(id, s) => { setStudentId(id); setStudent(s ?? null); }} label="Student" /></div>

      {!sid ? <p className="text-sm text-muted-foreground">Select a student to see and manage their scholarship applications.</p> : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold mr-auto">Applications{apps.data.length > 0 && <span className="ml-2 text-sm font-normal text-muted-foreground">Approved total: <b className="text-emerald-600">{inr(approvedTotal)}</b></span>}</h3>
            <button className={btnPrimary} onClick={() => setApplying(true)}><Plus className="h-4 w-4" />Apply scholarship</button>
          </div>
          {apps.loading && !apps.data.length ? <Loading /> : apps.error ? <ErrorBox message={apps.error} /> : !apps.data.length ? <Empty text="No scholarship applications for this student" /> : (
            <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
              <table className="w-full">
                <thead className="border-b bg-muted/40"><tr>{["Scholarship", "Requested", "Approved", "Status", "Application note", "Decision", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr></thead>
                <tbody className="divide-y">
                  {apps.data.map((a) => {
                    const s = scheme(a.scholarship_id);
                    return (
                      <tr key={a.id} className="hover:bg-muted/30">
                        <td className="px-3 py-3 text-sm"><p className="font-medium">{s ? s.scholarship_name : `Scholarship #${a.scholarship_id}`}</p>{s && <p className="text-xs text-muted-foreground">{s.scholarship_code} · {valueText(s)}</p>}</td>
                        <td className="px-3 py-3 text-sm">{a.requested_amount != null ? inr(a.requested_amount) : "—"}</td>
                        <td className="px-3 py-3 text-sm font-semibold">{a.status === "approved" ? inr(a.approved_amount) : "—"}</td>
                        <td className="px-3 py-3"><StatusPill status={a.status} /></td>
                        <td className="px-3 py-3 text-sm text-muted-foreground max-w-xs"><span className="line-clamp-2">{a.application_note || "—"}</span></td>
                        <td className="px-3 py-3 text-sm text-muted-foreground max-w-xs">{a.decided_at ? <><span className="block">{fmtDate(a.decided_at)}</span><span className="line-clamp-1 text-xs">{a.decision_note}</span></> : "—"}</td>
                        <td className="px-3 py-3">
                          <div className="flex justify-end">
                            {a.status === "pending" && <button className={btnGhost + " !h-8"} onClick={() => setDeciding(a)}><Gavel className="h-4 w-4" />Decide</button>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {applying && sid > 0 && <ApplyScholarshipModal studentId={sid} scholarships={applicable} onClose={() => setApplying(false)} onSaved={() => { setApplying(false); apps.reload(); }} />}
      {deciding && <DecisionModal record={deciding} scholarship={scheme(deciding.scholarship_id)} studentLabel={studentLabel} onClose={() => setDeciding(null)} onSaved={() => { setDeciding(null); apps.reload(); }} />}
    </div>
  );
}
