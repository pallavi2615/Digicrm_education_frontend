// Zoho-CRM-style list view building blocks (toolbar, filter sidebar, dense data grid, bulk bar).
// Used by the college Sessions & Intakes screens.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { Loading, ErrorBox } from "@/components/fintech/ui";
import { cn } from "@/lib/utils";

/* ---------- buttons / inputs ---------- */
const zBtn = "inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-md text-[13px] font-medium whitespace-nowrap transition disabled:opacity-50 disabled:pointer-events-none";
export const zPrimary = `${zBtn} bg-primary text-primary-foreground hover:opacity-90 shadow-sm`;
export const zOutline = `${zBtn} border bg-card hover:bg-muted`;
export const zInput = "h-8 rounded-md border bg-background px-2.5 text-[13px] outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary";

export function ZIcon({ title, onClick, disabled, children }: { title: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return <button title={title} aria-label={title} onClick={(e) => { e.stopPropagation(); onClick(); }} disabled={disabled} className="p-1.5 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40">{children}</button>;
}

/* ---------- small pieces ---------- */
export function StatusDot({ on, onLabel = "Active", offLabel = "Inactive" }: { on: boolean; onLabel?: string; offLabel?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px]">
      <span className={cn("h-2 w-2 rounded-full", on ? "bg-emerald-500" : "bg-slate-400")} />{on ? onLabel : offLabel}
    </span>
  );
}

