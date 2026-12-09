import { useEffect, useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { RoleGuard, SUPER_ONLY } from "@/components/role-guard";
import { apiFetch } from "@/lib/api";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { ClipboardList, Building2, Loader2 } from "lucide-react";
import { StudentFormBuilder } from "@/components/student/form-builder";
import { PublishedForms } from "@/components/student/published-forms";

export const Route = defineRoute("/_authenticated/settings-student-forms")({
  head: () => ({ meta: [{ title: "Student Forms — DigiCRM AI" }] }),
  component: () => (
    <RoleGuard allow={SUPER_ONLY} module="settings-student-forms" label="Student Forms">
      <StudentFormsAdmin />
    </RoleGuard>
  ),
});

type TenantOption = { id: number; name: string; subdomain: string | null; status?: string };
const STORE_KEY = "digicrm.student_forms_tenant";

function StudentFormsAdmin() {
  const [tenants, setTenants] = useState<TenantOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [listFailed, setListFailed] = useState(false);
  const [tenantId, setTenantId] = useState<number | null>(() => {
    try { const v = localStorage.getItem(STORE_KEY); return v ? Number(v) : null; } catch { return null; }
  });

  useEffect(() => {
    let alive = true;
    apiFetch<TenantOption[]>("/api/v1/tenant/all?limit=500")
      .then((rows) => {
        if (!alive) return;
        setTenants(rows);
        // forget a saved tenant that no longer exists
        setTenantId((cur) => (cur && rows.some((t) => t.id === cur) ? cur : null));
      })
      .catch(() => {
        if (!alive) return;
        // No tenant list (not a super admin): drop any stale saved tenant so the API uses the user's own tenant.
        setListFailed(true);
        setTenantId(null);
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  const choose = (v: string) => {
    const id = v ? Number(v) : null;
    setTenantId(id);
    try { id ? localStorage.setItem(STORE_KEY, String(id)) : localStorage.removeItem(STORE_KEY); } catch { /* ignore */ }
  };

  // Super admins have no tenant of their own, so the API needs one. If the tenant list can't be loaded
  // (e.g. a super admin who does belong to a tenant) we fall back to the user's own tenant.
  const ready = tenantId !== null || listFailed;

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><ClipboardList className="h-5 w-5" /></div>
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>Student Registration Form</h1>
          <p className="text-sm text-muted-foreground">Design the master registration form and register students from it. Full Name, Email and Phone are always included; changes you save go live immediately.</p>
        </div>
      </div>

      {/* Tenant picker — always visible, full width row */}
      <Card className="p-4 flex flex-wrap items-center gap-3">
        <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
        <label htmlFor="tenant" className="text-sm font-medium">Register students for tenant</label>
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : listFailed ? (
          <span className="text-sm text-muted-foreground">Couldn’t load tenants — using your own tenant.</span>
        ) : (
          <select
            id="tenant"
            className="h-9 min-w-[260px] rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            value={tenantId ?? ""}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Select a tenant…</option>
            {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}{t.subdomain ? ` (${t.subdomain})` : ""} · #{t.id}</option>)}
          </select>
        )}
      </Card>

      <Tabs defaultValue="builder">
        <TabsList>
          <TabsTrigger value="builder">Form Builder</TabsTrigger>
          <TabsTrigger value="live">Register Student</TabsTrigger>
        </TabsList>
        {/* The builder always edits the form of the tenant you are logged in to (backend GET/PUT /form). */}
        <TabsContent value="builder" className="mt-4"><StudentFormBuilder /></TabsContent>
        {/* Registration can target the tenant chosen above (backend ?tenant_id= / body tenant_id). key forces a clean reload. */}
        <TabsContent value="live" className="mt-4">
          {!ready && !loading ? (
            <Card className="p-12 text-center space-y-2">
              <Building2 className="h-8 w-8 mx-auto text-muted-foreground" />
              <p className="font-medium">Choose a tenant to continue</p>
              <p className="text-sm text-muted-foreground">Pick the tenant above whose students you want to register.</p>
            </Card>
          ) : ready ? (
            <PublishedForms key={`l-${tenantId}`} tenantId={tenantId} />
          ) : null}
        </TabsContent>
      </Tabs>
    </div>
  );
}