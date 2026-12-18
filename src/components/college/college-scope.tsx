// Shared "tenant → college" scope + student picker for the Enrollment, Fees and Scholarship screens.
import { useEffect, useState, type ReactNode } from "react";
import { Building2 } from "lucide-react";
import { Notice, Loading, ErrorBox, Field, inputCls } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { useAuth } from "@/hooks/use-auth";
import { collegeApi, collegeLookups, type College, type TenantOption } from "@/lib/college.api";
import { collegeStudentApi, studentIdentities, studentName, type CollegeStudent, type StudentIdentity } from "@/lib/college-student.api";

/** Same behaviour as the Students / Seat Management screens: super admin picks a tenant first, then a college (?college_id= is honoured). */
export function useCollegeScope() {
  const { isSuperAdmin } = useAuth();
  const tenants = useLoad(() => (isSuperAdmin ? collegeLookups.tenants() : Promise.resolve([] as TenantOption[])), [] as TenantOption[], [isSuperAdmin]);
  const [tenantId, setTenantId] = useState("");
  const needsTenant = isSuperAdmin && !tenantId;
  const colleges = useLoad(
    () => (needsTenant ? Promise.resolve([] as College[]) : collegeApi.list({ tenant_id: isSuperAdmin ? Number(tenantId) : "" })),
    [] as College[], [tenantId, isSuperAdmin],
  );
  const [collegeId, setCollegeId] = useState(() => new URLSearchParams(window.location.search).get("college_id") ?? "");
  useEffect(() => {
    if (!colleges.data.length) return;
    if (!collegeId || !colleges.data.some((c) => String(c.id) === collegeId)) setCollegeId(String(colleges.data[0].id));
  }, [colleges.data, collegeId]);
  return { isSuperAdmin, tenants, tenantId, setTenantId, needsTenant, colleges, collegeId, setCollegeId };
}
export type CollegeScope = ReturnType<typeof useCollegeScope>;

/** Tenant + college selects (put them in the page header's right-hand side). */
export function ScopeSelects({ scope }: { scope: CollegeScope }) {
  const { isSuperAdmin, tenants, tenantId, setTenantId, setCollegeId, needsTenant, colleges, collegeId } = scope;
  return (
    <>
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
    </>
  );
}

/** Renders `children` only once a college is chosen; otherwise the matching hint / loader / error. */
export function ScopeGate({ scope, children }: { scope: CollegeScope; children: ReactNode }) {
  const { needsTenant, colleges, collegeId } = scope;
  if (needsTenant) return <Notice tone="info">Select a tenant, then a college.</Notice>;
  if (colleges.loading && !colleges.data.length) return <Loading />;
  if (colleges.error) return <ErrorBox message={colleges.error} />;
  if (!colleges.data.length) return <Notice tone="info">No colleges yet — add a college first.</Notice>;
  if (!collegeId) return <Notice tone="info">Select a college.</Notice>;
  return <>{children}</>;
}

/** Search a college's students (by name / enrollment no. / roll no.) and pick one. Value = college_student_id. */
export function StudentPicker({ collegeId, value, onChange, label = "Student *", hint }: {
  collegeId: number; value: string; onChange: (id: string, student?: CollegeStudent) => void; label?: string; hint?: string;
}) {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => { const t = setTimeout(() => setSearch(input.trim()), 300); return () => clearTimeout(t); }, [input]);
  const res = useLoad(async () => {
    const rows = await collegeStudentApi.list({ college_id: collegeId, search, limit: 50 });
    return { rows, who: await studentIdentities(rows.map((r) => r.id)) };
  }, { rows: [] as CollegeStudent[], who: new Map() as Map<number, StudentIdentity> }, [collegeId, search]);
  const text = (s: CollegeStudent) => `${studentName(s, res.data.who)} · ${s.enrollment_number}${s.batch_name ? ` · ${s.batch_name}` : ""}`;

  return (
    <Field label={label}>
      <div className="space-y-2">
        <input className={inputCls} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Search by name, enrollment or roll number…" />
        <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value, res.data.rows.find((s) => String(s.id) === e.target.value))}>
          <option value="">{res.loading ? "Loading…" : res.data.rows.length ? `Select a student (${res.data.rows.length}${res.data.rows.length === 50 ? "+" : ""})` : search ? "No match" : "No students yet"}</option>
          {value && !res.data.rows.some((s) => String(s.id) === value) && <option value={value}>Student #{value}</option>}
          {res.data.rows.map((s) => <option key={s.id} value={s.id}>{text(s)}</option>)}
        </select>
        {res.error && <span className="block text-xs text-red-600">{res.error}</span>}
        {hint && <span className="block text-[11px] text-muted-foreground">{hint}</span>}
      </div>
    </Field>
  );
}
