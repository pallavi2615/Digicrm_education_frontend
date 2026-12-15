// Tenant brand theme: turns the two colours from GET /api/v1/onboarding/my-branding
// ({ primary_color, secondary_color }) into CSS variables on <html>.
//
//   primary_color   -> sidebar surface (gradient) + brand surface
//   secondary_color -> accent: active menu item, buttons / links / focus ring (--primary)
//
// Text colours are picked automatically (WCAG contrast) so a light brand colour
// gets dark text and a dark brand colour gets light text.

export type BrandColors = { primary_color?: string | null; secondary_color?: string | null };

const CACHE_KEY = "brand_colors";
type RGB = [number, number, number];

/** "#abc" | "#aabbcc" -> RGB, otherwise null (so invalid values are ignored). */
export function parseHex(input?: string | null): RGB | null {
  if (!input) return null;
  const m = input.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toHex = ([r, g, b]: RGB) => "#" + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgba = ([r, g, b]: RGB, a: number) => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`;

const WHITE: RGB = [255, 255, 255];
const INK: RGB = [15, 23, 42]; // slate-900

function luminance([r, g, b]: RGB) {
  const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const contrast = (a: RGB, b: RGB) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
/** White or dark ink, whichever reads better on `bg`. */
const readableOn = (bg: RGB): RGB => (contrast(bg, WHITE) >= contrast(bg, INK) ? WHITE : INK);

const VARS = [
  "--brand-primary", "--brand-secondary", "--brand-secondary-fg",
  "--brand-sidebar-from", "--brand-sidebar-to", "--brand-sidebar-fg", "--brand-sidebar-fg-strong",
  "--brand-sidebar-muted", "--brand-sidebar-hover", "--brand-sidebar-border",
  "--primary", "--primary-foreground", "--primary-glow", "--ring", "--sidebar-primary", "--sidebar-primary-foreground", "--sidebar-ring",
];

export function clearBrandTheme() {
  const el = document.documentElement;
  VARS.forEach((v) => el.style.removeProperty(v));
}

/** Applies the theme. Missing/invalid colours simply leave the default theme in place. */
export function applyBrandTheme(colors: BrandColors | null | undefined) {
  clearBrandTheme();
  if (!colors) return;
  const el = document.documentElement;
  const set = (k: string, v: string) => el.style.setProperty(k, v);

  const primary = parseHex(colors.primary_color);
  const secondary = parseHex(colors.secondary_color);

  if (primary) {
    const fg = readableOn(primary);
    const light = fg === INK; // light surface -> dark text
    set("--brand-primary", toHex(primary));
    set("--brand-sidebar-from", toHex(primary));
    // gentle vertical depth: slightly darker at the bottom
    set("--brand-sidebar-to", toHex(mix(primary, [0, 0, 0], light ? 0.12 : 0.38)));
    set("--brand-sidebar-fg", rgba(fg, 0.78));
    set("--brand-sidebar-fg-strong", toHex(fg));
    set("--brand-sidebar-muted", rgba(fg, 0.55));
    set("--brand-sidebar-hover", rgba(fg, light ? 0.08 : 0.12));
    set("--brand-sidebar-border", rgba(fg, light ? 0.14 : 0.12));
  }

  if (secondary) {
    const fg = readableOn(secondary);
    set("--brand-secondary", toHex(secondary));
    set("--brand-secondary-fg", toHex(fg));
    // whole app accent (buttons, links, focus ring, sidebar-primary)
    set("--primary", toHex(secondary));
    set("--primary-foreground", toHex(fg));
    set("--primary-glow", toHex(mix(secondary, WHITE, 0.25)));
    set("--ring", toHex(secondary));
    set("--sidebar-primary", toHex(secondary));
    set("--sidebar-primary-foreground", toHex(fg));
    set("--sidebar-ring", toHex(secondary));
  }
}

/** Last-used colours, applied before the network call returns so the layout does not flash the default theme. */
export function readCachedBrandColors(): BrandColors | null {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); } catch { return null; }
}
export function cacheBrandColors(colors: BrandColors) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ primary_color: colors.primary_color ?? null, secondary_color: colors.secondary_color ?? null })); } catch { /* storage full / disabled */ }
}
