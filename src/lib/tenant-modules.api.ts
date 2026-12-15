// src/lib/tenant-modules.api.ts
// Typed client for the FastAPI router mounted at /tenants (module catalog + tenant activation).
// Assumes the router is included under /api/v1 (same prefix your sidebar already uses for /my-modules).
import { apiFetch } from "@/lib/api";

const BASE = "/api/v1/tenants";

// ───────── Types ─────────
export type ModuleRow = {
  id: number;
  key: string;
  name: string;
  description: string | null;
  icon: string | null;
  category: string | null;
  is_core: boolean;
  default_enabled: boolean;
  is_active: boolean;
  is_always_on: boolean;
  dependencies: string[];
  sort_order: number;
  parent_key: string | null;
  url_path: string | null;
};

export type AvailableModule = ModuleRow & { is_enabled: boolean; default_sort_order?: number };

/** Role-wise module assignment. GLOBAL: applies to the role in every tenant (platform admin only). */
export type RoleInfo = { id?: number; name: string; label: string; is_custom: boolean; assigned_modules_count?: number };
export type RoleModule = ModuleRow & { is_assigned: boolean; is_enabled_for_tenant?: boolean | null };
export type RoleModulesResponse = {
  role: RoleInfo;
  assigned_modules: string[];
  /** Assigned modules only (shown in the upper section of the screen). */
  assigned_module_details: RoleModule[];
  /** Not-yet-assigned active modules. */
  available_modules: RoleModule[];
  /** All active modules, assigned first. */
  modules: RoleModule[];
  total: number;
  assigned_count: number;
  unassigned_count: number;
  assignment_scope: "global";
};

/** Returned by add-module when `role` was sent. */
export type AssignedRole = RoleInfo & { modules: string[] };

export type AddModulePayload = {
  key: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  category?: string | null;
  is_core?: boolean;
  default_enabled?: boolean;
  is_active?: boolean;
  is_always_on?: boolean;
  dependencies?: string[];
  sort_order?: number;
  parent_key?: string | null;
  url_path?: string | null;
  /** Optional role name: the new module (and its dependencies) is assigned globally to this role. */
  role?: string | null;
};

/** Every field optional: only changed fields are sent (backend uses exclude_unset). */
export type UpdateModulePayload = Partial<Omit<AddModulePayload, "key" | "role">>;

/** Sidebar tree returned by GET /my-modules. */
export type MyModuleNode = {
  key: string;
  title: string;
  icon: string;
  url: string;
  parent_key: string | null;
  category: string;
  sort_order: number;
  children: MyModuleNode[];
};
export type MyModuleGroup = { key: string; label: string; icon: string; items: MyModuleNode[] };

export const MODULE_CATEGORIES = [
  "core", "sales", "fintech", "education", "marketing", "support", "ops", "analytics", "system", "admin",
] as const;

// ───────── Calls ─────────
const json = (body: unknown, method = "POST"): RequestInit => ({ method, body: JSON.stringify(body) });

export const tenantModulesApi = {
  /** Platform admin: whole catalog, including inactive modules. */
  listAll: () => apiFetch<{ modules: ModuleRow[]; total: number }>(`${BASE}/all-modules`),

  /** Platform admin only (super_admin, or admin of tenant 1). Duplicate key OR name returns 409. If `role` is sent, the module is also assigned to that role globally. */
  add: (p: AddModulePayload) =>
    apiFetch<{ success: boolean; message: string; module: ModuleRow; assigned_role: AssignedRole | null }>(`${BASE}/add-module`, json(p)),

  /** Platform admin: edit a catalog module. */
  update: (id: number, p: UpdateModulePayload) =>
    apiFetch<{ success: boolean; message: string; module: ModuleRow }>(`${BASE}/update-module/${id}`, json(p, "PUT")),

  /** Current tenant: active catalog modules + is_enabled flag (driven only by tenant.enabled_modules; is_always_on is informational). */
  listAvailable: () =>
    apiFetch<{ modules: AvailableModule[]; total: number; enabled_count: number }>(`${BASE}/available-modules`),

  /** Current tenant (admin): save menu order for this tenant only. Body: { module_key: position }. */
  setOrder: (order: Record<string, number>) =>
    apiFetch<{ success: boolean; order: Record<string, number> }>(`${BASE}/my-module-order`, json({ order }, "PUT")),

  /** Current tenant (admin): enable modules. Dependencies are added automatically; always-on modules are NOT auto-enabled. */
  activate: (modules: string[]) =>
    apiFetch<{ success: boolean; message: string; modules: string[]; added_modules: string[]; total_enabled: number }>(
      `${BASE}/activate-modules`,
      json({ modules }),
    ),

  /** Current tenant (admin): disable modules. Backend only blocks modules that other enabled modules depend on (is_always_on no longer blocks it). */
  deactivate: (modules: string[]) =>
    apiFetch<{ success: boolean; message: string; modules: string[]; removed_modules: string[]; total_enabled: number }>(
      `${BASE}/deactivate-modules`,
      json({ modules }),
    ),

  // ── Global role-wise module access (platform admin only; no tenant needed) ──

  /** All roles from the roles table, with assigned_modules_count. */
  listRoles: () => apiFetch<{ roles: RoleInfo[]; total: number }>(`${BASE}/role-module-roles`),

  /** One role's modules: assigned_module_details (upper section) + available_modules (rest). */
  getRoleModules: (role: string) =>
    apiFetch<RoleModulesResponse>(`${BASE}/role-modules/${encodeURIComponent(role)}`),

  /** Replace the role's global module list. Active dependencies are added automatically by the backend. */
  saveRoleModules: (role: string, modules: string[]) =>
    apiFetch<{ success: boolean; message: string; role: RoleInfo; modules: string[]; total: number; assignment_scope: "global" }>(
      `${BASE}/role-modules`,
      json({ role, modules }),
    ),

  /** Sidebar menu tree. Non-super-admin users get exactly their role's globally assigned modules (+ parents); nothing assigned = empty menu. */
  getMyModules: () => apiFetch<{ modules: MyModuleGroup[] }>(`${BASE}/my-modules`),
};