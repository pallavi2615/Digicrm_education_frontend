// Building blocks that mirror the main dashboard's look (gradient KPI cards, rounded-2xl panels,
// icon-tile section titles, soft status pills, uppercase table headers).
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Loading, ErrorBox } from "@/components/fintech/ui";

export type Tone = "blue" | "green" | "orange" | "purple" | "red" | "amber" | "cyan";
export const TONES: Record<Tone, { card: string; soft: string; text: string; pill: string }> = {
  blue: { card: "border-blue-500/20 bg-gradient-to-br from-blue-500/10 via-blue-500/[0.03] to-transparent", soft: "bg-blue-500/15 text-blue-500", text: "text-blue-500", pill: "bg-blue-500/15 text-blue-600 dark:text-blue-400" },
  green: { card: "border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-emerald-500/[0.03] to-transparent", soft: "bg-emerald-500/15 text-emerald-500", text: "text-emerald-500", pill: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  orange: { card: "border-orange-500/20 bg-gradient-to-br from-orange-500/10 via-orange-500/[0.03] to-transparent", soft: "bg-orange-500/15 text-orange-500", text: "text-orange-500", pill: "bg-orange-500/15 text-orange-600 dark:text-orange-400" },
  purple: { card: "border-violet-500/20 bg-gradient-to-br from-violet-500/10 via-violet-500/[0.03] to-transparent", soft: "bg-violet-500/15 text-violet-500", text: "text-violet-500", pill: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
  red: { card: "border-red-500/20 bg-gradient-to-br from-red-500/10 via-red-500/[0.03] to-transparent", soft: "bg-red-500/15 text-red-500", text: "text-red-500", pill: "bg-red-500/15 text-red-600 dark:text-red-400" },
  amber: { card: "border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-amber-500/[0.03] to-transparent", soft: "bg-amber-500/15 text-amber-500", text: "text-amber-500", pill: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  cyan: { card: "border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 via-cyan-500/[0.03] to-transparent", soft: "bg-cyan-500/15 text-cyan-500", text: "text-cyan-500", pill: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400" },
};
type Icon = ComponentType<{ className?: string }>;

export const PANEL = "rounded-2xl border border-border/60 bg-card shadow-sm";
export const selectCls = "h-10 rounded-xl border border-border/60 bg-card px-3 text-sm font-medium shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";
export const primaryBtn = "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-medium text-white shadow-md shadow-blue-600/20 hover:bg-blue-500 disabled:opacity-50 disabled:pointer-events-none transition-colors";
export const outlineBtn = "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border/60 bg-card px-3 text-sm font-medium shadow-sm hover:bg-muted disabled:opacity-50 transition-colors";

const AVATAR_TONES = ["bg-blue-500/15 text-blue-600 dark:text-blue-400", "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400", "bg-orange-500/15 text-orange-600 dark:text-orange-400", "bg-violet-500/15 text-violet-600 dark:text-violet-400", "bg-rose-500/15 text-rose-600 dark:text-rose-400", "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400"];
export function Avatar({ name }: { name: string }) {
  let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const text = !parts.length ? "?" : parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : (parts[0][0] + parts[1][0]).toUpperCase();
  return <div className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-[11px] font-bold ${AVATAR_TONES[h % AVATAR_TONES.length]}`}>{text}</div>;
}

export function KpiCard({ title, value, hint, icon: I, tone = "blue" }: { title: string; value: ReactNode; hint?: string; icon: Icon; tone?: Tone }) {
  const t = TONES[tone];
  return (
    <div className={`rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg ${t.card}`}>
      <div className="flex items-center gap-3">
        <div className={`h-12 w-12 shrink-0 rounded-xl flex items-center justify-center ${t.soft}`}><I className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground font-medium">{title}</p>
          <p className="mt-0.5 text-2xl font-bold truncate" style={{ fontFamily: "var(--font-display)" }}>{value}</p>
          {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
        </div>
      </div>
    </div>
  );
}

export function SectionTitle({ icon: I, title, subtitle, tone = "blue" }: { icon: Icon; title: string; subtitle?: string; tone?: Tone }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${TONES[tone].soft}`}><I className="h-4 w-4" /></div>
      <h3 className="text-base font-semibold">{title}{subtitle && <span className="ml-1.5 text-sm font-normal text-muted-foreground">{subtitle}</span>}</h3>
    </div>
  );
}

export function Pill({ tone, children }: { tone: Tone | "slate"; children: ReactNode }) {
  const cls = tone === "slate" ? "bg-muted text-muted-foreground" : TONES[tone].pill;
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}>{children}</span>;
}
export const StatusPill = ({ on }: { on: boolean }) => <Pill tone={on ? "green" : "red"}>{on ? "Active" : "Inactive"}</Pill>;

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <input className="h-10 w-56 rounded-xl border border-border/60 bg-card pl-9 pr-3 text-sm shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function SegTabs<T extends string>({ tabs, value, onChange }: { tabs: { key: T; label: string; icon: Icon; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-xl border border-border/60 bg-muted/40 p-1 shadow-sm">
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <button key={t.key} onClick={() => onChange(t.key)} className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors ${on ? "bg-card text-blue-600 dark:text-blue-400 shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
            <t.icon className="h-4 w-4" />{t.label}
            {t.count !== undefined && <span className={`rounded-full px-1.5 text-[11px] ${on ? "bg-blue-500/15" : "bg-muted"}`}>{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function IconAction({ title, onClick, disabled, children }: { title: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return <button title={title} aria-label={title} onClick={onClick} disabled={disabled} className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40 transition-colors">{children}</button>;
}

export type Col<T> = { key: string; label: string; render: (r: T) => ReactNode; className?: string };

/** Dashboard-style table: bordered rounded box, uppercase header, divided rows, simple pager. */
export function DataTable<T extends { id: number }>({ rows, cols, actions, loading, error, empty, pageSize = 10 }: {
  rows: T[]; cols: Col<T>[]; actions?: (r: T) => ReactNode; loading: boolean; error: string; empty: string; pageSize?: number;
}) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  useEffect(() => { if (page > pages - 1) setPage(pages - 1); }, [pages, page]);

  if (loading && !rows.length) return <div className="py-10"><Loading /></div>;
  if (error) return <ErrorBox message={error} />;
  if (!rows.length) return <div className="min-h-32 flex items-center justify-center text-sm text-muted-foreground text-center py-10">{empty}</div>;

  const view = rows.slice(page * pageSize, (page + 1) * pageSize);
  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-border/60">
        <table className="w-full min-w-[720px]">
          <thead>
            <tr className="bg-muted/40 border-b border-border/60 text-xs uppercase tracking-wide text-muted-foreground">
              {cols.map((c) => <th key={c.key} className={`text-left font-medium px-4 py-2.5 whitespace-nowrap ${c.className ?? ""}`}>{c.label}</th>)}
              {actions && <th className="w-32" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {view.map((r) => (
              <tr key={r.id} className={`hover:bg-muted/30 transition-colors ${loading ? "opacity-60" : ""}`}>
                {cols.map((c) => <td key={c.key} className={`px-4 py-3 text-sm ${c.className ?? ""}`}>{c.render(r)}</td>)}
                {actions && <td className="px-3"><div className="flex justify-end gap-0.5">{actions(r)}</div></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > pageSize && (
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>Showing {page * pageSize + 1}–{Math.min(rows.length, (page + 1) * pageSize)} of {rows.length}</span>
          <div className="flex gap-2">
            <button className={outlineBtn + " !h-8 !px-2"} disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
            <button className={outlineBtn + " !h-8 !px-2"} disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
}
