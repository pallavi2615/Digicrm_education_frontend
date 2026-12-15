// Loads the tenant branding once (GET /api/v1/onboarding/my-branding) and applies its colours app-wide.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { apiFetch } from "@/lib/api";
import { applyBrandTheme, cacheBrandColors, clearBrandTheme, readCachedBrandColors, type BrandColors } from "@/lib/brand-theme";

export type Branding = {
  workspace_name: string | null;
  logo: string | null;
  primary_color?: string | null;
  secondary_color?: string | null;
};

const EMPTY: Branding = { workspace_name: null, logo: null };
const BrandingContext = createContext<Branding>(EMPTY);

export function BrandingProvider({ children }: { children: ReactNode }) {
  const [branding, setBranding] = useState<Branding>(() => {
    const cached = readCachedBrandColors();
    if (cached) applyBrandTheme(cached); // no flash of the default theme
    return { ...EMPTY, ...(cached ?? {}) };
  });

  useEffect(() => {
    let mounted = true;
    apiFetch<Branding>("/api/v1/onboarding/my-branding")
      .then((res) => {
        if (!mounted || !res) return;
        setBranding(res);
        const colors: BrandColors = { primary_color: res.primary_color, secondary_color: res.secondary_color };
        applyBrandTheme(colors);
        cacheBrandColors(colors);
      })
      .catch((err) => console.error("Failed to load branding:", err));
    return () => { mounted = false; clearBrandTheme(); };
  }, []);

  return <BrandingContext.Provider value={branding}>{children}</BrandingContext.Provider>;
}

export const useBranding = () => useContext(BrandingContext);
