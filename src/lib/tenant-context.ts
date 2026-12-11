/** Tenant data filter per browser document. Reload current page to discard stale query data. */
export const ACTIVE_TENANT_KEY = "digicrm.active_tenant";

export function isStoredSuperAdmin(): boolean {
  try {
    const user = JSON.parse(localStorage.getItem("user") ?? "null");
    return user?.role === "super_admin" || user?.roles?.includes("super_admin") === true;
  } catch { return false; }
}

function readSelection(): string | null {
  if (typeof window === "undefined") return null;
  const value = localStorage.getItem(ACTIVE_TENANT_KEY);
  return value && /^[1-9]\d{0,9}$/.test(value) ? value : null;
}

let documentSelection = readSelection();

export function activeTenantId(): string | null {
  return isStoredSuperAdmin() ? documentSelection : null;
}

export function tenantHeaders(): Record<string, string> {
  const tenantId = activeTenantId();
  return tenantId ? { "X-Tenant-ID": tenantId } : {};
}

export function resetTenantSelection() {
  documentSelection = null;
  localStorage.removeItem(ACTIVE_TENANT_KEY);
}

function clearWorkspaceStorage() {
  // Invalidate legacy cached permission data, not the SuperAdmin's CRM choice.
  localStorage.removeItem("permissions");
}

export function switchTenant(id: string | null) {
  if (!isStoredSuperAdmin() || (id !== null && !/^[1-9]\d{0,9}$/.test(id))) return;
  if (id === documentSelection) return;
  // Retain the old request context until this document is destroyed.
  if (id) localStorage.setItem(ACTIVE_TENANT_KEY, id);
  else localStorage.removeItem(ACTIVE_TENANT_KEY);
  clearWorkspaceStorage();
  window.location.reload();
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === ACTIVE_TENANT_KEY && isStoredSuperAdmin() && readSelection() !== documentSelection) {
      clearWorkspaceStorage();
      window.location.reload();
    }
  });
}
