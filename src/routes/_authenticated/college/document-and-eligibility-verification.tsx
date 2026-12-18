// Document & Eligibility Verification — /college/document-and-eligibility-verification
// Pick a college, pick an application, then verify its documents.
// Backend: /college/applications (list) + /college/applications/{id}/documents (read-only review; upload happens in Student Management, see lib/college-application-document.api.ts)
import { useEffect, useState } from "react";
import { defineRoute, Link } from "@/lib/router-compat";
import { Building2, ShieldCheck, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { Notice, Loading, ErrorBox, Empty, inputCls, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { useAuth } from "@/hooks/use-auth";
import { collegeApi, collegeLookups, type College, type StaffUser, type TenantOption } from "@/lib/college.api";
import { collegeApplicationApi as api, REVIEW_STATUSES, type CollegeApplication } from "@/lib/college-application.api";
import { DocumentPanel } from "@/components/college/document-panel";
import { PriorityPill, StatusPill } from "@/components/college/application-dialogs";
import { appText, emptyNames, fmtDate, label, nameOf, userName, type Names } from "@/components/college/application-utils";
import { collegeNames, studentAppInfo } from "@/lib/college-lookups";

export const Route = defineRoute("/_authenticated/college/document-and-eligibility-verification")({
  head: () => ({ meta: [{ title: "Document & Eligibility Verification — DigiCRM" }] }),
  component: VerificationPage,
});

const PAGE_SIZE = 20;

function VerificationPage() {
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

  // application queue
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => { const t = setTimeout(() => setSearch(searchInput.trim()), 300); return () => clearTimeout(t); }, [searchInput]);
  useEffect(() => { setPage(0); }, [collegeId, search, status]);

  const list = useLoad(
    () => !collegeId ? Promise.resolve([] as CollegeApplication[]) : api.list({ college_id: Number(collegeId), review_status: status, search, skip: page * PAGE_SIZE, limit: PAGE_SIZE }),
    [] as CollegeApplication[], [collegeId, status, search, page],
  );

  // readable names instead of raw ids
  const base = useLoad(
    async () => !collegeId ? emptyNames() : ({ ...emptyNames(), programs: await collegeNames.programs(Number(collegeId)), campuses: await collegeNames.campuses(Number(collegeId)), sessions: await collegeNames.sessions(Number(collegeId)) }),
    emptyNames() as Names, [collegeId],
  );
  const apps = useLoad(() => studentAppInfo(list.data.map((r) => r.application_id)), new Map() as Names["apps"], [list.data]);
  const names: Names = { ...base.data, apps: apps.data };

  const [selectedId, setSelectedId] = useState<number | null>(() => Number(params.get("application_id")) || null);
  const selected = list.data.find((a) => a.id === selectedId) ?? null;
  // keep a valid selection: the first application is opened automatically, so "Add document" is always visible
  useEffect(() => {
    if (!list.data.length) return;
    setSelectedId((id) => (id && list.data.some((a) => a.id === id) ? id : list.data[0].id));
  }, [list.data]);

  return (
    <div className="p-6 space-y-5">
      {/* header — same look as the Modules page */}
      <div className="flex flex-wrap items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><ShieldCheck className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>Document &amp; Eligibility Verification</h1>
          <p className="text-sm text-muted-foreground">Review documents uploaded in Student Management — approve, reject or ask for a re-upload</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <select className={inputCls + " !w-auto"} value={tenantId} onChange={(e) => { setTenantId(e.target.value); setCollegeId(""); setSelectedId(null); }} aria-label="Tenant">
              <option value="">{tenants.loading ? "Loading tenants…" : "Select tenant"}</option>
              {tenants.data.map((t) => <option key={t.id} value={t.id}>{t.name}{t.subdomain ? ` (${t.subdomain})` : ""}</option>)}
            </select>
          )}
          {!needsTenant && colleges.data.length > 0 && (
            <div className="relative">
              <Building2 className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-primary pointer-events-none" />
              <select className={inputCls + " !w-auto pl-9 min-w-56"} value={collegeId} onChange={(e) => { setCollegeId(e.target.value); setSelectedId(null); }} aria-label="College">
                {!collegeId && <option value="">Select a college</option>}
                {colleges.data.map((c) => <option key={c.id} value={c.id}>{c.institution_name}</option>)}
              </select>
            </div>
          )}
        </div>
      </div>

      {needsTenant ? <Notice tone="info">Select a tenant, then a college.</Notice>
        : colleges.loading && !colleges.data.length ? <Loading />
        : colleges.error ? <ErrorBox message={colleges.error} />
        : !colleges.data.length ? <Notice tone="info">No colleges yet — add a college first.</Notice>
        : !collegeId ? <Notice tone="info">Select a college.</Notice>
        : (
          <div className="grid gap-5 lg:grid-cols-[360px_1fr] items-start">
            {/* left: applications */}
            <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
              <div className="p-3 space-y-2 border-b">
                <div className="relative">
                  <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input className={inputCls + " pl-9"} placeholder="Search application number" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
                </div>
                <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">All statuses</option>{REVIEW_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                </select>
              </div>
              {list.loading && !list.data.length ? <div className="p-4"><Loading /></div> : list.error ? <div className="p-3"><ErrorBox message={list.error} /></div> : !list.data.length ? (
                <div className="p-4 space-y-2">
                  <Empty text="No applications found" />
                  <p className="text-xs text-muted-foreground text-center">Documents belong to an application. First add one in <Link to="/college/applications" className="text-primary hover:underline">College Applications</Link>, then come back to add and verify its documents.</p>
                </div>
              ) : (
                <>
                  <ul className="divide-y max-h-[60vh] overflow-y-auto">
                    {list.data.map((a) => (
                      <li key={a.id}>
                        <button onClick={() => setSelectedId(a.id)} className={"w-full text-left px-4 py-3 hover:bg-muted/40 transition " + (a.id === selectedId ? "bg-primary/10" : "")}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium">{appText(names, a.application_id)}</span><StatusPill status={a.review_status} />
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span className="truncate">{names.apps.get(a.application_id)?.course || `Queue #${a.id}`}</span><PriorityPill priority={a.priority} />
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">{fmtDate(a.created_at)}</p>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center justify-between gap-2 p-2 border-t">
                    <button className={btnGhost + " !h-8 !px-2"} disabled={page === 0} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" />Prev</button>
                    <span className="text-xs text-muted-foreground">Page {page + 1}</span>
                    <button className={btnGhost + " !h-8 !px-2"} disabled={list.data.length < PAGE_SIZE} onClick={() => setPage((p) => p + 1)}>Next<ChevronRight className="h-4 w-4" /></button>
                  </div>
                </>
              )}
            </div>

            {/* right: documents of the selected application */}
            <div className="rounded-xl border bg-card shadow-sm p-5 min-h-48">
              {!selected ? <p className="text-sm text-muted-foreground">Select an application on the left to see and verify its documents.</p> : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold">{appText(names, selected.application_id)}</h2><StatusPill status={selected.review_status} /><PriorityPill priority={selected.priority} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Queue #{selected.id}{names.apps.get(selected.application_id)?.course ? ` · ${names.apps.get(selected.application_id)!.course}` : ""}{selected.program_id ? ` · ${nameOf(names.programs, selected.program_id)}` : ""}
                    {selected.assigned_to ? ` · Assigned to ${userName(users.data, selected.assigned_to)}` : ""}
                  </p>
                  <DocumentPanel key={selected.id} application={selected} users={users.data} />
                </div>
              )}
            </div>
          </div>
        )}
    </div>
  );
}
