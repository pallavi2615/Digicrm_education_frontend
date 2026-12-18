// Tenant (super admin) + college selector shared by the counselling screens.
// If the college list cannot be loaded for this role, a plain "College ID" box is shown instead.
import { useEffect, useState } from "react";
import { Building2 } from "lucide-react";
import { inputCls } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { useAuth } from "@/hooks/use-auth";
import { collegeApi, collegeLookups, type College, type TenantOption } from "@/lib/college.api";

export function useCollegePicker(initial = "") {
  const { isSuperAdmin } = useAuth();
  const tenants = useLoad(() => (isSuperAdmin ? collegeLookups.tenants() : Promise.resolve([] as TenantOption[])), [] as TenantOption[], [isSuperAdmin]);
  const [tenantId, setTenantId] = useState("");
  const needsTenant = isSuperAdmin && !tenantId;
  const colleges = useLoad(
    () => (needsTenant ? Promise.resolve([] as College[]) : collegeApi.list({ tenant_id: isSuperAdmin ? Number(tenantId) : "" })),
    [] as College[], [tenantId, isSuperAdmin],
  );
  const [collegeId, setCollegeId] = useState(initial || new URLSearchParams(window.location.search).get("college_id") || "");
  useEffect(() => {
    if (!colleges.data.length) return;
    if (!collegeId || !colleges.data.some((c) => String(c.id) === collegeId)) setCollegeId(String(colleges.data[0].id));
  }, [colleges.data, collegeId]);
  const manual = !needsTenant && !colleges.loading && (!!colleges.error || !colleges.data.length);
  const id = Number(collegeId);
  return { isSuperAdmin, tenants, tenantId, setTenantId, needsTenant, colleges, collegeId, setCollegeId, manual, id: id > 0 ? id : 0, ready: !needsTenant && id > 0 };
}
export type CollegePickerState = ReturnType<typeof useCollegePicker>;

export function CollegePicker({ p }: { p: CollegePickerState }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {p.isSuperAdmin && (
        <select className={inputCls + " !w-auto"} value={p.tenantId} onChange={(e) => { p.setTenantId(e.target.value); p.setCollegeId(""); }} aria-label="Tenant">
          <option value="">{p.tenants.loading ? "Loading tenants…" : "Select tenant"}</option>
          {p.tenants.data.map((t) => <option key={t.id} value={t.id}>{t.name}{t.subdomain ? ` (${t.subdomain})` : ""}</option>)}
        </select>
      )}
      {!p.needsTenant && (p.manual ? (
        <input className={inputCls + " !w-40"} type="number" min={1} placeholder="College ID" value={p.collegeId} onChange={(e) => p.setCollegeId(e.target.value)} aria-label="College ID" />
      ) : p.colleges.data.length > 0 && (
        <div className="relative">
          <Building2 className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-primary pointer-events-none" />
          <select className={inputCls + " !w-auto pl-9 min-w-56"} value={p.collegeId} onChange={(e) => p.setCollegeId(e.target.value)} aria-label="College">
            {p.colleges.data.map((c) => <option key={c.id} value={c.id}>{c.institution_name}</option>)}
          </select>
        </div>
      ))}
    </div>
  );
}
