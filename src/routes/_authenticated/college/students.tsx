// College students (/college/students)
// Backend: /college/students*  (see lib/college-student.api.ts)
import { useEffect, useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Building2, Users, Plus, Search, ChevronLeft, ChevronRight, Eye, Pencil, BookOpen, Repeat } from "lucide-react";
import { Notice, Loading, ErrorBox, Empty, inputCls, btnPrimary, btnGhost, th } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { useAuth } from "@/hooks/use-auth";
import { collegeApi, collegeLookups, type College, type StaffUser, type TenantOption } from "@/lib/college.api";
import {
  collegeStudentApi as api, studentIdentities, forgetStudentIdentity, studentName, STUDENT_STATUSES,
  type CollegeStudent, type StudentIdentity, type StudentStats,
} from "@/lib/college-student.api";
import { AcademicsModal, EditStudentModal, EnrollStudentModal, StudentDetailModal, StudentStatusModal, StudentStatusPill } from "@/components/college/student-dialogs";
import { emptyNames, label, nameOf, type Names } from "@/components/college/application-utils";
import { collegeNames } from "@/lib/college-lookups";

export const Route = defineRoute("/_authenticated/college/students")({
  head: () => ({ meta: [{ title: "College Students — DigiCRM" }] }),
  component: StudentsPage,
});

const PAGE_SIZE = 20;
const emptyStats: StudentStats = { total_students: 0, active: 0, inactive: 0, graduated: 0, alumni: 0, transferred: 0, dropped: 0 };
const STAT_TONE: Record<string, string> = { "": "text-foreground", active: "text-emerald-600", inactive: "text-slate-600", graduated: "text-blue-600", alumni: "text-violet-600", transferred: "text-amber-600", dropped: "text-red-600" };

