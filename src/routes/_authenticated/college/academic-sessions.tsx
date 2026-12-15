// Academic sessions & intakes — /college/academic-sessions  (?tab=intakes opens the intakes tab)
// Backend: /college/academic-sessions*, /college/intakes*  (see lib/college.api.ts)
import { useEffect, useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Notice, Loading, ErrorBox } from "@/components/fintech/ui";
import { Building2, CalendarDays, CalendarRange, GraduationCap } from "lucide-react";
import { SegTabs, selectCls } from "@/components/college/dash-ui";
import { SessionPanel } from "@/components/college/session-panel";
import { IntakePanel } from "@/components/college/intake-panel";
import { useLoad } from "@/components/student/ui";
import { useAuth } from "@/hooks/use-auth";
import { collegeApi, collegeLookups, type College, type TenantOption } from "@/lib/college.api";

export const Route = defineRoute("/_authenticated/college/academic-sessions")({
  head: () => ({ meta: [{ title: "Sessions & Intakes — DigiCRM" }] }),
  component: AcademicPage,
});

type Tab = "sessions" | "intakes";

function AcademicPage() {
  const { isSuperAdmin } = useAuth();
  const params = new URLSearchParams(window.location.search);
  const [tab, setTab] = useState<Tab>(params.get("tab") === "intakes" ? "intakes" : "sessions");

  const tenants = useLoad(() => (isSuperAdmin ? collegeLookups.tenants() : Promise.resolve([] as TenantOption[])), [] as TenantOption[], [isSuperAdmin]);
  const [tenantId, setTenantId] = useState("");
  const needsTenant = isSuperAdmin && !tenantId;

  const colleges = useLoad(
    () => (needsTenant ? Promise.resolve([] as College[]) : collegeApi.list({ tenant_id: isSuperAdmin ? Number(tenantId) : "" })),
    [] as College[], [tenantId, isSuperAdmin],
  );
  // The backend needs a college for every query, so one is always selected (first by default).
  const [collegeId, setCollegeId] = useState(params.get("college_id") ?? "");
  useEffect(() => {
    if (!colleges.data.length) return;
    if (!collegeId || !colleges.data.some((c) => String(c.id) === collegeId)) setCollegeId(String(colleges.data[0].id));
  }, [colleges.data, collegeId]);

  return (
    <div className="p-6 space-y-5">
      {/* header — same look as the Modules page: icon tile + title + subtitle (filters on the right) */}
      <div className="flex flex-wrap items-start gap-3">
        {/* <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><CalendarRange className="h-5 w-5" /></div> */}
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>Sessions &amp; Intakes</h1>
          <p className="text-sm text-muted-foreground">Academic years, admission windows and seats per program</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <select className={selectCls} value={tenantId} onChange={(e) => { setTenantId(e.target.value); setCollegeId(""); }} aria-label="Tenant">
              <option value="">{tenants.loading ? "Loading tenants…" : "Select tenant"}</option>
              {tenants.data.map((t) => <option key={t.id} value={t.id}>{t.name}{t.subdomain ? ` (${t.subdomain})` : ""}</option>)}
            </select>
          )}
          {!needsTenant && colleges.data.length > 0 && (
            <div className="relative">
              <Building2 className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-primary pointer-events-none" />
              <select className={selectCls + " pl-9 min-w-56"} value={collegeId} onChange={(e) => setCollegeId(e.target.value)} aria-label="College">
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
          <>
            <SegTabs<Tab> value={tab} onChange={setTab} tabs={[{ key: "sessions", label: "Academic Sessions", icon: CalendarDays }, { key: "intakes", label: "Intakes", icon: GraduationCap }]} />
            {tab === "sessions" ? <SessionPanel key={collegeId} collegeId={Number(collegeId)} /> : <IntakePanel key={collegeId} collegeId={Number(collegeId)} />}
          </>
        )}
    </div>
  );
}