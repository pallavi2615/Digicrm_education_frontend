// Programs / courses — /college/programs
// Backend: POST/GET /college/programs, GET/PUT/DELETE /college/programs/{id},
//          PATCH /college/programs/{id}/status, PATCH /college/programs/{id}/publish
// Deep link: /college/programs?college_id=3
import { useEffect, useMemo, useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Plus, Search, GraduationCap, CheckCircle2, Globe, EyeOff, Power, Pencil, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, StatCard, Field, Pill, Notice, Loading, Empty, ErrorBox, inputCls, btnPrimary, th } from "@/components/fintech/ui";
import { ProgramFormModal } from "@/components/college/program-form";
import { useLoad } from "@/components/student/ui";
import { useAuth } from "@/hooks/use-auth";
import {
  programApi, campusApi, collegeApi, collegeLookups, PROGRAM_TYPES,
  type Campus, type College, type Program, type ProgramType, type TenantOption,
} from "@/lib/college.api";

export const Route = defineRoute("/_authenticated/college/programs")({
  head: () => ({ meta: [{ title: "Programs — DigiCRM" }] }),
  component: ProgramsPage,
});

const fee = (p: Program) => {
  const n = Number(p.total_fee);
  if (Number.isNaN(n)) return String(p.total_fee);
  try { return new Intl.NumberFormat("en-IN", { style: "currency", currency: p.currency || "INR", maximumFractionDigits: 0 }).format(n); }
  catch { return `${p.currency} ${n.toLocaleString("en-IN")}`; }
};
const dur = (p: Program) => `${p.duration_value} ${p.duration_value === 1 ? p.duration_unit.replace(/s$/, "") : p.duration_unit}`;

