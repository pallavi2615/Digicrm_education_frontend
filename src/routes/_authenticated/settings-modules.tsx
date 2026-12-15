import { useCallback, useEffect, useMemo, useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { RoleGuard, ADMINS } from "@/components/role-guard";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Boxes, Loader2, Plus, Pencil, AlertTriangle, CheckCircle2, ArrowUp, ArrowDown, Save, PowerOff, Users } from "lucide-react";
import { toast } from "sonner";
import {
  tenantModulesApi as api, MODULE_CATEGORIES,
  type ModuleRow, type AvailableModule, type RoleInfo, type RoleModule,
} from "@/lib/tenant-modules.api";

export const Route = defineRoute("/_authenticated/settings-modules")({
  head: () => ({ meta: [{ title: "Modules — DigiCRM AI" }] }),
  component: () => (
    <RoleGuard allow={ADMINS} module="settings-modules" label="Modules">
      <ModulesAdmin />
    </RoleGuard>
  ),
});

const selectCls = "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30";
const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

function ModulesAdmin() {
  const { isSuperAdmin } = useAuth();
  return (
    <div className="p-6 space-y-5">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><Boxes className="h-5 w-5" /></div>
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>Modules</h1>
          <p className="text-sm text-muted-foreground">Manage the module catalog, assign modules to roles, and choose which modules your workspace uses.</p>
        </div>
      </div>

      {/* Super admin: global catalog only. Tenant admin: activation + own menu order only. */}
      {isSuperAdmin ? <SuperAdminTabs /> : <TenantTabs />}
    </div>
  );
}

// ───────── Super admin: catalog + role-wise access ─────────
function SuperAdminTabs() {
  const [tab, setTab] = useState<"catalog" | "roles">("catalog");
  const tabs = [
    { key: "catalog" as const, label: "Module catalog", icon: Boxes },
    { key: "roles" as const, label: "Role access", icon: Users },
  ];
  return (
    <div className="space-y-4">
      <div className="flex gap-1 border-b">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 px-3 py-2 text-sm -mb-px border-b-2 transition-colors ${tab === t.key ? "border-primary text-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            <t.icon className="h-4 w-4" />{t.label}
          </button>
        ))}
      </div>
      {tab === "catalog" ? <CatalogTab canAdd /> : <RoleAccessTab />}
    </div>
  );
}

// ───────── Tenant admin: workspace modules ─────────
// Role-wise access is global now (platform admin only), so it is not shown here.
function TenantTabs() {
  return <WorkspaceTab />;
}

// ───────── Catalog (platform admin) ─────────
// canAdd mirrors the backend rule: POST /tenants/add-module is for super_admin only.
function CatalogTab({ canAdd }: { canAdd: boolean }) {
  const [rows, setRows] = useState<ModuleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dlg, setDlg] = useState<{ module: ModuleRow | null } | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setRows((await api.listAll()).modules); }
    catch (e) { setError(errMsg(e)); setRows([]); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{rows.length} module(s) in the catalog</p>
        {canAdd && <Button size="sm" onClick={() => setDlg({ module: null })}><Plus className="h-4 w-4 mr-1" />Add module</Button>}
      </div>

      {loading && <Card className="p-10 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></Card>}
      {error && <Card className="p-4 border-destructive/40 bg-destructive/5 text-sm text-destructive flex gap-2"><AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />{error}</Card>}

      {!loading && !error && (
        <Card className="overflow-hidden">
          <ul className="divide-y">
            {rows.map((m) => (
              <li key={m.id} className="px-4 py-3 flex items-center gap-3 hover:bg-muted/20">
                <span className="w-8 text-xs text-muted-foreground tabular-nums">{m.sort_order}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium flex items-center gap-2">
                    {m.name}
                    {!m.is_active && <Badge variant="secondary">inactive</Badge>}
                    {m.is_always_on && <Badge variant="outline" className="font-normal">always on</Badge>}
                    {m.is_core && <Badge variant="outline" className="font-normal">core</Badge>}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs text-muted-foreground">
                    <code className="font-mono">{m.key}</code>
                    <span>{m.category ?? "—"}</span>
                    {m.parent_key && <span>under {m.parent_key}</span>}
                    {m.url_path && <code className="font-mono">{m.url_path}</code>}
                    {m.dependencies.length > 0 && <span>needs {m.dependencies.join(", ")}</span>}
                  </div>
                </div>
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setDlg({ module: m })}><Pencil className="h-3.5 w-3.5" /></Button>
              </li>
            ))}
            {rows.length === 0 && <li className="p-6 text-sm text-center text-muted-foreground">{canAdd ? "No modules yet. Add the first one." : "No modules in the catalog."}</li>}
          </ul>
        </Card>
      )}

      {dlg && (dlg.module || canAdd) && <ModuleDialog module={dlg.module} all={rows} onClose={() => setDlg(null)} onSaved={() => { setDlg(null); load(); }} />}
    </div>
  );
}

