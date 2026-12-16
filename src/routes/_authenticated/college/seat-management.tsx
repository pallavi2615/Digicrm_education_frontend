// College seat management — seat matrix per session / program / category / quota / gender
// Backend: /college/seat-matrices*  (see lib/college-seat.api.ts)
import { useEffect, useMemo, useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Armchair, Building2, Plus, Pencil, ArrowLeftRight, Power, PowerOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Notice, Loading, ErrorBox, Empty, Pill, StatCard, inputCls, btnPrimary, th } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { useAuth } from "@/hooks/use-auth";
import { collegeApi, collegeLookups, type College, type TenantOption } from "@/lib/college.api";
import { collegeSeatApi as api, seatLookups, SEAT_CATEGORIES, SEAT_GENDERS, SEAT_QUOTAS, type Option, type SeatMatrix } from "@/lib/college-seat.api";
import { AllocationModal, SeatMatrixModal } from "@/components/college/seat-dialogs";

export const Route = defineRoute("/_authenticated/college/seat-management")({
  head: () => ({ meta: [{ title: "Seat Management — DigiCRM" }] }),
  component: SeatManagementPage,
});

function SeatManagementPage() {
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

  // session / program names (dropdowns; falls back to IDs when the lookup is unavailable)
  const sessions = useLoad(() => (collegeId ? seatLookups.sessions(Number(collegeId)) : Promise.resolve([] as Option[])), [] as Option[], [collegeId]);
  const programs = useLoad(() => (collegeId ? seatLookups.programs(Number(collegeId)) : Promise.resolve([] as Option[])), [] as Option[], [collegeId]);
  const nameOf = (opts: Option[], id: number, prefix: string) => opts.find((o) => o.id === id)?.label ?? `${prefix} #${id}`;

  // filters
  const [fSession, setFSession] = useState("");
  const [fProgram, setFProgram] = useState("");
  const [fCategory, setFCategory] = useState("");
  const [fQuota, setFQuota] = useState("");
  const [fGender, setFGender] = useState("");
  const [fActive, setFActive] = useState<"" | "true" | "false">("");
  useEffect(() => { setFSession(""); setFProgram(""); }, [collegeId]);

  const list = useLoad(
    () => !collegeId ? Promise.resolve([] as SeatMatrix[]) : api.list({
      college_id: Number(collegeId),
      academic_session_id: fSession ? Number(fSession) : "", program_id: fProgram ? Number(fProgram) : "",
      category: fCategory, quota: fQuota, gender: fGender, is_active: fActive === "" ? "" : fActive === "true",
    }),
    [] as SeatMatrix[], [collegeId, fSession, fProgram, fCategory, fQuota, fGender, fActive],
  );

  const totals = useMemo(() => {
    const act = list.data.filter((m) => m.is_active);
    const sum = (k: "total_seats" | "reserved_seats" | "allocated_seats" | "available_seats") => act.reduce((n, m) => n + m[k], 0);
    return { total: sum("total_seats"), reserved: sum("reserved_seats"), allocated: sum("allocated_seats"), available: sum("available_seats") };
  }, [list.data]);

  const [editing, setEditing] = useState<SeatMatrix | "new" | null>(null);
  const [allocating, setAllocating] = useState<SeatMatrix | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function toggle(m: SeatMatrix) {
    setBusyId(m.id);
    try {
      if (m.is_active) { await api.remove(m.id); toast.success("Seat matrix deactivated"); } // DELETE = soft delete, refuses while seats are allocated
      else { await api.setStatus(m.id, true); toast.success("Seat matrix activated"); }
      list.reload();
    } catch (e: any) { toast.error(e.message); } finally { setBusyId(null); }
  }

  const filterSel = "!w-auto";
  return (
    <div className="p-6 space-y-5">
      {/* header — same look as the Modules page */}
      <div className="flex flex-wrap items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><Armchair className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>Seat Management</h1>
          <p className="text-sm text-muted-foreground">Seat matrix per session and program — total, reserved, allocated and available seats</p>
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
          <button className={btnPrimary} disabled={!collegeId} onClick={() => setEditing("new")}><Plus className="h-4 w-4" />Add seat matrix</button>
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
              <StatCard icon={<Armchair className="h-5 w-5" />} label="Total seats" value={totals.total} tone="blue" />
              <StatCard icon={<Armchair className="h-5 w-5" />} label="Reserved" value={totals.reserved} tone="blue" />
              <StatCard icon={<Armchair className="h-5 w-5" />} label="Allocated" value={totals.allocated} tone="blue" />
              <StatCard icon={<Armchair className="h-5 w-5" />} label="Available" value={totals.available} tone="green" />
            </div>
            <p className="text-xs text-muted-foreground -mt-2">Totals count active matrices in the list below.</p>

            <div className="flex flex-wrap gap-2">
              {sessions.data.length > 0 && <select className={inputCls + " " + filterSel} value={fSession} onChange={(e) => setFSession(e.target.value)}><option value="">All sessions</option>{sessions.data.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>}
              {programs.data.length > 0 && <select className={inputCls + " " + filterSel} value={fProgram} onChange={(e) => setFProgram(e.target.value)}><option value="">All programs</option>{programs.data.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>}
              <select className={inputCls + " " + filterSel} value={fCategory} onChange={(e) => setFCategory(e.target.value)}><option value="">All categories</option>{SEAT_CATEGORIES.map((x) => <option key={x}>{x}</option>)}</select>
              <select className={inputCls + " " + filterSel} value={fQuota} onChange={(e) => setFQuota(e.target.value)}><option value="">All quotas</option>{SEAT_QUOTAS.map((x) => <option key={x}>{x}</option>)}</select>
              <select className={inputCls + " " + filterSel} value={fGender} onChange={(e) => setFGender(e.target.value)}><option value="">All genders</option>{SEAT_GENDERS.map((x) => <option key={x}>{x}</option>)}</select>
              <select className={inputCls + " " + filterSel} value={fActive} onChange={(e) => setFActive(e.target.value as any)}><option value="">Active &amp; inactive</option><option value="true">Active</option><option value="false">Inactive</option></select>
            </div>

            {list.loading && !list.data.length ? <Loading /> : list.error ? <ErrorBox message={list.error} /> : !list.data.length ? <Empty text="No seat matrices found" /> : (
              <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
                <table className="w-full">
                  <thead className="border-b bg-muted/40">
                    <tr>{["Session", "Program", "Category", "Quota", "Gender", "Total", "Reserved", "Allocated", "Available", "Status", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y">
                    {list.data.map((m) => {
                      const used = m.total_seats ? Math.min(100, ((m.reserved_seats + m.allocated_seats) / m.total_seats) * 100) : 0;
                      const busy = busyId === m.id;
                      return (
                        <tr key={m.id} className={"hover:bg-muted/30 " + (m.is_active ? "" : "opacity-60")}>
                          <td className="px-3 py-3 text-sm whitespace-nowrap">{nameOf(sessions.data, m.academic_session_id, "Session")}</td>
                          <td className="px-3 py-3 text-sm">{nameOf(programs.data, m.program_id, "Program")}</td>
                          <td className="px-3 py-3 text-sm">{m.category}</td>
                          <td className="px-3 py-3 text-sm whitespace-nowrap">{m.quota}</td>
                          <td className="px-3 py-3 text-sm">{m.gender}</td>
                          <td className="px-3 py-3 text-sm font-medium">{m.total_seats}</td>
                          <td className="px-3 py-3 text-sm">{m.reserved_seats}</td>
                          <td className="px-3 py-3 text-sm">{m.allocated_seats}</td>
                          <td className="px-3 py-3 text-sm min-w-28">
                            <span className={"font-semibold " + (m.available_seats === 0 ? "text-red-600" : "text-emerald-600")}>{m.available_seats}</span>
                            <div className="h-1.5 mt-1 rounded-full bg-muted overflow-hidden"><div className={"h-full " + (used >= 100 ? "bg-red-500" : used >= 80 ? "bg-amber-500" : "bg-emerald-500")} style={{ width: `${used}%` }} /></div>
                          </td>
                          <td className="px-3 py-3"><Pill tone={m.is_active ? "bg-emerald-500/15 text-emerald-600" : "bg-zinc-500/15 text-zinc-600"}>{m.is_active ? "Active" : "Inactive"}</Pill></td>
                          <td className="px-3 py-3">
                            <div className="flex justify-end gap-1">
                              {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground self-center" />}
                              <button title={m.is_active ? "Allocate / release seats" : "Activate to manage seats"} disabled={!m.is_active} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-40" onClick={() => setAllocating(m)}><ArrowLeftRight className="h-4 w-4" /></button>
                              <button title="Edit" className="p-1.5 rounded-md hover:bg-muted" onClick={() => setEditing(m)}><Pencil className="h-4 w-4" /></button>
                              <button title={m.is_active ? "Deactivate" : "Activate"} disabled={busy} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-50" onClick={() => toggle(m)}>
                                {m.is_active ? <PowerOff className="h-4 w-4 text-red-600" /> : <Power className="h-4 w-4 text-emerald-600" />}
                              </button>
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

      {editing && collegeId && (
        <SeatMatrixModal collegeId={Number(collegeId)} matrix={editing === "new" ? null : editing} sessions={sessions.data} programs={programs.data}
          defaults={{ session: fSession, program: fProgram }} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />
      )}
      {allocating && <AllocationModal matrix={allocating} onClose={() => setAllocating(null)} onSaved={() => { setAllocating(null); list.reload(); }} />}
    </div>
  );
}
