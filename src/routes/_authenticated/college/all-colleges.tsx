// All Colleges — college profile management.
// Backend: /college/profile(s) (see lib/college.api.ts)
import { useEffect, useMemo, useState } from "react";
import { defineRoute, Link, useNavigate } from "@/lib/router-compat";
import { Plus, Search, Building2, CheckCircle2, Power, Pencil, Users, Globe, EyeOff, Loader2, MapPin, Eye } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, StatCard, Field, Pill, Notice, Loading, Empty, ErrorBox, inputCls, btnPrimary, th } from "@/components/fintech/ui";
import { StaffModal } from "@/components/college/staff-modal";
import { useLoad } from "@/components/student/ui";
import { useAuth } from "@/hooks/use-auth";
import {
  collegeApi, collegeLookups, PUBLICATION_STATUSES,
  type College, type PublicationStatus, type TenantOption,
} from "@/lib/college.api";

export const Route = defineRoute("/_authenticated/college/all-colleges")({
  head: () => ({ meta: [{ title: "All Colleges — DigiCRM" }] }),
  component: AllCollegesPage,
});

const STATUS_TONE: Record<PublicationStatus, string> = {
  draft: "bg-slate-500/15 text-slate-600",
  published: "bg-emerald-500/15 text-emerald-600",
  unpublished: "bg-orange-500/15 text-orange-600",
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function AllCollegesPage() {
  const nav = useNavigate();
  const { isSuperAdmin, isAdmin } = useAuth();

  // Super admin must pick a tenant first (backend returns 400 without tenant_id).
  const tenants = useLoad(() => (isSuperAdmin ? collegeLookups.tenants() : Promise.resolve([] as TenantOption[])), [] as TenantOption[], [isSuperAdmin]);
  const [tenantId, setTenantId] = useState("");
  const needsTenant = isSuperAdmin && !tenantId;

  // Filters
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | PublicationStatus>("");
  const [active, setActive] = useState<"" | "true" | "false">("");
  useEffect(() => { const t = setTimeout(() => setSearch(searchInput.trim()), 300); return () => clearTimeout(t); }, [searchInput]);

  const { data, loading, error, reload } = useLoad(
    () => needsTenant
      ? Promise.resolve([] as College[])
      : collegeApi.list({
          tenant_id: isSuperAdmin ? Number(tenantId) : "",
          search, publication_status: status,
          is_active: active === "" ? "" : active === "true",
        }),
    [] as College[],
    [tenantId, search, status, active, isSuperAdmin],
  );

  const [staffFor, setStaffFor] = useState<College | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const stats = useMemo(() => ({
    total: data.length,
    published: data.filter((c) => c.publication_status === "published").length,
    active: data.filter((c) => c.is_active).length,
  }), [data]);

  async function patchStatus(c: College, body: { publication_status?: PublicationStatus; is_active?: boolean }, msg: string) {
    setBusyId(c.id);
    try { await collegeApi.setStatus(c.id, body); toast.success(msg); reload(); }
    catch (e: any) { toast.error(e.message); }
    finally { setBusyId(null); }
  }

  return (
    <div className="p-6 space-y-5">
      <PageHeader
        title="All Colleges"
        subtitle="Create and manage college profiles, publishing and staff access"
        actions={<button className={btnPrimary} disabled={needsTenant} onClick={() => nav(`/college/new${isSuperAdmin ? `?tenant_id=${tenantId}` : ""}`)}><Plus className="h-4 w-4" />Add college</button>}
      />

      {isSuperAdmin && (
        <div className="rounded-xl border bg-card p-4 max-w-md">
          <Field label="Tenant *">
            <select className={inputCls} value={tenantId} onChange={(e) => setTenantId(e.target.value)}>
              <option value="">{tenants.loading ? "Loading tenants…" : "Select a tenant"}</option>
              {tenants.data.map((t) => <option key={t.id} value={t.id}>{t.name}{t.subdomain ? ` (${t.subdomain})` : ""}</option>)}
            </select>
          </Field>
          <p className="text-xs text-muted-foreground mt-1.5">Super admin manages colleges one tenant at a time.</p>
        </div>
      )}

      {needsTenant ? (
        <Notice tone="info">Select a tenant to view and manage its colleges.</Notice>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard icon={<Building2 className="h-5 w-5" />} label="Colleges" value={stats.total} tone="blue" />
            <StatCard icon={<Globe className="h-5 w-5" />} label="Published" value={stats.published} tone="green" />
            <StatCard icon={<CheckCircle2 className="h-5 w-5" />} label="Active" value={stats.active} tone="blue" />
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input className={inputCls + " !w-64 pl-9"} placeholder="Search institution name" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
            </div>
            <select className={inputCls + " !w-auto"} value={status} onChange={(e) => setStatus(e.target.value as any)}>
              <option value="">All publication status</option>
              {PUBLICATION_STATUSES.map((s) => <option key={s} value={s}>{cap(s)}</option>)}
            </select>
            <select className={inputCls + " !w-auto"} value={active} onChange={(e) => setActive(e.target.value as any)}>
              <option value="">Active & inactive</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>

          {loading ? <Loading /> : error ? <ErrorBox message={error} /> : !data.length ? <Empty text="No colleges found" /> : (
            <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
              <table className="w-full">
                <thead className="border-b bg-muted/40">
                  <tr>{["Institution", "Code", "Location", "Publication", "Active", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y">
                  {data.map((c) => {
                    const busy = busyId === c.id;
                    return (
                      <tr key={c.id} className="hover:bg-muted/30">
                        <td className="px-3 py-3 text-sm font-medium">
                          <Link to={`/college/${c.id}`} className="hover:underline">{c.institution_name}</Link>
                        </td>
                        <td className="px-3 py-3 text-sm text-muted-foreground">{c.college_code || "—"}</td>
                        <td className="px-3 py-3 text-sm text-muted-foreground">
                          {[c.city, c.state].filter(Boolean).join(", ") ? <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{[c.city, c.state].filter(Boolean).join(", ")}</span> : "—"}
                        </td>
                        <td className="px-3 py-3"><Pill tone={STATUS_TONE[c.publication_status] ?? STATUS_TONE.draft}>{cap(c.publication_status)}</Pill></td>
                        <td className="px-3 py-3">
                          <Pill tone={c.is_active ? "bg-emerald-500/15 text-emerald-600" : "bg-red-500/15 text-red-600"}>{c.is_active ? "Active" : "Inactive"}</Pill>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex justify-end gap-1">
                            {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground self-center" />}
                            {c.publication_status === "published" ? (
                              <IconBtn title="Unpublish" disabled={busy} onClick={() => patchStatus(c, { publication_status: "unpublished" }, "College unpublished")}><EyeOff className="h-4 w-4" /></IconBtn>
                            ) : (
                              <IconBtn title="Publish" disabled={busy} onClick={() => patchStatus(c, { publication_status: "published" }, "College published")}><Globe className="h-4 w-4" /></IconBtn>
                            )}
                            <IconBtn title={c.is_active ? "Deactivate" : "Activate"} disabled={busy} onClick={() => patchStatus(c, { is_active: !c.is_active }, c.is_active ? "College deactivated" : "College activated")}>
                              <Power className={"h-4 w-4 " + (c.is_active ? "text-red-600" : "text-emerald-600")} />
                            </IconBtn>
                            <IconBtn title="View details" onClick={() => nav(`/college/${c.id}`)}><Eye className="h-4 w-4" /></IconBtn>
                            {isAdmin && <IconBtn title="Staff access" onClick={() => setStaffFor(c)}><Users className="h-4 w-4" /></IconBtn>}
                            <IconBtn title="Edit" onClick={() => nav(`/college/${c.id}?edit=1`)}><Pencil className="h-4 w-4" /></IconBtn>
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

      {staffFor && <StaffModal college={staffFor} onClose={() => setStaffFor(null)} />}
    </div>
  );
}

function IconBtn({ title, onClick, disabled, children }: { title: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return <button title={title} onClick={onClick} disabled={disabled} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-50">{children}</button>;
}
