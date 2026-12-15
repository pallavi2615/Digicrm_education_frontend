// Campus Management — /college/campuses
// Backend: POST/GET /college/campuses, GET/PUT/DELETE /college/campuses/{id}, PATCH /college/campuses/{id}/status
// Optional deep link from a college page: /college/campuses?college_id=3
import { useEffect, useMemo, useState } from "react";
import { defineRoute, Link } from "@/lib/router-compat";
import { Plus, Search, MapPin, School, CheckCircle2, Power, Pencil, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, StatCard, Field, Pill, Notice, Loading, Empty, ErrorBox, inputCls, btnPrimary, th } from "@/components/fintech/ui";
import { CampusFormModal } from "@/components/college/campus-form";
import { useLoad } from "@/components/student/ui";
import { useAuth } from "@/hooks/use-auth";
import { campusApi, collegeApi, collegeLookups, type Campus, type College, type TenantOption } from "@/lib/college.api";

export const Route = defineRoute("/_authenticated/college/campuses")({
  head: () => ({ meta: [{ title: "Campuses — DigiCRM" }] }),
  component: CampusesPage,
});

function CampusesPage() {
  const { isSuperAdmin } = useAuth();

  // Super admin works one tenant at a time (same rule as colleges).
  const tenants = useLoad(() => (isSuperAdmin ? collegeLookups.tenants() : Promise.resolve([] as TenantOption[])), [] as TenantOption[], [isSuperAdmin]);
  const [tenantId, setTenantId] = useState("");
  const needsTenant = isSuperAdmin && !tenantId;
  const tenantParam = isSuperAdmin ? Number(tenantId) : "";

  // Colleges for the filter + create dropdown
  const colleges = useLoad(
    () => (needsTenant ? Promise.resolve([] as College[]) : collegeApi.list({ tenant_id: tenantParam })),
    [] as College[], [tenantId, isSuperAdmin],
  );
  const collegeName = useMemo(() => new Map(colleges.data.map((c) => [c.id, c.institution_name])), [colleges.data]);

  // Filters
  // The backend needs a college for every campus query, so one is always selected (first college by default).
  const [collegeId, setCollegeId] = useState(() => new URLSearchParams(window.location.search).get("college_id") ?? "");
  useEffect(() => {
    if (!colleges.data.length) return;
    if (!collegeId || !colleges.data.some((c) => String(c.id) === collegeId)) setCollegeId(String(colleges.data[0].id));
  }, [colleges.data, collegeId]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [active, setActive] = useState<"" | "true" | "false">("");
  useEffect(() => { const t = setTimeout(() => setSearch(searchInput.trim()), 300); return () => clearTimeout(t); }, [searchInput]);

  const { data, loading, error, reload } = useLoad(
    () => needsTenant || !collegeId
      ? Promise.resolve([] as Campus[])
      : campusApi.list({ tenant_id: tenantParam, college_id: Number(collegeId), search, is_active: active === "" ? "" : active === "true" }),
    [] as Campus[],
    [tenantId, collegeId, search, active, isSuperAdmin],
  );

  const [form, setForm] = useState<{ campus: Campus | null } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const stats = useMemo(() => ({ total: data.length, active: data.filter((c) => c.is_active).length }), [data]);

  async function toggle(c: Campus) {
    setBusyId(c.id);
    try { await campusApi.setStatus(c.id, { is_active: !c.is_active }); toast.success(c.is_active ? "Campus deactivated" : "Campus activated"); reload(); }
    catch (e: any) { toast.error(e.message); } finally { setBusyId(null); }
  }
  async function remove(c: Campus) {
    if (!window.confirm(`Delete campus "${c.campus_name}"? This cannot be undone.`)) return;
    setBusyId(c.id);
    try { await campusApi.remove(c.id); toast.success("Campus deleted"); reload(); }
    catch (e: any) { toast.error(e.message); } finally { setBusyId(null); }
  }

  return (
    <div className="p-6 space-y-5">
      <PageHeader
        title="Campuses"
        subtitle="Manage the campuses of each college"
        actions={<button className={btnPrimary} disabled={needsTenant || !colleges.data.length} onClick={() => setForm({ campus: null })}><Plus className="h-4 w-4" />Add campus</button>}
      />

      {isSuperAdmin && (
        <div className="rounded-xl border bg-card p-4 max-w-md">
          <Field label="Tenant *">
            <select className={inputCls} value={tenantId} onChange={(e) => { setTenantId(e.target.value); setCollegeId(""); }}>
              <option value="">{tenants.loading ? "Loading tenants…" : "Select a tenant"}</option>
              {tenants.data.map((t) => <option key={t.id} value={t.id}>{t.name}{t.subdomain ? ` (${t.subdomain})` : ""}</option>)}
            </select>
          </Field>
        </div>
      )}

      {needsTenant ? (
        <Notice tone="info">Select a tenant to view and manage its campuses.</Notice>
      ) : !colleges.data.length ? (
        colleges.loading ? <Loading /> : colleges.error ? <ErrorBox message={colleges.error} /> : <Notice tone="info">No colleges yet — add a college first, then you can add its campuses.</Notice>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <StatCard icon={<School className="h-5 w-5" />} label="Campuses" value={stats.total} tone="blue" />
            <StatCard icon={<CheckCircle2 className="h-5 w-5" />} label="Active" value={stats.active} tone="green" />
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input className={inputCls + " !w-64 pl-9"} placeholder="Search campus name" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
            </div>
            <select className={inputCls + " !w-auto"} value={collegeId} onChange={(e) => setCollegeId(e.target.value)}>
              {colleges.data.map((c) => <option key={c.id} value={c.id}>{c.institution_name}</option>)}
            </select>
            <select className={inputCls + " !w-auto"} value={active} onChange={(e) => setActive(e.target.value as any)}>
              <option value="">Active & inactive</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>

          {loading ? <Loading /> : error ? <ErrorBox message={error} /> : !data.length ? <Empty text="No campuses found" /> : (
            <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
              <table className="w-full">
                <thead className="border-b bg-muted/40">
                  <tr>{["Campus", "College", "Code", "Type", "Location", "Status", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y">
                  {data.map((c) => {
                    const busy = busyId === c.id;
                    const loc = [c.city, c.state].filter(Boolean).join(", ");
                    return (
                      <tr key={c.id} className="hover:bg-muted/30">
                        <td className="px-3 py-3 text-sm font-medium">{c.campus_name}</td>
                        <td className="px-3 py-3 text-sm text-muted-foreground">
                          <Link to={`/college/${c.college_id}`} className="hover:underline">{collegeName.get(c.college_id) ?? `#${c.college_id}`}</Link>
                        </td>
                        <td className="px-3 py-3 text-sm text-muted-foreground">{c.campus_code || "—"}</td>
                        <td className="px-3 py-3 text-sm text-muted-foreground">{c.campus_type || "—"}</td>
                        <td className="px-3 py-3 text-sm text-muted-foreground">
                          {loc ? <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{loc}</span> : "—"}
                        </td>
                        <td className="px-3 py-3">
                          <Pill tone={c.is_active ? "bg-emerald-500/15 text-emerald-600" : "bg-red-500/15 text-red-600"}>{c.is_active ? "Active" : "Inactive"}</Pill>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex justify-end gap-1">
                            {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground self-center" />}
                            <IconBtn title={c.is_active ? "Deactivate" : "Activate"} disabled={busy} onClick={() => toggle(c)}>
                              <Power className={"h-4 w-4 " + (c.is_active ? "text-red-600" : "text-emerald-600")} />
                            </IconBtn>
                            <IconBtn title="Edit" disabled={busy} onClick={() => setForm({ campus: c })}><Pencil className="h-4 w-4" /></IconBtn>
                            <IconBtn title="Delete" disabled={busy} onClick={() => remove(c)}><Trash2 className="h-4 w-4 text-red-600" /></IconBtn>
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

      {form && (
        <CampusFormModal
          campus={form.campus}
          colleges={colleges.data}
          defaultCollegeId={collegeId}
          onClose={() => setForm(null)}
          onSaved={() => { setForm(null); reload(); }}
        />
      )}
    </div>
  );
}

function IconBtn({ title, onClick, disabled, children }: { title: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return <button title={title} onClick={onClick} disabled={disabled} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-50">{children}</button>;
}