export function Chip({ tone, children }: { tone: "green" | "blue" | "slate" | "amber" | "red"; children: ReactNode }) {
  const t = { green: "bg-emerald-500/10 text-emerald-700", blue: "bg-blue-500/10 text-blue-700", slate: "bg-slate-500/10 text-slate-600", amber: "bg-amber-500/10 text-amber-700", red: "bg-red-500/10 text-red-700" }[tone];
  return <span className={cn("inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium", t)}>{children}</span>;
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <input className={zInput + " w-56 pl-8"} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/* ---------- toolbar (swaps to a bulk-action bar when rows are selected) ---------- */
export function ListToolbar({ title, count, selectedCount, onClearSelection, bulk, children }: {
  title: string; count: number; selectedCount: number; onClearSelection: () => void; bulk: ReactNode; children: ReactNode;
}) {
  if (selectedCount > 0) {
    return (
      <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-b bg-primary/5">
        <button onClick={onClearSelection} className="p-1 rounded hover:bg-primary/10" aria-label="Clear selection"><X className="h-4 w-4" /></button>
        <span className="text-[13px] font-medium mr-2">{selectedCount} selected</span>
        {bulk}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-b">
      <div className="mr-auto">
        <h2 className="text-[15px] font-semibold leading-tight">{title}</h2>
        <p className="text-[11px] text-muted-foreground">{count} {count === 1 ? "record" : "records"}</p>
      </div>
      {children}
    </div>
  );
}

/* ---------- left filter sidebar ---------- */
export function FilterPanel({ children, onClear, dirty }: { children: ReactNode; onClear: () => void; dirty: boolean }) {
  return (
    <aside className="md:w-56 shrink-0 border-b md:border-b-0 md:border-r bg-muted/20 p-4 space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Filter by</p>
        {dirty && <button onClick={onClear} className="text-[11px] text-primary hover:underline">Clear all</button>}
      </div>
      {children}
    </aside>
  );
}
export function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return <div className="space-y-1.5"><p className="text-[12px] font-semibold">{title}</p><div className="space-y-0.5">{children}</div></div>;
}
export function RadioRow({ label, checked, onSelect, count }: { label: string; checked: boolean; onSelect: () => void; count?: number }) {
  return (
    <label className={cn("flex items-center gap-2 rounded px-1.5 py-1 text-[13px] cursor-pointer hover:bg-muted", checked && "bg-primary/10 text-primary font-medium")}>
      <input type="radio" className="h-3.5 w-3.5 accent-[hsl(var(--primary))]" checked={checked} onChange={onSelect} />
      <span className="truncate">{label}</span>
      {count !== undefined && <span className="ml-auto text-[11px] text-muted-foreground">{count}</span>}
    </label>
  );
}

/* ---------- data grid: sortable, selectable, paginated ---------- */
export type Col<T> = { key: string; label: string; render: (r: T) => ReactNode; sortValue?: (r: T) => string | number; className?: string };

export function DataGrid<T extends { id: number }>({ rows, cols, selected, setSelected, actions, onOpen, loading, error, empty }: {
  rows: T[]; cols: Col<T>[]; selected: number[]; setSelected: (ids: number[]) => void;
  actions?: (r: T) => ReactNode; onOpen?: (r: T) => void; loading: boolean; error: string; empty: string;
}) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [size, setSize] = useState(10);
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    const c = sort && cols.find((x) => x.key === sort.key);
    if (!sort || !c?.sortValue) return rows;
    return [...rows].sort((a, b) => { const x = c.sortValue!(a), y = c.sortValue!(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir; });
  }, [rows, sort, cols]);

  const pages = Math.max(1, Math.ceil(sorted.length / size));
  useEffect(() => { if (page > pages - 1) setPage(pages - 1); }, [pages, page]);
  useEffect(() => { // drop selections that are no longer in the list (after reload / filter)
    const ids = new Set(rows.map((r) => r.id));
    if (selected.some((i) => !ids.has(i))) setSelected(selected.filter((i) => ids.has(i)));
  }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps

  const view = sorted.slice(page * size, (page + 1) * size);
  const allOn = view.length > 0 && view.every((r) => selected.includes(r.id));
  const toggleAll = () => setSelected(allOn ? selected.filter((i) => !view.some((r) => r.id === i)) : Array.from(new Set([...selected, ...view.map((r) => r.id)])));
  const toggle = (id: number) => setSelected(selected.includes(id) ? selected.filter((i) => i !== id) : [...selected, id]);

  if (loading && !rows.length) return <div className="p-8"><Loading /></div>;
  if (error) return <div className="p-4"><ErrorBox message={error} /></div>;
  if (!rows.length) return <div className="p-12 text-center text-sm text-muted-foreground">{empty}</div>;

  const from = page * size + 1, to = Math.min(sorted.length, (page + 1) * size);
  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <div className={cn("overflow-x-auto", loading && "opacity-60")}>
        <table className="w-full text-[13px]">
          <thead className="bg-muted/40 border-b sticky top-0">
            <tr>
              <th className="w-10 pl-4 py-2"><input type="checkbox" className="h-3.5 w-3.5" checked={allOn} onChange={toggleAll} aria-label="Select all" /></th>
              {cols.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th key={c.key} className={cn("text-left font-semibold text-[12px] text-muted-foreground px-3 py-2 whitespace-nowrap", c.className)}>
                    {c.sortValue ? (
                      <button className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => setSort(!active ? { key: c.key, dir: 1 } : sort!.dir === 1 ? { key: c.key, dir: -1 } : null)}>
                        {c.label}{active ? (sort!.dir === 1 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                      </button>
                    ) : c.label}
                  </th>
                );
              })}
              {actions && <th className="w-28" />}
            </tr>
          </thead>
          <tbody className="divide-y">
            {view.map((r) => {
              const on = selected.includes(r.id);
              return (
                <tr key={r.id} className={cn("group h-11 hover:bg-primary/[0.03]", on && "bg-primary/5")}>
                  <td className="pl-4"><input type="checkbox" className="h-3.5 w-3.5" checked={on} onChange={() => toggle(r.id)} aria-label="Select row" /></td>
                  {cols.map((c, i) => (
                    <td key={c.key} className={cn("px-3 py-1.5 whitespace-nowrap", c.className)}>
                      {i === 0 && onOpen ? <button onClick={() => onOpen(r)} className="text-primary font-medium hover:underline text-left">{c.render(r)}</button> : c.render(r)}
                    </td>
                  ))}
                  {actions && <td className="pr-3"><div className="flex justify-end gap-0.5 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">{actions(r)}</div></td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-3 border-t px-4 py-2 text-[12px] text-muted-foreground">
        <label className="flex items-center gap-1.5">Records per page
          <select className={zInput + " !h-7 !px-1.5 text-[12px]"} value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0); }}>
            {[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <span className="ml-auto">{from} – {to} of {sorted.length}</span>
        <div className="flex gap-1">
          <button className="p-1 rounded border hover:bg-muted disabled:opacity-40" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
          <button className="p-1 rounded border hover:bg-muted disabled:opacity-40" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
    </div>
  );
}