function ProgramsPage() {
  const { isSuperAdmin } = useAuth();

  const tenants = useLoad(() => (isSuperAdmin ? collegeLookups.tenants() : Promise.resolve([] as TenantOption[])), [] as TenantOption[], [isSuperAdmin]);
  const [tenantId, setTenantId] = useState("");
  const needsTenant = isSuperAdmin && !tenantId;
  const tenantParam = isSuperAdmin ? Number(tenantId) : "";

  // The backend requires a college for every program query.
  const colleges = useLoad(
    () => (needsTenant ? Promise.resolve([] as College[]) : collegeApi.list({ tenant_id: tenantParam })),
    [] as College[], [tenantId, isSuperAdmin],
  );
  const [collegeId, setCollegeId] = useState(() => new URLSearchParams(window.location.search).get("college_id") ?? "");
  useEffect(() => { // default to the first college once they load
    if (!collegeId && colleges.data.length) setCollegeId(String(colleges.data[0].id));
  }, [colleges.data, collegeId]);

  // Campuses of the college being viewed (filter + table) and of the college chosen inside the create form.
  const [formCollege, setFormCollege] = useState("");
  const campusCollege = formCollege || collegeId;
  const campuses = useLoad(
    () => (campusCollege && !needsTenant ? campusApi.list({ tenant_id: tenantParam, college_id: Number(campusCollege) }) : Promise.resolve([] as Campus[])),
    [] as Campus[], [campusCollege, tenantId, isSuperAdmin],
  );
  const campusName = useMemo(() => new Map(campuses.data.map((c) => [c.id, c.campus_name])), [campuses.data]);

  // Filters
  const [campusId, setCampusId] = useState("");
  const [type, setType] = useState<"" | ProgramType>("");
  const [active, setActive] = useState<"" | "true" | "false">("");
  const [published, setPublished] = useState<"" | "true" | "false">("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => { const t = setTimeout(() => setSearch(searchInput.trim()), 300); return () => clearTimeout(t); }, [searchInput]);

  const { data, loading, error, reload } = useLoad(
    () => !collegeId || needsTenant
      ? Promise.resolve([] as Program[])
      : programApi.list({
          college_id: Number(collegeId), campus_id: campusId ? Number(campusId) : "", program_type: type, search,
          is_active: active === "" ? "" : active === "true", is_published: published === "" ? "" : published === "true",
        }),
    [] as Program[],
    [collegeId, campusId, type, active, published, search, tenantId],
  );

  const [form, setForm] = useState<{ program: Program | null } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const stats = useMemo(() => ({
    total: data.length, active: data.filter((p) => p.is_active).length, published: data.filter((p) => p.is_published).length,
  }), [data]);

  async function run(p: Program, fn: () => Promise<unknown>, msg: string) {
    setBusyId(p.id);
    try { await fn(); toast.success(msg); reload(); }
    catch (e: any) { toast.error(e.message); } finally { setBusyId(null); }
  }
  const remove = (p: Program) => {
    if (!window.confirm(`Delete "${p.program_name}"?\n\nThe program is deactivated, unpublished and hidden from applications (it is not erased).`)) return;
    run(p, () => programApi.remove(p.id), "Program deleted");
  };

  return (
    <div className="p-6 space-y-5">
      <PageHeader
        title="Programs"
        subtitle="Courses offered by each college — fees, eligibility, publishing"
        actions={<button className={btnPrimary} disabled={needsTenant || !colleges.data.length} onClick={() => { setFormCollege(""); setForm({ program: null }); }}><Plus className="h-4 w-4" />Add program</button>}
      />

      <div className="flex flex-wrap gap-3">
        {isSuperAdmin && (
          <div className="rounded-xl border bg-card p-4 min-w-64">
            <Field label="Tenant *">
              <select className={inputCls} value={tenantId} onChange={(e) => { setTenantId(e.target.value); setCollegeId(""); setCampusId(""); }}>
                <option value="">{tenants.loading ? "Loading tenants…" : "Select a tenant"}</option>
                {tenants.data.map((t) => <option key={t.id} value={t.id}>{t.name}{t.subdomain ? ` (${t.subdomain})` : ""}</option>)}
              </select>
            </Field>
          </div>
        )}
        {!needsTenant && (
          <div className="rounded-xl border bg-card p-4 min-w-64">
            <Field label="College *">
              <select className={inputCls} value={collegeId} onChange={(e) => { setCollegeId(e.target.value); setCampusId(""); }}>
                <option value="">{colleges.loading ? "Loading colleges…" : "Select a college"}</option>
                {colleges.data.map((c) => <option key={c.id} value={c.id}>{c.institution_name}</option>)}
              </select>
            </Field>
          </div>
        )}
      </div>

      {needsTenant ? (
        <Notice tone="info">Select a tenant, then a college, to manage its programs.</Notice>
      ) : !collegeId ? (
        colleges.loading ? <Loading /> : <Notice tone="info">{colleges.data.length ? "Select a college to see its programs." : "No colleges yet — add a college first."}</Notice>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard icon={<GraduationCap className="h-5 w-5" />} label="Programs" value={stats.total} tone="blue" />
            <StatCard icon={<CheckCircle2 className="h-5 w-5" />} label="Active" value={stats.active} tone="green" />
            <StatCard icon={<Globe className="h-5 w-5" />} label="Published" value={stats.published} tone="blue" />
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input className={inputCls + " !w-64 pl-9"} placeholder="Search name, code or category" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
            </div>
            <select className={inputCls + " !w-auto"} value={campusId} onChange={(e) => setCampusId(e.target.value)}>
              <option value="">All campuses</option>
              {campuses.data.map((c) => <option key={c.id} value={c.id}>{c.campus_name}</option>)}
            </select>
            <select className={inputCls + " !w-auto"} value={type} onChange={(e) => setType(e.target.value as any)}>
              <option value="">All types</option>
              {PROGRAM_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
            <select className={inputCls + " !w-auto"} value={active} onChange={(e) => setActive(e.target.value as any)}>
              <option value="">Active & inactive</option><option value="true">Active</option><option value="false">Inactive</option>
            </select>
            <select className={inputCls + " !w-auto"} value={published} onChange={(e) => setPublished(e.target.value as any)}>
              <option value="">Published & unpublished</option><option value="true">Published</option><option value="false">Unpublished</option>
            </select>
          </div>

          {loading ? <Loading /> : error ? <ErrorBox message={error} /> : !data.length ? <Empty text="No programs found" /> : (
            <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
              <table className="w-full">
                <thead className="border-b bg-muted/40">
                  <tr>{["Program", "Type", "Duration", "Mode", "Fee", "Campus", "Active", "Published", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y">
                  {data.map((p) => {
                    const busy = busyId === p.id;
                    return (
                      <tr key={p.id} className="hover:bg-muted/30">
                        <td className="px-3 py-3 text-sm">
                          <p className="font-medium">{p.program_name}</p>
                          <p className="text-xs text-muted-foreground">{[p.program_code, p.category].filter(Boolean).join(" · ") || "—"}</p>
                        </td>
                        <td className="px-3 py-3 text-sm">{p.program_type}</td>
                        <td className="px-3 py-3 text-sm whitespace-nowrap">{dur(p)}</td>
                        <td className="px-3 py-3 text-sm text-muted-foreground">{p.study_mode}</td>
                        <td className="px-3 py-3 text-sm whitespace-nowrap">{fee(p)}</td>
                        <td className="px-3 py-3 text-sm text-muted-foreground">{p.campus_id ? campusName.get(p.campus_id) ?? `#${p.campus_id}` : "All"}</td>
                        <td className="px-3 py-3"><Pill tone={p.is_active ? "bg-emerald-500/15 text-emerald-600" : "bg-red-500/15 text-red-600"}>{p.is_active ? "Active" : "Inactive"}</Pill></td>
                        <td className="px-3 py-3"><Pill tone={p.is_published ? "bg-emerald-500/15 text-emerald-600" : "bg-slate-500/15 text-slate-600"}>{p.is_published ? "Published" : "Draft"}</Pill></td>
                        <td className="px-3 py-3">
                          <div className="flex justify-end gap-1">
                            {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground self-center" />}
                            {p.is_published ? (
                              <IconBtn title="Unpublish" disabled={busy} onClick={() => run(p, () => programApi.setPublished(p.id, false), "Program unpublished")}><EyeOff className="h-4 w-4" /></IconBtn>
                            ) : (
                              <IconBtn title={p.is_active ? "Publish" : "Activate the program to publish it"} disabled={busy || !p.is_active} onClick={() => run(p, () => programApi.setPublished(p.id, true), "Program published")}><Globe className="h-4 w-4" /></IconBtn>
                            )}
                            <IconBtn title={p.is_active ? "Deactivate" : "Activate"} disabled={busy} onClick={() => run(p, () => programApi.setStatus(p.id, !p.is_active), p.is_active ? "Program deactivated" : "Program activated")}>
                              <Power className={"h-4 w-4 " + (p.is_active ? "text-red-600" : "text-emerald-600")} />
                            </IconBtn>
                            <IconBtn title="Edit" disabled={busy} onClick={() => { setFormCollege(""); setForm({ program: p }); }}><Pencil className="h-4 w-4" /></IconBtn>
                            <IconBtn title="Delete" disabled={busy} onClick={() => remove(p)}><Trash2 className="h-4 w-4 text-red-600" /></IconBtn>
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
        <ProgramFormModal
          program={form.program}
          colleges={colleges.data}
          campuses={campuses.data}
          defaultCollegeId={collegeId}
          onCollegeChange={setFormCollege}
          onClose={() => { setForm(null); setFormCollege(""); }}
          onSaved={() => { setForm(null); setFormCollege(""); reload(); }}
        />
      )}
    </div>
  );
}

function IconBtn({ title, onClick, disabled, children }: { title: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return <button title={title} onClick={onClick} disabled={disabled} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-50">{children}</button>;
}
