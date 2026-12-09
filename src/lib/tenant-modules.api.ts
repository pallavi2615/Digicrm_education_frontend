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

export type AvailableModule = ModuleRow & { is_enabled: boolean };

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
};

/** Every field optional: only changed fields are sent (backend uses exclude_unset). */
export type UpdateModulePayload = Partial<Omit<AddModulePayload, "key">>;

export const MODULE_CATEGORIES = [
  "core", "sales", "fintech", "education", "marketing", "support", "ops", "analytics", "system", "admin",
] as const;

// ───────── Calls ─────────
const json = (body: unknown, method = "POST"): RequestInit => ({ method, body: JSON.stringify(body) });

export const tenantModulesApi = {
  /** Platform admin: whole catalog, including inactive modules. */
  listAll: () => apiFetch<{ modules: ModuleRow[]; total: number }>(`${BASE}/all-modules`),

  /** Platform admin: create a module in the global catalog. */
  add: (p: AddModulePayload) =>
    apiFetch<{ success: boolean; message: string; module: ModuleRow }>(`${BASE}/add-module`, json(p)),

  /** Platform admin: edit a catalog module. */
  update: (id: number, p: UpdateModulePayload) =>
    apiFetch<{ success: boolean; message: string; module: ModuleRow }>(`${BASE}/update-module/${id}`, json(p, "PUT")),

  /** Current tenant: active catalog modules + is_enabled flag. Needs a user that belongs to a tenant. */
  listAvailable: () =>
    apiFetch<{ modules: AvailableModule[]; total: number; enabled_count: number }>(`${BASE}/available-modules`),

  /** Current tenant (admin): save menu order for this tenant only. Body: { module_key: position }. */
  setOrder: (order: Record<string, number>) =>
    apiFetch<{ success: boolean; order: Record<string, number> }>(`${BASE}/my-module-order`, json({ order }, "PUT")),

  /** Current tenant (admin): enable modules. Dependencies are added automatically by the backend. */
  activate: (modules: string[]) =>
    apiFetch<{ success: boolean; message: string; modules: string[]; added_modules: string[]; total_enabled: number }>(
      `${BASE}/activate-modules`,
      json({ modules }),
    ),

  /** Current tenant (admin): disable modules. Backend blocks always-on modules and ones other enabled modules depend on. */
  deactivate: (modules: string[]) =>
    apiFetch<{ success: boolean; message: string; modules: string[]; removed_modules: string[]; total_enabled: number }>(
      `${BASE}/deactivate-modules`,
      json({ modules }),
    ),
};