function ModuleDialog({ module, all, onClose, onSaved }: { module: ModuleRow | null; all: ModuleRow[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    key: module?.key ?? "", name: module?.name ?? "", description: module?.description ?? "",
    icon: module?.icon ?? "Circle", category: module?.category ?? "core",
    sort_order: module?.sort_order ?? (all.at(-1)?.sort_order ?? 0) + 1,
    parent_key: module?.parent_key ?? "", url_path: module?.url_path ?? "",
    dependencies: (module?.dependencies ?? []).join(", "),
    is_core: module?.is_core ?? false, default_enabled: module?.default_enabled ?? false,
    is_active: module?.is_active ?? true, is_always_on: module?.is_always_on ?? false,
  });
  // Add flow: the role is chosen FIRST; the new module is then saved against that role (global, all tenants).
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [rolesLoading, setRolesLoading] = useState(!module);
  const [role, setRole] = useState("");
  useEffect(() => {
    if (module) return;
    api.listRoles()
      .then((r) => setRoles(r.roles))
      .catch((e) => setErr(errMsg(e)))
      .finally(() => setRolesLoading(false));
  }, [module]);
  const { isSuperAdmin } = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  async function save() {
    if (!module && !isSuperAdmin) return setErr("Only super admin can add modules");
    if (!module && !role) return setErr("Select a role first");
    if (!module && f.key.trim().length < 2) return setErr("Key must be at least 2 characters");
    if (f.name.trim().length < 2) return setErr("Name must be at least 2 characters");
    const deps = f.dependencies.split(",").map((x) => x.trim()).filter(Boolean);
    const body = {
      name: f.name.trim(), description: f.description.trim() || null, icon: f.icon.trim() || "Circle",
      category: f.category, sort_order: Number(f.sort_order) || 0,
      parent_key: f.parent_key || null, url_path: f.url_path.trim() || null, dependencies: deps,
      is_core: f.is_core, default_enabled: f.default_enabled, is_active: f.is_active, is_always_on: f.is_always_on,
    };
    setBusy(true); setErr("");
    try {
      if (module) {
        await api.update(module.id, body);
        toast.success("Module updated");
      } else {
        const res = await api.add({ key: f.key.trim(), ...body, role });
        toast.success(res.assigned_role ? `Module added to ${res.assigned_role.label}` : "Module added", {
          description: res.assigned_role ? "Users with this role will see it in their sidebar after the next page load." : undefined,
        });
      }
      onSaved();
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  }

  const toggles: { k: "is_active" | "is_core" | "default_enabled" | "is_always_on"; label: string; hint: string }[] = [
    { k: "is_active", label: "Active", hint: "Inactive modules are hidden from every tenant." },
    { k: "is_always_on", label: "Always on", hint: "Informational label only. Tenants and roles can still switch it on/off." },
    { k: "is_core", label: "Core", hint: "Part of the base product." },
    { k: "default_enabled", label: "Enabled by default", hint: "Pre-selected for new tenants." },
  ];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{module ? `Edit ${module.name}` : "Add module"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          {err && <p className="text-sm text-destructive rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2">{err}</p>}
          {!module && (
            <div className="space-y-1 rounded-lg border border-primary/30 bg-primary/5 p-3">
              <Label>Step 1 · Select role</Label>
              <select className={selectCls} value={role} disabled={rolesLoading} onChange={(e) => { setRole(e.target.value); setErr(""); }}>
                <option value="">{rolesLoading ? "Loading roles…" : "Choose a role"}</option>
                {roles.map((r) => <option key={r.name} value={r.name}>{r.label} ({r.name})</option>)}
              </select>
              <p className="text-xs text-muted-foreground">This module (and anything it depends on) will be assigned to the selected role for every tenant.</p>
            </div>
          )}
          <div className={`space-y-4 ${!module && !role ? "opacity-50 pointer-events-none select-none" : ""}`} aria-disabled={!module && !role}>
          {!module && <p className="text-sm font-medium">Step 2 · Module details</p>}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Name</Label><Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Student Management" /></div>
            <div className="space-y-1">
              <Label>Key</Label>
              <Input value={f.key} disabled={!!module} onChange={(e) => set("key", e.target.value)} placeholder="student_management" />
              {module && <p className="text-xs text-muted-foreground">The key can’t be changed after creation.</p>}
            </div>
            <div className="space-y-1">
              <Label>Category</Label>
              <select className={selectCls} value={f.category} onChange={(e) => set("category", e.target.value)}>
                {[...new Set([...MODULE_CATEGORIES, f.category])].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="space-y-1"><Label>Order</Label><Input type="number" value={f.sort_order} onChange={(e) => set("sort_order", Number(e.target.value))} /></div>
            <div className="space-y-1"><Label>Icon (lucide name)</Label><Input value={f.icon} onChange={(e) => set("icon", e.target.value)} placeholder="GraduationCap" /></div>
            <div className="space-y-1"><Label>URL path</Label><Input value={f.url_path} onChange={(e) => set("url_path", e.target.value)} placeholder="/students/all" /></div>
            <div className="space-y-1">
              <Label>Parent module</Label>
              <select className={selectCls} value={f.parent_key} onChange={(e) => set("parent_key", e.target.value)}>
                <option value="">None (top level)</option>
                {all.filter((m) => m.key !== module?.key).map((m) => <option key={m.id} value={m.key}>{m.name} ({m.key})</option>)}
              </select>
            </div>
            <div className="space-y-1"><Label>Depends on (keys, comma separated)</Label><Input value={f.dependencies} onChange={(e) => set("dependencies", e.target.value)} placeholder="crm_core, leads" /></div>
          </div>
          <div className="space-y-1"><Label>Description</Label><Textarea rows={2} value={f.description} onChange={(e) => set("description", e.target.value)} /></div>
          <div className="grid sm:grid-cols-2 gap-3">
            {toggles.map((t) => (
              <label key={t.k} className="flex items-center gap-3 rounded-lg border p-3 cursor-pointer">
                <Switch checked={f[t.k]} onCheckedChange={(v) => set(t.k, v)} />
                <span><span className="text-sm font-medium">{t.label}</span><span className="block text-xs text-muted-foreground">{t.hint}</span></span>
              </label>
            ))}
          </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy || (!module && !role)}>{busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}{module ? "Save changes" : "Add module"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ───────── Workspace (tenant admin) ─────────
function WorkspaceTab() {
  const [rows, setRows] = useState<AvailableModule[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [orders, setOrders] = useState<Record<string, number>>({});
  const [orderDirty, setOrderDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const mods = (await api.listAvailable()).modules;
      setRows(mods); setPicked(new Set());
      setOrders(Object.fromEntries(mods.map((m) => [m.key, m.sort_order]))); setOrderDirty(false);
    } catch (e) { setError(errMsg(e)); setRows([]); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const byKey = useMemo(() => new Map(rows.map((m) => [m.key, m])), [rows]);
  const toggle = (key: string) => setPicked((p) => { const n = new Set(p); n.has(key) ? n.delete(key) : n.add(key); return n; });

  // Show which extra modules the backend will pull in as dependencies.
  const willAlsoEnable = useMemo(() => {
    const out = new Set<string>();
    const walk = (k: string) => {
      for (const d of byKey.get(k)?.dependencies ?? []) {
        if (!byKey.get(d)?.is_enabled && !picked.has(d) && !out.has(d)) { out.add(d); walk(d); }
      }
    };
    picked.forEach(walk);
    return [...out];
  }, [picked, byKey]);

  // Enabled modules, grouped as they appear in the sidebar (same category + same parent).
  const siblings = useCallback((m: AvailableModule) =>
    rows.filter((r) => r.is_enabled && r.category === m.category && r.parent_key === m.parent_key)
      .sort((a, b) => (orders[a.key] - orders[b.key]) || a.id - b.id), [rows, orders]);

  function move(m: AvailableModule, dir: -1 | 1) {
    const sibs = siblings(m);
    const i = sibs.findIndex((s) => s.key === m.key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= sibs.length) return;
    const base = Math.min(...sibs.map((s) => orders[s.key]));
    [sibs[i], sibs[j]] = [sibs[j], sibs[i]];
    setOrders((o) => { const n = { ...o }; sibs.forEach((s, k) => { n[s.key] = base + k; }); return n; });
    setOrderDirty(true);
  }

  async function activate() {
    setBusy(true);
    try {
      const res = await api.activate([...picked]);
      toast.success(`${res.added_modules.length} module(s) enabled`, {
        description: "Reload to see them in the sidebar.",
        action: { label: "Reload", onClick: () => window.location.reload() },
      });
      await load();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }

  async function deactivate(m: AvailableModule) {
    if (!confirm(`Disable "${m.name}" for this workspace? It will disappear from the sidebar.`)) return;
    setBusy(true);
    try {
      await api.deactivate([m.key]);
      toast.success(`${m.name} disabled`, { action: { label: "Reload", onClick: () => window.location.reload() } });
      await load();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }

  async function saveOrder() {
    setBusy(true);
    try {
      const enabled = rows.filter((r) => r.is_enabled).map((r) => r.key);
      await api.setOrder(Object.fromEntries(enabled.map((k) => [k, orders[k]])));
      toast.success("Menu order saved", { action: { label: "Reload", onClick: () => window.location.reload() } });
      setOrderDirty(false);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }

  if (loading) return <Card className="p-10 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></Card>;
  if (error) return (
    <Card className="p-4 border-destructive/40 bg-destructive/5 text-sm space-y-1">
      <p className="font-medium text-destructive flex items-center gap-2"><AlertTriangle className="h-4 w-4" />Couldn’t load workspace modules</p>
      <p className="text-muted-foreground">{error}</p>
    </Card>
  );

  // Show enabled modules in their saved order, then the not-yet-enabled ones.
  const sorted = [...rows].sort((a, b) =>
    Number(b.is_enabled) - Number(a.is_enabled) || (a.category ?? "").localeCompare(b.category ?? "") ||
    (orders[a.key] - orders[b.key]) || a.id - b.id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted-foreground">{rows.filter((m) => m.is_enabled).length} of {rows.length} enabled</p>
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" onClick={saveOrder} disabled={busy || !orderDirty}><Save className="h-4 w-4 mr-1" />Save order</Button>
          <Button size="sm" onClick={activate} disabled={busy || picked.size === 0}>
            {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}Enable {picked.size || ""} selected
          </Button>
        </div>
      </div>
      {willAlsoEnable.length > 0 && <p className="text-xs text-muted-foreground">Also enabled as dependencies: {willAlsoEnable.join(", ")}</p>}
      <Card className="overflow-hidden">
        <ul className="divide-y">
          {sorted.map((m) => {
            const sibs = m.is_enabled ? siblings(m) : [];
            const idx = sibs.findIndex((s) => s.key === m.key);
            return (
              <li key={m.id} className="px-4 py-3 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium flex items-center gap-2">{m.name}<Badge variant="outline" className="font-normal">{m.category}</Badge>{m.is_always_on && <Badge variant="secondary" className="font-normal">always on</Badge>}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    <code className="font-mono">{m.key}</code>
                    {m.description ? ` · ${m.description}` : ""}
                    {m.dependencies.length > 0 ? ` · needs ${m.dependencies.join(", ")}` : ""}
                  </p>
                </div>
                {m.is_enabled && (
                  <div className="flex">
                    <Button size="icon" variant="ghost" className="h-8 w-8" disabled={idx <= 0} onClick={() => move(m, -1)} aria-label={`Move ${m.name} up`}><ArrowUp className="h-3.5 w-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" disabled={idx < 0 || idx >= sibs.length - 1} onClick={() => move(m, 1)} aria-label={`Move ${m.name} down`}><ArrowDown className="h-3.5 w-3.5" /></Button>
                  </div>
                )}
                {m.is_enabled ? (
                  <div className="flex items-center gap-2">
                    <Badge className="gap-1"><CheckCircle2 className="h-3 w-3" />Enabled</Badge>
                    <Button size="sm" variant="outline" className="h-8" disabled={busy} onClick={() => deactivate(m)}>
                      <PowerOff className="h-3.5 w-3.5 mr-1" />Disable
                    </Button>
                  </div>
                ) : (
                  <Switch checked={picked.has(m.key)} onCheckedChange={() => toggle(m.key)} aria-label={`Enable ${m.name}`} />
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

// ───────── Role access (super admin, global) ─────────
// GET /role-module-roles · GET /role-modules/{role} · POST /role-modules
// Assignment is global: it applies to the role in every tenant and drives that role's sidebar (/my-modules).
function RoleAccessTab() {
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [role, setRole] = useState("");
  const [mods, setMods] = useState<RoleModule[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [loadingRoles, setLoadingRoles] = useState(true);
  const [loadingMods, setLoadingMods] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadRoles = useCallback(async () => {
    setLoadingRoles(true); setError("");
    try {
      const r = (await api.listRoles()).roles;
      setRoles(r);
      setRole((cur) => cur || r[0]?.name || "");
    } catch (e) { setError(errMsg(e)); setRoles([]); }
    finally { setLoadingRoles(false); }
  }, []);
  useEffect(() => { loadRoles(); }, [loadRoles]);

  useEffect(() => {
    if (!role) return;
    let live = true;
    setLoadingMods(true); setError("");
    api.getRoleModules(role)
      .then((res) => {
        if (!live) return;
        setMods(res.modules);
        const keys = new Set(res.assigned_modules);
        setPicked(keys); setSaved(keys);
      })
      .catch((e) => { if (live) { setError(errMsg(e)); setMods([]); } })
      .finally(() => { if (live) setLoadingMods(false); });
    return () => { live = false; };
  }, [role]);

  const byKey = useMemo(() => new Map(mods.map((m) => [m.key, m])), [mods]);
  const dirty = picked.size !== saved.size || [...picked].some((k) => !saved.has(k));

  // "Always on" is informational only: a role sees exactly the modules ticked here.
  const toggle = (m: RoleModule) => {
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(m.key)) {
        n.delete(m.key);
        // un-ticking a parent also removes its children (they would have nowhere to show)
        mods.filter((c) => c.parent_key === m.key).forEach((c) => n.delete(c.key));
      } else {
        n.add(m.key);
        // ticking a child also ticks its parent chain
        let up = m.parent_key;
        while (up && byKey.has(up)) { n.add(up); up = byKey.get(up)!.parent_key; }
      }
      return n;
    });
  };

  const grouped = useMemo(() => {
    const g = new Map<string, RoleModule[]>();
    [...mods].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id).forEach((m) => {
      const c = m.category ?? "other";
      g.set(c, [...(g.get(c) ?? []), m]);
    });
    return [...g.entries()];
  }, [mods]);

  const depth = (m: RoleModule) => { let d = 0, p = m.parent_key; while (p && byKey.has(p) && d < 5) { d++; p = byKey.get(p)!.parent_key; } return d; };

  const selectable = mods.map((m) => m.key);
  const current = roles.find((r) => r.name === role);

  async function save() {
    setBusy(true);
    try {
      const res = await api.saveRoleModules(role, [...picked]);
      toast.success(`${res.role.label}: ${res.total} module(s) assigned`, {
        description: "The role sees the new menu after their next page load.",
      });
      const keys = new Set(res.modules);
      setPicked(keys); setSaved(keys);
      loadRoles();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }

  if (loadingRoles) return <Card className="p-10 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></Card>;
  if (error && roles.length === 0) return (
    <Card className="p-4 border-destructive/40 bg-destructive/5 text-sm space-y-1">
      <p className="font-medium text-destructive flex items-center gap-2"><AlertTriangle className="h-4 w-4" />Couldn’t load roles</p>
      <p className="text-muted-foreground">{error}</p>
    </Card>
  );

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <div className="grid sm:grid-cols-[minmax(0,320px)_1fr] gap-3 items-end">
          <div className="space-y-1">
            <Label>Role</Label>
            <select className={selectCls} value={role}
              onChange={(e) => { if (dirty && !confirm("Discard unsaved changes for this role?")) return; setRole(e.target.value); }}>
              {roles.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.label}{r.is_custom ? " (custom)" : ""} — {r.assigned_modules_count ?? 0} module(s)
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 sm:justify-end flex-wrap">
            <Button size="sm" variant="outline" disabled={busy || loadingMods} onClick={() => setPicked(new Set(selectable))}>Select all</Button>
            <Button size="sm" variant="outline" disabled={busy || loadingMods} onClick={() => setPicked(new Set())}>Clear</Button>
            <Button size="sm" disabled={busy || loadingMods || !dirty} onClick={save}>
              {busy ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}Save access
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Pick a role, tick the modules it should see, then save. The assignment is global (all tenants) and decides that role’s sidebar.
          A role with nothing assigned sees no modules in its sidebar (“always on” does not bypass this). Ticking a sub-module also ticks its parent; dependencies are added automatically on save.
          {current && ` Currently editing: ${current.label}.`}
        </p>
      </Card>

      {error && roles.length > 0 && <Card className="p-3 border-destructive/40 bg-destructive/5 text-sm text-destructive flex gap-2"><AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />{error}</Card>}

      {loadingMods ? (
        <Card className="p-10 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></Card>
      ) : mods.length === 0 ? (
        <Card className="p-6 text-sm text-center text-muted-foreground">No active modules in the catalog yet.</Card>
      ) : (
        grouped.map(([cat, items]) => (
          <Card key={cat} className="overflow-hidden">
            <div className="px-4 py-2 bg-muted/30 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{cat}</div>
            <ul className="divide-y">
              {items.map((m) => {
                const on = picked.has(m.key);
                return (
                  <li key={m.id} className="px-4 py-2.5 flex items-center gap-3" style={{ paddingLeft: 16 + depth(m) * 24 }}>
                    <Checkbox checked={on} disabled={busy} onCheckedChange={() => toggle(m)} aria-label={`Allow ${m.name}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{m.name}</p>
                      <p className="text-xs text-muted-foreground"><code className="font-mono">{m.key}</code>{m.url_path ? ` · ${m.url_path}` : ""}</p>
                    </div>
                    {m.is_always_on && <Badge variant="outline" className="font-normal">always on</Badge>}
                  </li>
                );
              })}
            </ul>
          </Card>
        ))
      )}
    </div>
  );
}