function StudentsPage() {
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
  const [programId, setProgramId] = useState("");
  const [campusId, setCampusId] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => { const t = setTimeout(() => setSearch(searchInput.trim()), 300); return () => clearTimeout(t); }, [searchInput]);
  useEffect(() => { setPage(0); }, [collegeId, search, status, programId, campusId, sessionId]);
  useEffect(() => { setProgramId(""); setCampusId(""); setSessionId(""); }, [collegeId]);

  const list = useLoad(
    () => !collegeId ? Promise.resolve([] as CollegeStudent[]) : api.list({
      college_id: Number(collegeId), student_status: status, search,
      program_id: programId ? Number(programId) : "", campus_id: campusId ? Number(campusId) : "", academic_session_id: sessionId ? Number(sessionId) : "",
      skip: page * PAGE_SIZE, limit: PAGE_SIZE,
    }),
    [] as CollegeStudent[], [collegeId, status, search, programId, campusId, sessionId, page],
  );
  const stats = useLoad(() => (!collegeId ? Promise.resolve(emptyStats) : api.stats(Number(collegeId)).catch(() => emptyStats)), emptyStats, [collegeId]);

  // readable names: program / campus / session + each student's name
  const base = useLoad(
    async () => !collegeId ? emptyNames() : ({ ...emptyNames(), programs: await collegeNames.programs(Number(collegeId)), campuses: await collegeNames.campuses(Number(collegeId)), sessions: await collegeNames.sessions(Number(collegeId)) }),
    emptyNames() as Names, [collegeId],
  );
  const names = base.data;
  const who = useLoad(() => studentIdentities(list.data.map((s) => s.id)), new Map() as Map<number, StudentIdentity>, [list.data]);
  const nameFor = (s: CollegeStudent) => studentName(s, who.data);

  // dialogs
  const [enrolling, setEnrolling] = useState(false);
  const [detail, setDetail] = useState<CollegeStudent | null>(null);
  const [editing, setEditing] = useState<CollegeStudent | null>(null);
  const [academics, setAcademics] = useState<CollegeStudent | null>(null);
  const [changing, setChanging] = useState<CollegeStudent | null>(null);

  /** Re-fetch the list + counters and keep the open detail dialog in sync. */
  async function refresh(openId?: number) {
    const id = openId ?? detail?.id;
    if (id) forgetStudentIdentity(id);
    list.reload(); stats.reload();
    if (id && detail) { try { const fresh = (await api.list({ college_id: detail.college_id, search: detail.enrollment_number, limit: 5 })).find((s) => s.id === id); if (fresh) setDetail(fresh); } catch { /* ignore */ } }
  }

  const cards: { key: string; title: string; value: number }[] = [
    { key: "", title: "Total", value: stats.data.total_students },
    ...STUDENT_STATUSES.map((s) => ({ key: s, title: label(s), value: stats.data[s] })),
  ];
  const optList = (m: Map<number, string>) => Array.from(m.entries()).map(([id, name]) => ({ id, name }));

  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><Users className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>College Students</h1>
          <p className="text-sm text-muted-foreground">Enrolled students — academic details, status, documents and fee payments</p>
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
          <button className={btnPrimary} disabled={!collegeId} onClick={() => setEnrolling(true)}><Plus className="h-4 w-4" />Add student</button>
        </div>
      </div>

      {needsTenant ? <Notice tone="info">Select a tenant, then a college.</Notice>
        : colleges.loading && !colleges.data.length ? <Loading />
        : colleges.error ? <ErrorBox message={colleges.error} />
        : !colleges.data.length ? <Notice tone="info">No colleges yet — add a college first.</Notice>
        : !collegeId ? <Notice tone="info">Select a college.</Notice>
        : (
          <>
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 xl:grid-cols-7">
              {cards.map((c) => (
                <button key={c.title} onClick={() => setStatus(c.key)} className={"rounded-xl border bg-card shadow-sm px-4 py-3 text-left hover:bg-muted/30 transition " + (status === c.key ? "ring-2 ring-primary/40" : "")}>
                  <p className="text-xs text-muted-foreground">{c.title}</p>
                  <p className={"text-2xl font-bold " + (STAT_TONE[c.key] ?? "")}>{c.value}</p>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input className={inputCls + " !w-72 pl-9"} placeholder="Search name, email, phone, enrollment or roll no." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
              </div>
              <select className={inputCls + " !w-auto"} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All statuses</option>{STUDENT_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
              </select>
              <select className={inputCls + " !w-auto"} value={programId} onChange={(e) => setProgramId(e.target.value)}>
                <option value="">All programs</option>{optList(names.programs).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
              <select className={inputCls + " !w-auto"} value={campusId} onChange={(e) => setCampusId(e.target.value)}>
                <option value="">All campuses</option>{optList(names.campuses).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
              <select className={inputCls + " !w-auto"} value={sessionId} onChange={(e) => setSessionId(e.target.value)}>
                <option value="">All sessions</option>{optList(names.sessions).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </div>

            {list.loading && !list.data.length ? <Loading /> : list.error ? <ErrorBox message={list.error} /> : !list.data.length ? <Empty text="No students found" /> : (
              <>
                <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
                  <table className="w-full">
                    <thead className="border-b bg-muted/40">
                      <tr>{["Sr. No.", "Enrollment no.", "Student", "Roll / Batch / Section", "Program", "Campus", "Session", "Status", "Portal", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y">
                      {list.data.map((r, index) => {
                        const w = who.data.get(r.id);
                        return (
                          <tr key={r.id} className="hover:bg-muted/30">
                            <td className="px-3 py-3 text-sm font-medium"><button className="hover:underline" onClick={() => setDetail(r)}>{page * PAGE_SIZE + index + 1}</button></td>
                            <td className="px-3 py-3 text-sm font-medium whitespace-nowrap">{r.enrollment_number}</td>
                            <td className="px-3 py-3 text-sm">
                              <p className="font-medium">{nameFor(r)}</p>
                              {(w?.email || w?.phone) && <p className="text-xs text-muted-foreground">{[w.email, w.phone].filter(Boolean).join(" · ")}</p>}
                            </td>
                            <td className="px-3 py-3 text-sm text-muted-foreground">{[r.roll_number, r.batch_name, r.section].filter(Boolean).join(" / ") || "—"}</td>
                            <td className="px-3 py-3 text-sm text-muted-foreground">{nameOf(names.programs, r.program_id) || "—"}</td>
                            <td className="px-3 py-3 text-sm text-muted-foreground">{nameOf(names.campuses, r.campus_id) || "—"}</td>
                            <td className="px-3 py-3 text-sm text-muted-foreground">{nameOf(names.sessions, r.academic_session_id) || "—"}</td>
                            <td className="px-3 py-3"><StudentStatusPill status={r.student_status} /></td>
                            <td className="px-3 py-3 text-sm">{r.portal_access_enabled ? "Yes" : "No"}</td>
                            <td className="px-3 py-3">
                              <div className="flex justify-end gap-1">
                                <button title="View details" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setDetail(r)}><Eye className="h-4 w-4" /></button>
                                <button title="Edit" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setEditing(r)}><Pencil className="h-4 w-4" /></button>
                                <button title="Academic details" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setAcademics(r)}><BookOpen className="h-4 w-4" /></button>
                                <button title="Change status" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setChanging(r)}><Repeat className="h-4 w-4" /></button>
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

      {enrolling && collegeId && <EnrollStudentModal collegeId={Number(collegeId)} onClose={() => setEnrolling(false)} onSaved={() => { setEnrolling(false); refresh(); }} />}
      {editing && <EditStudentModal record={editing} studentName={nameFor(editing)} onClose={() => setEditing(null)} onSaved={() => { const id = editing.id; setEditing(null); refresh(id); }} />}
      {academics && <AcademicsModal record={academics} studentName={nameFor(academics)} onClose={() => setAcademics(null)} onSaved={() => { const id = academics.id; setAcademics(null); refresh(id); }} />}
      {changing && <StudentStatusModal record={changing} studentName={nameFor(changing)} onClose={() => setChanging(null)} onSaved={() => { const id = changing.id; setChanging(null); refresh(id); }} />}
      {detail && !editing && !academics && !changing && (
        <StudentDetailModal record={detail} names={names} users={users.data} onClose={() => setDetail(null)}
          onEdit={() => setEditing(detail)} onAcademics={() => setAcademics(detail)} onStatus={() => setChanging(detail)} />
      )}
    </div>
  );
}
