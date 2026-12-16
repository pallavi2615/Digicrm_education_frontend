// College admissions (/college/admissions)
// Backend: /college/admissions*  (see lib/college-admission.api.ts)
import { useEffect, useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Building2, GraduationCap, Plus, Search, ChevronLeft, ChevronRight, Eye, Pencil, CheckCircle2, XCircle } from "lucide-react";
import { Notice, Loading, ErrorBox, Empty, inputCls, btnPrimary, btnGhost, th } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { useAuth } from "@/hooks/use-auth";
import { collegeApi, collegeLookups, type College, type StaffUser, type TenantOption } from "@/lib/college.api";
import { collegeAdmissionApi as api, admissionStudents, studentLabel, ADMISSION_STATUSES, NEXT_STATUSES, type AdmissionStats, type AdmissionStudent, type CollegeAdmission } from "@/lib/college-admission.api";
import { AdmissionDetailModal, AdmissionStatusModal, AdmissionStatusPill, AdmitModal, EditAdmissionModal } from "@/components/college/admission-dialogs";
import { fmtDate, label, nameOf } from "@/components/college/application-utils";
import { collegeNames } from "@/lib/college-lookups";

export const Route = defineRoute("/_authenticated/college/admissions")({
  head: () => ({ meta: [{ title: "College Admissions — DigiCRM" }] }),
  component: AdmissionsPage,
});

const PAGE_SIZE = 20;
const emptyStats: AdmissionStats = { total_admissions: 0, provisional: 0, confirmed: 0, cancelled: 0 };

