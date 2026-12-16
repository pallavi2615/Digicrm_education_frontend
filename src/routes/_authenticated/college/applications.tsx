// College applications — review queue (/college/applications)
// Backend: /college/applications*  (see lib/college-application.api.ts)
import { useEffect, useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Building2, ClipboardList, Plus, Search, ChevronLeft, ChevronRight, Eye, UserCheck, ClipboardCheck, Pencil } from "lucide-react";
import { Notice, Loading, ErrorBox, Empty, inputCls, btnPrimary, btnGhost, th } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { useAuth } from "@/hooks/use-auth";
import { collegeApi, collegeLookups, type College, type StaffUser, type TenantOption } from "@/lib/college.api";
import { collegeApplicationApi as api, APPLICATION_PRIORITIES, APPLICATION_SOURCES, REVIEW_STATUSES, isFinalStatus, type CollegeApplication } from "@/lib/college-application.api";
import { ApplicationFormModal, AssignModal, DetailModal, PriorityPill, ReviewModal, StatusPill, fmtDate, label, userName } from "@/components/college/application-dialogs";
import { appText, emptyNames, nameOf, type Names } from "@/components/college/application-utils";
import { collegeNames, studentAppInfo } from "@/lib/college-lookups";

export const Route = defineRoute("/_authenticated/college/applications")({
  head: () => ({ meta: [{ title: "College Applications — DigiCRM" }] }),
  component: ApplicationsPage,
});

const PAGE_SIZE = 20;

function ApplicationsPage() {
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

  // staff names for "assigned to" + the assign dialog
  const users = useLoad(() => collegeLookups.users().catch(() => [] as StaffUser[]), [] as StaffUser[]);

  // filters + paging
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [source, setSource] = useState("");
  const [mine, setMine] = useState(false);
  const [page, setPage] = useState(0);
  useEffect(() => { const t = setTimeout(() => setSearch(searchInput.trim()), 300); return () => clearTimeout(t); }, [searchInput]);
  useEffect(() => { setPage(0); }, [collegeId, search, status, priority, source, mine]);

  const me = (() => { try { return Number(JSON.parse(localStorage.getItem("user") || "null")?.id) || undefined; } catch { return undefined; } })();

  const list = useLoad(
    () => !collegeId ? Promise.resolve([] as CollegeApplication[]) : api.list({
      college_id: Number(collegeId), review_status: status, priority, source, search,
      assigned_to: mine && me ? me : "", skip: page * PAGE_SIZE, limit: PAGE_SIZE,
    }),
    [] as CollegeApplication[], [collegeId, status, priority, source, search, mine, page],
  );
  console.log("applications list", list.data, list.loading, list.error);

  // readable names for the ids in the table (program / campus / session of this college + student application numbers)
  const base = useLoad(
    async () => !collegeId ? emptyNames() : ({ ...emptyNames(), programs: await collegeNames.programs(Number(collegeId)), campuses: await collegeNames.campuses(Number(collegeId)), sessions: await collegeNames.sessions(Number(collegeId)) }),
    emptyNames() as Names, [collegeId],
  );
  const apps = useLoad(() => studentAppInfo(list.data.map((r) => r.application_id)), new Map() as Names["apps"], [list.data]);
  const names: Names = { ...base.data, apps: apps.data };

  // dialogs
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<CollegeApplication | null>(null);
  const [detail, setDetail] = useState<CollegeApplication | null>(null);
  const [assigning, setAssigning] = useState<CollegeApplication | null>(null);
  const [reviewing, setReviewing] = useState<CollegeApplication | null>(null);

  /** Re-fetch the list and keep the open detail dialog in sync. */
  async function refresh(openId?: number) {
    list.reload();
    const id = openId ?? detail?.id;
    if (id && detail) { try { setDetail(await api.get(id)); } catch { /* closed/removed */ } }
  }

  return (
    <div className="p-6 space-y-5">
      {/* header — same look as the Modules page */}
      <div className="flex flex-wrap items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><ClipboardList className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>College Applications</h1>
          <p className="text-sm text-muted-foreground">Review queue — assign, review, approve or reject student applications</p>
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
          <button className={btnPrimary} disabled={!collegeId} onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Add application</button>
        </div>
      </div>

      {needsTenant ? <Notice tone="info">Select a tenant, then a college.</Notice>
        : colleges.loading && !colleges.data.length ? <Loading />
        : colleges.error ? <ErrorBox message={colleges.error} />
        : !colleges.data.length ? <Notice tone="info">No colleges yet — add a college first.</Notice>
        : !collegeId ? <Notice tone="info">Select a college.</Notice>
        : (
          <>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input className={inputCls + " !w-64 pl-9"} placeholder="Search application number" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
              </div>
              <select className={inputCls + " !w-auto"} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All statuses</option>{REVIEW_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
              </select>
              <select className={inputCls + " !w-auto"} value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="">All priorities</option>{APPLICATION_PRIORITIES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
              </select>
              <select className={inputCls + " !w-auto"} value={source} onChange={(e) => setSource(e.target.value)}>
                <option value="">All sources</option>{APPLICATION_SOURCES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
              </select>
              {me && <label className="inline-flex items-center gap-2 text-sm px-2"><input type="checkbox" className="h-4 w-4" checked={mine} onChange={(e) => setMine(e.target.checked)} />Assigned to me</label>}
            </div>

            {list.loading && !list.data.length ? <Loading /> : list.error ? <ErrorBox message={list.error} /> : !list.data.length ? <Empty text="No applications found" /> : (
              <>
                <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
                  <table className="w-full">
                    <thead className="border-b bg-muted/40">
                      <tr>{["Sr. No.", "Student application", "Program", "Campus", "Source", "Priority", "Status", "Assigned to", "Created", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y">
                      {list.data.map((r,index) => (
                        <tr key={r.id} className="hover:bg-muted/30">
                          <td className="px-3 py-3 text-sm font-medium"><button className="hover:underline" onClick={() => setDetail(r)}>{index + 1}</button></td>
                          <td className="px-3 py-3 text-sm">
                            <p className="font-medium">{appText(names, r.application_id)}</p>
                            {/* {names.apps.get(r.application_id)?.course && <p className="text-xs text-muted-foreground">{names.apps.get(r.application_id)!.course}</p>} */}
                          </td>
                          <td className="px-3 py-3 text-sm text-muted-foreground">{nameOf(names.programs, r.program_id) || "—"}</td>
                          <td className="px-3 py-3 text-sm text-muted-foreground">{nameOf(names.campuses, r.campus_id) || "—"}</td>
                          <td className="px-3 py-3 text-sm">{label(r.source)}</td>
                          <td className="px-3 py-3"><PriorityPill priority={r.priority} /></td>
                          <td className="px-3 py-3"><StatusPill status={r.review_status} /></td>
                          <td className="px-3 py-3 text-sm text-muted-foreground">{userName(users.data, r.assigned_to)}</td>
                          <td className="px-3 py-3 text-sm text-muted-foreground whitespace-nowrap">{fmtDate(r.created_at)}</td>
                          <td className="px-3 py-3">
                            <div className="flex justify-end gap-1">
                              <button title="View details" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setDetail(r)}><Eye className="h-4 w-4" /></button>
                              <button title="Edit" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setEditing(r)}><Pencil className="h-4 w-4" /></button>
                              <button title="Assign" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setAssigning(r)}><UserCheck className="h-4 w-4" /></button>
                              <button title={isFinalStatus(r.review_status) ? "Already final" : "Review"} disabled={isFinalStatus(r.review_status)} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-40" onClick={() => setReviewing(r)}><ClipboardCheck className="h-4 w-4" /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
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

      {adding && collegeId && <ApplicationFormModal collegeId={Number(collegeId)} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); list.reload(); }} />}
      {editing && <ApplicationFormModal collegeId={editing.college_id} record={editing} appLabel={[appText(names, editing.application_id), names.apps.get(editing.application_id)?.course].filter(Boolean).join(" · ")} onClose={() => setEditing(null)} onSaved={() => { const id = editing.id; setEditing(null); refresh(id); }} />}
      {detail && !assigning && !reviewing && !editing && (
        <DetailModal record={detail} users={users.data} names={names} onClose={() => setDetail(null)} onChanged={() => refresh()}
          onAssign={() => setAssigning(detail)} onReview={() => setReviewing(detail)} onEdit={() => setEditing(detail)} />
      )}
      {assigning && <AssignModal record={assigning} users={users.data} onClose={() => setAssigning(null)} onSaved={() => { const id = assigning.id; setAssigning(null); refresh(id); }} />}
      {reviewing && <ReviewModal record={reviewing} onClose={() => setReviewing(null)} onSaved={() => { const id = reviewing.id; setReviewing(null); refresh(id); }} />}
    </div>
  );
}