function AdmissionsPage() {
  const { isSuperAdmin } = useAuth();
  const params = new URLSearchParams(window.location.search);

  // tenant (super admin) → college
  const tenants = useLoad(() => (isSuperAdmin ? collegeLookups.tenants() : Promise.resolve([] as TenantOption[])), [] as TenantOption[], [isSuperAdmin]);
  const [tenantId, setTenantId] = useState("");
  const needsTenant = isSuperAdmin && !tenantId;
  const colleges = useLoad(
    () => (needsTenant ? Promise.resolve([] as College[]) : collegeApi.list({ tenant_id: isSuperAdmin ? Number(tenantId) : "" })),
    [] as College[], [tenantId, isSuperAdmin],
  );
  const [collegeId, setCollegeId] = useState(params.get("college_id") ?? "");
  useEffect(() => {
    if (!colleges.data.length) return;
    if (!collegeId || !colleges.data.some((c) => String(c.id) === collegeId)) setCollegeId(String(colleges.data[0].id));
  }, [colleges.data, collegeId]);

  const users = useLoad(() => collegeLookups.users().catch(() => [] as StaffUser[]), [] as StaffUser[]);

  // filters + paging
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => { const t = setTimeout(() => setSearch(searchInput.trim()), 300); return () => clearTimeout(t); }, [searchInput]);
  useEffect(() => { setPage(0); }, [collegeId, search, status]);

  const list = useLoad(
    () => !collegeId ? Promise.resolve([] as CollegeAdmission[]) : api.list({ college_id: Number(collegeId), admission_status: status, search, skip: page * PAGE_SIZE, limit: PAGE_SIZE }),
    [] as CollegeAdmission[], [collegeId, status, search, page],
  );
  const stats = useLoad(() => (!collegeId ? Promise.resolve(emptyStats) : api.stats(Number(collegeId)).catch(() => emptyStats)), emptyStats, [collegeId]);

  // readable names: program / campus + the student behind each admission
  const base = useLoad(
    async () => !collegeId ? { programs: new Map<number, string>(), campuses: new Map<number, string>() }
      : { programs: await collegeNames.programs(Number(collegeId)), campuses: await collegeNames.campuses(Number(collegeId)) },
    { programs: new Map<number, string>(), campuses: new Map<number, string>() }, [collegeId],
  );
  const students = useLoad(() => admissionStudents(list.data.map((a) => a.college_application_id)), new Map() as Map<number, AdmissionStudent>, [list.data]);
  const nameFor = (a: CollegeAdmission) => studentLabel(students.data.get(a.college_application_id), a.college_application_id);

  // dialogs
  const [admitting, setAdmitting] = useState(false);
  const [detail, setDetail] = useState<CollegeAdmission | null>(null);
  const [editing, setEditing] = useState<CollegeAdmission | null>(null);
  const [changing, setChanging] = useState<{ record: CollegeAdmission; target: "confirmed" | "cancelled" } | null>(null);

  /** Re-fetch the list + counters and keep the open detail dialog in sync. */
  async function refresh(openId?: number) {
    list.reload(); stats.reload();
    const id = openId ?? detail?.id;
    if (id && detail) { try { setDetail(await api.get(id)); } catch { /* removed */ } }
  }

  const cards: { key: string; title: string; value: number; tone: string }[] = [
    { key: "", title: "Total", value: stats.data.total_admissions, tone: "text-foreground" },
    { key: "provisional", title: "Provisional", value: stats.data.provisional, tone: "text-amber-600" },
    { key: "confirmed", title: "Confirmed", value: stats.data.confirmed, tone: "text-emerald-600" },
    { key: "cancelled", title: "Cancelled", value: stats.data.cancelled, tone: "text-red-600" },
  ];

  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><GraduationCap className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>College Admissions</h1>
          <p className="text-sm text-muted-foreground">Admit approved applications, then confirm or cancel the admission</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <select className={inputCls + " !w-auto"} value={tenantId} onChange={(e) => { setTenantId(e.target.value); setCollegeId(""); }} aria-label="Tenant">
              <option value="">{tenants.loading ? "Loading tenants…" : "Select tenant"}</option>
              {tenants.data.map((t) => <option key={t.id} value={t.id}>{t.name}{t.subdomain ? ` (${t.subdomain})` : ""}</option>)}
            </select>
          )}
          {!needsTenant && colleges.data.length > 0 && (
            <div className="relative">
              <Building2 className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-primary pointer-events-none" />
              <select className={inputCls + " !w-auto pl-9 min-w-56"} value={collegeId} onChange={(e) => setCollegeId(e.target.value)} aria-label="College">
                {!collegeId && <option value="">Select a college</option>}
                {colleges.data.map((c) => <option key={c.id} value={c.id}>{c.institution_name}</option>)}
              </select>
            </div>
          )}
          <button className={btnPrimary} disabled={!collegeId} onClick={() => setAdmitting(true)}><Plus className="h-4 w-4" />Admit student</button>
        </div>
      </div>

      {needsTenant ? <Notice tone="info">Select a tenant, then a college.</Notice>
        : colleges.loading && !colleges.data.length ? <Loading />
        : colleges.error ? <ErrorBox message={colleges.error} />
        : !colleges.data.length ? <Notice tone="info">No colleges yet — add a college first.</Notice>
        : !collegeId ? <Notice tone="info">Select a college.</Notice>
        : (
          <>
            <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
              {cards.map((c) => (
                <button key={c.title} onClick={() => setStatus(c.key)} className={"rounded-xl border bg-card shadow-sm px-4 py-3 text-left hover:bg-muted/30 transition " + (status === c.key ? "ring-2 ring-primary/40" : "")}>
                  <p className="text-xs text-muted-foreground">{c.title}</p>
                  <p className={"text-2xl font-bold " + c.tone}>{c.value}</p>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input className={inputCls + " !w-64 pl-9"} placeholder="Search admission number" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
              </div>
              <select className={inputCls + " !w-auto"} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All statuses</option>{ADMISSION_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
              </select>
            </div>

            {list.loading && !list.data.length ? <Loading /> : list.error ? <ErrorBox message={list.error} /> : !list.data.length ? <Empty text="No admissions found" /> : (
              <>
                <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
                  <table className="w-full">
                    <thead className="border-b bg-muted/40">
                      <tr>{["Sr. No.", "Admission no.", "Student", "Program", "Campus", "Joining date", "Status", "Created", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y">
                      {list.data.map((r, index) => {
                        const s = students.data.get(r.college_application_id);
                        const next = NEXT_STATUSES[r.admission_status] ?? [];
                        return (
                          <tr key={r.id} className="hover:bg-muted/30">
                            <td className="px-3 py-3 text-sm font-medium"><button className="hover:underline" onClick={() => setDetail(r)}>{page * PAGE_SIZE + index + 1}</button></td>
                            <td className="px-3 py-3 text-sm font-medium whitespace-nowrap">{r.admission_number}</td>
                            <td className="px-3 py-3 text-sm">
                              <p className="font-medium">{nameFor(r)}</p>
                              {s?.number && <p className="text-xs text-muted-foreground">{s.number}</p>}
                            </td>
                            <td className="px-3 py-3 text-sm text-muted-foreground">{nameOf(base.data.programs, s?.programId) || "—"}</td>
                            <td className="px-3 py-3 text-sm text-muted-foreground">{nameOf(base.data.campuses, s?.campusId) || "—"}</td>
                            <td className="px-3 py-3 text-sm text-muted-foreground whitespace-nowrap">{r.joining_date ? new Date(r.joining_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}</td>
                            <td className="px-3 py-3"><AdmissionStatusPill status={r.admission_status} /></td>
                            <td className="px-3 py-3 text-sm text-muted-foreground whitespace-nowrap">{fmtDate(r.created_at)}</td>
                            <td className="px-3 py-3">
                              <div className="flex justify-end gap-1">
                                <button title="View details" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setDetail(r)}><Eye className="h-4 w-4" /></button>
                                <button title="Edit" disabled={r.admission_status !== "provisional"} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-40" onClick={() => setEditing(r)}><Pencil className="h-4 w-4" /></button>
                                <button title="Confirm" disabled={!next.includes("confirmed")} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-40" onClick={() => setChanging({ record: r, target: "confirmed" })}><CheckCircle2 className="h-4 w-4" /></button>
                                <button title="Cancel" disabled={!next.includes("cancelled")} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-40" onClick={() => setChanging({ record: r, target: "cancelled" })}><XCircle className="h-4 w-4" /></button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>Showing {page * PAGE_SIZE + 1}–{page * PAGE_SIZE + list.data.length}</span>
                  <div className="flex gap-2">
                    <button className={btnGhost} disabled={page === 0} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" />Previous</button>
                    <button className={btnGhost} disabled={list.data.length < PAGE_SIZE} onClick={() => setPage((p) => p + 1)}>Next<ChevronRight className="h-4 w-4" /></button>
                  </div>
                </div>
              </>
            )}
          </>
        )}

      {admitting && collegeId && <AdmitModal collegeId={Number(collegeId)} programs={base.data.programs} onClose={() => setAdmitting(false)} onSaved={() => { setAdmitting(false); refresh(); }} />}
      {editing && <EditAdmissionModal record={editing} studentName={nameFor(editing)} onClose={() => setEditing(null)} onSaved={() => { const id = editing.id; setEditing(null); refresh(id); }} />}
      {changing && <AdmissionStatusModal record={changing.record} target={changing.target} studentName={nameFor(changing.record)} onClose={() => setChanging(null)} onSaved={() => { const id = changing.record.id; setChanging(null); refresh(id); }} />}
      {detail && !editing && !changing && (
        <AdmissionDetailModal record={detail} student={students.data.get(detail.college_application_id)} studentName={nameFor(detail)}
          programName={nameOf(base.data.programs, students.data.get(detail.college_application_id)?.programId)}
          campusName={nameOf(base.data.campuses, students.data.get(detail.college_application_id)?.campusId)}
          users={users.data} onClose={() => setDetail(null)} onEdit={() => setEditing(detail)} onStatus={(t) => setChanging({ record: detail, target: t })} />
      )}
    </div>
  );
}