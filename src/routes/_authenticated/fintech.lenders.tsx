// // src/routes/_authenticated/fintech.lenders.tsx — Lender master
// import { useEffect, useState } from "react";
// import { useAuth } from "@/hooks/use-auth";
// import { defineRoute } from "@/lib/router-compat";
// import { Plus, Search, Pencil, Trash2, Landmark, Phone, Mail, Clock, Percent, BarChart3, Power, X, ShieldCheck, Globe } from "lucide-react";
// import { api, useApi, Lender, LenderDeals, PlatformLender, LOAN_TYPES, STAGES, inr, inrCompact, fmtDate, label } from "@/lib/fintech-api";
// import {
//   PageHeader, Card, Modal, Field, Pill, Loading, Empty, ErrorBox, StatCard, StageBadge,
//   inputCls, btnPrimary, btnGhost, th, td,
// } from "@/components/fintech/ui";

// export const Route = defineRoute("/_authenticated/fintech/lenders")({
//   head: () => ({ meta: [{ title: "Lenders — Fintech DSA" }] }),
//   component: LendersPage,
// });

// const BANK_TYPES = ["Bank", "NBFC", "HFC", "Co-op"];
// const CYCLES = ["weekly", "fortnightly", "monthly", "quarterly"];

// function LendersPage() {
//   const [search, setSearch] = useState("");
//   const [q, setQ] = useState("");
//   const [bankType, setBankType] = useState("");
//   const [product, setProduct] = useState("");
//   const [showInactive, setShowInactive] = useState(false);
//   const [edit, setEdit] = useState<Partial<Lender> | null>(null);
//   const [deals, setDeals] = useState<Lender | null>(null);
//   const [err, setErr] = useState("");
//   useEffect(() => { const t = setTimeout(() => setQ(search), 300); return () => clearTimeout(t); }, [search]);

//   const { data, loading, error, reload } = useApi<Lender[]>("/lenders", {
//     search: q, bank_type: bankType, product, is_active: !showInactive, limit: 500,
//   });

//   async function toggle(l: Lender) {
//     if (l.is_active && !confirm(`Disable ${l.name}? Existing applications keep their link.`)) return;
//     try { await api(`/lenders/${l.id}/toggle-active`, { method: "PATCH" }); reload(); } catch (e: any) { setErr(e.message); }
//   }
//   async function hardDelete(l: Lender) {
//     if (!confirm(`Permanently delete ${l.name}? This cannot be undone.`)) return;
//     try { await api(`/lenders/${l.id}`, { method: "DELETE", query: { hard: true } }); reload(); } catch (e: any) { setErr(e.message); }
//   }

//   const avgPayout = data?.length ? data.reduce((a, l) => a + (l.payout_percentage ?? 0), 0) / data.length : 0;

//   return (
//     <div className="p-6 space-y-5">
//       <PageHeader
//         title="Lenders" subtitle="Banks and NBFCs you're empanelled with"
//         actions={isSuperAdmin ? <button className={btnPrimary} onClick={() => setEdit({ bank_type: "Bank", payout_cycle: "monthly", payout_percentage: 1, is_active: true })}><Plus className="h-4 w-4" />Add Lender</button> : null}
//       />
//       <div className="grid gap-4 grid-cols-2 xl:grid-cols-4">
//         <StatCard icon={<Landmark className="h-5 w-5" />} label={showInactive ? "Disabled lenders" : "Active lenders"} value={data?.length ?? 0} tone="blue" />
//         <StatCard icon={<Percent className="h-5 w-5" />} label="Avg payout" value={`${avgPayout.toFixed(2)}%`} tone="green" />
//       </div>

//       <Card className="p-4 flex flex-wrap gap-2 items-center">
//         <div className="relative flex-1 min-w-[220px]">
//           <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
//           <input className={inputCls + " pl-9"} placeholder="Search by name or short code" value={search} onChange={(e) => setSearch(e.target.value)} />
//         </div>
//         <select className={inputCls + " !w-auto"} value={bankType} onChange={(e) => setBankType(e.target.value)}>
//           <option value="">All types</option>{BANK_TYPES.map((t) => <option key={t}>{t}</option>)}
//         </select>
//         <select className={inputCls + " !w-auto"} value={product} onChange={(e) => setProduct(e.target.value)}>
//           <option value="">All products</option>{LOAN_TYPES.map((t) => <option key={t}>{t}</option>)}
//         </select>
//         <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />Show disabled</label>
//       </Card>

//       {(error || err) && <ErrorBox message={error || err} />}
//       {loading ? <Loading /> : !data?.length ? <Empty text="No lenders found" /> : (
//         <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
//           {data.map((l) => (
//             <Card key={l.id} className="p-5 flex flex-col gap-3">
//               <div className="flex items-start justify-between gap-2">
//                 <div className="flex items-center gap-3 min-w-0">
//                   <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0">
//                     {(l.short_code || l.name).slice(0, 2).toUpperCase()}
//                   </div>
//                   <div className="min-w-0">
//                     <h3 className="font-semibold truncate">{l.name}</h3>
//                     <p className="text-xs text-muted-foreground">{l.short_code}{l.bank_type ? ` · ${l.bank_type}` : ""}</p>
//                   </div>
//                 </div>
//                 <Pill tone={l.is_active ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}>{l.is_active ? "Active" : "Disabled"}</Pill>
//               </div>

//               <div className="grid grid-cols-3 gap-2 text-center">
//                 <div className="rounded-lg bg-muted/50 p-2"><p className="text-[11px] text-muted-foreground">Payout</p><p className="font-bold text-sm">{l.payout_percentage ?? "—"}%</p></div>
//                 <div className="rounded-lg bg-muted/50 p-2"><p className="text-[11px] text-muted-foreground">Sanction</p><p className="font-bold text-sm">{l.expected_sanction_days ?? "—"}d</p></div>
//                 <div className="rounded-lg bg-muted/50 p-2"><p className="text-[11px] text-muted-foreground">Disburse</p><p className="font-bold text-sm">{l.expected_disbursement_days ?? "—"}d</p></div>
//               </div>

//               {(l.supported_products?.length ?? 0) > 0 && (
//                 <div className="flex flex-wrap gap-1">
//                   {l.supported_products!.slice(0, 4).map((p) => <Pill key={p} tone="bg-blue-500/10 text-blue-600">{p}</Pill>)}
//                   {l.supported_products!.length > 4 && <Pill tone="bg-muted text-muted-foreground">+{l.supported_products!.length - 4}</Pill>}
//                 </div>
//               )}

//               <div className="text-sm space-y-1 text-muted-foreground">
//                 {(l.interest_rate_min || l.interest_rate_max) && <p>Rate: {l.interest_rate_min ?? "?"}% – {l.interest_rate_max ?? "?"}%</p>}
//                 {(l.min_ticket_size || l.max_ticket_size) && <p>Ticket: {inrCompact(l.min_ticket_size)} – {l.max_ticket_size ? inrCompact(l.max_ticket_size) : "no cap"}</p>}
//                 {(l.payout_slab?.slabs?.length ?? 0) > 0 && <p>Payout slabs: {l.payout_slab!.slabs!.map((s) => `${s.pct}%`).join(" / ")}</p>}
//                 {l.rm_name && <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{l.rm_name}{l.rm_phone ? ` · ${l.rm_phone}` : ""}</p>}
//                 {l.rm_email && <p className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />{l.rm_email}</p>}
//                 <p className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />Payout cycle: {l.payout_cycle ?? "monthly"}</p>
//               </div>

//               <div className="flex gap-2 mt-auto pt-1">
//                 <button className={btnGhost + " flex-1"} onClick={() => setDeals(l)}><BarChart3 className="h-4 w-4" />Deals</button>
//                 <button className={btnGhost} title="Edit" onClick={() => setEdit(l)}><Pencil className="h-4 w-4" /></button>
//                 <button className={btnGhost} title={l.is_active ? "Disable" : "Enable"} onClick={() => toggle(l)}><Power className="h-4 w-4" /></button>
//                 {!l.is_active && <button className={btnGhost + " text-red-600"} title="Delete permanently" onClick={() => hardDelete(l)}><Trash2 className="h-4 w-4" /></button>}
//               </div>
//             </Card>
//           ))}
//         </div>
//       )}

//       {isSuperAdmin && <LenderModal lender={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
//       <DealsModal lender={deals} onClose={() => setDeals(null)} />
//     </div>
//   );
// }

// // ═════════════ Add / edit ═════════════
// type SlabRow = { min: string; max: string; pct: string };

// function LenderModal({ lender, onClose, onSaved }: { lender: Partial<Lender> | null; onClose: () => void; onSaved: () => void }) {
//   const [f, setF] = useState<Record<string, any>>({});
//   const [products, setProducts] = useState<string[]>([]);
//   const [slabs, setSlabs] = useState<SlabRow[]>([]);
//   const [busy, setBusy] = useState(false);
//   const [err, setErr] = useState("");

//   useEffect(() => {
//     if (!lender) return;
//     setF({ ...lender });
//     setProducts(lender.supported_products ?? []);
//     setSlabs((lender.payout_slab?.slabs ?? []).map((s) => ({ min: String(s.min ?? 0), max: s.max == null ? "" : String(s.max), pct: String(s.pct ?? "") })));
//     setErr("");
//   }, [lender]);

//   if (!lender) return null;
//   const isEdit = !!lender.id;
//   const set = (k: string) => (e: any) => setF((p) => ({ ...p, [k]: e.target.value }));
//   const num = (k: string) => (f[k] === "" || f[k] === undefined || f[k] === null ? undefined : Number(f[k]));
//   const str = (k: string) => (typeof f[k] === "string" && f[k].trim() ? f[k].trim() : undefined);

//   function validate(): string {
//     if ((f.name ?? "").trim().length < 2) return "Lender name must be at least 2 characters";
//     const pay = num("payout_percentage");
//     if (pay === undefined || !(pay > 0 && pay <= 10)) return "Payout % must be greater than 0 and at most 10";
//     const pairs: [string, string, string][] = [
//       ["min_ticket_size", "max_ticket_size", "ticket size"], ["min_tenure_months", "max_tenure_months", "tenure"],
//       ["interest_rate_min", "interest_rate_max", "interest rate"],
//     ];
//     for (const [lo, hi, nm] of pairs) {
//       const a = num(lo), b = num(hi);
//       if (a !== undefined && b !== undefined && b < a) return `Max ${nm} must be ≥ min ${nm}`;
//     }
//     for (const s of slabs) {
//       if (!(Number(s.pct) > 0 && Number(s.pct) <= 10)) return "Each slab payout % must be between 0 and 10";
//       if (s.max !== "" && Number(s.max) <= Number(s.min || 0)) return "Slab max must be greater than slab min";
//     }
//     return "";
//   }

//   async function save() {
//     const v = validate();
//     if (v) return setErr(v);
//     setBusy(true); setErr("");
//     try {
//       const body: Record<string, unknown> = {
//         name: f.name.trim(), short_code: str("short_code"), bank_type: str("bank_type") ?? "Bank", website: str("website"),
//         supported_products: products, payout_percentage: num("payout_percentage"), payout_cycle: str("payout_cycle") ?? "monthly",
//         payout_slab: { slabs: slabs.map((s) => ({ min: Number(s.min || 0), max: s.max === "" ? null : Number(s.max), pct: Number(s.pct) })) },
//         expected_sanction_days: num("expected_sanction_days"), expected_disbursement_days: num("expected_disbursement_days"),
//         interest_rate_min: num("interest_rate_min"), interest_rate_max: num("interest_rate_max"),
//         min_ticket_size: num("min_ticket_size"), max_ticket_size: num("max_ticket_size"),
//         min_tenure_months: num("min_tenure_months"), max_tenure_months: num("max_tenure_months"),
//         processing_fee_pct: num("processing_fee_pct"),
//         rm_name: str("rm_name"), rm_phone: str("rm_phone"), rm_email: str("rm_email"),
//         escalation_contact: str("escalation_contact"), escalation_phone: str("escalation_phone"), regional_office: str("regional_office"),
//         notes: str("notes"),
//       };
//       await api(isEdit ? `/lenders/${lender!.id}` : "/lenders", { method: isEdit ? "PUT" : "POST", body });
//       onSaved();
//     } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
//   }

//   const toggleProduct = (p: string) => setProducts((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));

//   return (
//     <Modal open onClose={onClose} title={isEdit ? `Edit ${lender.name}` : "Add lender"} width="max-w-3xl"
//       footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</button></>}>
//       {err && <ErrorBox message={err} />}
//       <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
//         <Field label="Name *" className="col-span-2"><input className={inputCls} value={f.name ?? ""} onChange={set("name")} /></Field>
//         <Field label="Short code"><input className={inputCls} value={f.short_code ?? ""} onChange={set("short_code")} /></Field>
//         <Field label="Type"><select className={inputCls} value={f.bank_type ?? "Bank"} onChange={set("bank_type")}>{BANK_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
//         <Field label="Payout % * (0–10)"><input type="number" step="0.01" className={inputCls} value={f.payout_percentage ?? ""} onChange={set("payout_percentage")} /></Field>
//         <Field label="Payout cycle"><select className={inputCls} value={f.payout_cycle ?? "monthly"} onChange={set("payout_cycle")}>{CYCLES.map((t) => <option key={t}>{t}</option>)}</select></Field>
//         <Field label="Sanction TAT (days)"><input type="number" className={inputCls} value={f.expected_sanction_days ?? ""} onChange={set("expected_sanction_days")} /></Field>
//         <Field label="Disbursement TAT (days)"><input type="number" className={inputCls} value={f.expected_disbursement_days ?? ""} onChange={set("expected_disbursement_days")} /></Field>
//         <Field label="Processing fee %"><input type="number" step="0.01" className={inputCls} value={f.processing_fee_pct ?? ""} onChange={set("processing_fee_pct")} /></Field>
//         <Field label="Interest min %"><input type="number" step="0.01" className={inputCls} value={f.interest_rate_min ?? ""} onChange={set("interest_rate_min")} /></Field>
//         <Field label="Interest max %"><input type="number" step="0.01" className={inputCls} value={f.interest_rate_max ?? ""} onChange={set("interest_rate_max")} /></Field>
//         <div />
//         <Field label="Min ticket (₹)"><input type="number" className={inputCls} value={f.min_ticket_size ?? ""} onChange={set("min_ticket_size")} /></Field>
//         <Field label="Max ticket (₹)"><input type="number" className={inputCls} value={f.max_ticket_size ?? ""} onChange={set("max_ticket_size")} /></Field>
//         <div />
//         <Field label="Min tenure (months)"><input type="number" className={inputCls} value={f.min_tenure_months ?? ""} onChange={set("min_tenure_months")} /></Field>
//         <Field label="Max tenure (months)"><input type="number" className={inputCls} value={f.max_tenure_months ?? ""} onChange={set("max_tenure_months")} /></Field>
//       </div>

//       <div>
//         <p className="text-xs font-medium text-muted-foreground mb-1.5">Supported products <span className="font-normal">(used to suggest lenders on an application; leave empty = all)</span></p>
//         <div className="flex flex-wrap gap-2">
//           {LOAN_TYPES.map((p) => (
//             <label key={p} className={"cursor-pointer rounded-full border px-3 py-1 text-sm " + (products.includes(p) ? "bg-primary/10 border-primary text-primary" : "")}>
//               <input type="checkbox" hidden checked={products.includes(p)} onChange={() => toggleProduct(p)} />{p}
//             </label>
//           ))}
//         </div>
//       </div>

//       <div>
//         <div className="flex items-center justify-between mb-1.5">
//           <p className="text-xs font-medium text-muted-foreground">Payout slabs <span className="font-normal">(optional — overrides payout % by disbursed amount)</span></p>
//           <button className={btnGhost + " !h-7 !px-2 text-xs"} onClick={() => setSlabs((s) => [...s, { min: s.length ? s[s.length - 1].max : "0", max: "", pct: "" }])}><Plus className="h-3.5 w-3.5" />Add slab</button>
//         </div>
//         {slabs.map((s, i) => (
//           <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 mb-2">
//             <input type="number" className={inputCls} placeholder="From ₹" value={s.min} onChange={(e) => setSlabs((p) => p.map((x, j) => (j === i ? { ...x, min: e.target.value } : x)))} />
//             <input type="number" className={inputCls} placeholder="Up to ₹ (blank = no cap)" value={s.max} onChange={(e) => setSlabs((p) => p.map((x, j) => (j === i ? { ...x, max: e.target.value } : x)))} />
//             <input type="number" step="0.01" className={inputCls} placeholder="Payout %" value={s.pct} onChange={(e) => setSlabs((p) => p.map((x, j) => (j === i ? { ...x, pct: e.target.value } : x)))} />
//             <button className={btnGhost + " !px-2"} onClick={() => setSlabs((p) => p.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
//           </div>
//         ))}
//       </div>

//       <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
//         <Field label="RM name"><input className={inputCls} value={f.rm_name ?? ""} onChange={set("rm_name")} /></Field>
//         <Field label="RM phone"><input className={inputCls} value={f.rm_phone ?? ""} onChange={set("rm_phone")} /></Field>
//         <Field label="RM email"><input className={inputCls} value={f.rm_email ?? ""} onChange={set("rm_email")} /></Field>
//         <Field label="Escalation contact"><input className={inputCls} value={f.escalation_contact ?? ""} onChange={set("escalation_contact")} /></Field>
//         <Field label="Escalation phone"><input className={inputCls} value={f.escalation_phone ?? ""} onChange={set("escalation_phone")} /></Field>
//         <Field label="Regional office"><input className={inputCls} value={f.regional_office ?? ""} onChange={set("regional_office")} /></Field>
//         <Field label="Website" className="col-span-2 md:col-span-3"><input className={inputCls} value={f.website ?? ""} onChange={set("website")} /></Field>
//         <Field label="Notes" className="col-span-2 md:col-span-3"><textarea className={inputCls + " h-20 py-2"} value={f.notes ?? ""} onChange={set("notes")} /></Field>
//       </div>
//     </Modal>
//   );
// }

// // ═════════════ Past deals ═════════════
// function PlatformLenderModal({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
//   const [form, setForm] = useState({ name: "", short_code: "", bank_type: "Bank", website: "", supported_products: ["Personal Loan"], payout_percentage: "1", interest_rate_min: "", interest_rate_max: "", processing_fee_pct: "", min_ticket_size: "", max_ticket_size: "", min_tenure_months: "", max_tenure_months: "", notes: "" });
//   const [busy, setBusy] = useState(false);
//   const [error, setError] = useState("");
//   if (!open) return null;
//   const set = (key: keyof typeof form) => (e: any) => setForm((p) => ({ ...p, [key]: e.target.value } as typeof form));
//   const toggleProduct = (value: string) => setForm((p) => ({ ...p, supported_products: p.supported_products.includes(value) ? p.supported_products.filter((x) => x !== value) : [...p.supported_products, value] }));
//   const numeric = (value: string) => value.trim() === "" ? undefined : Number(value);
//   async function save() {
//     setError("");
//     if (form.name.trim().length < 2) return setError("Enter a lender name.");
//     if (form.short_code.trim().length < 2) return setError("Enter a short code.");
//     if (!(Number(form.payout_percentage) > 0 && Number(form.payout_percentage) <= 10)) return setError("Payout percentage must be greater than 0 and at most 10.");
//     setBusy(true);
//     try {
//       await api("/lenders/platform", { method: "POST", body: {
//         name: form.name.trim(), short_code: form.short_code.trim().toUpperCase(), bank_type: form.bank_type, website: form.website.trim() || undefined,
//         supported_products: form.supported_products, payout_percentage: Number(form.payout_percentage), payout_cycle: "monthly",
//         interest_rate_min: numeric(form.interest_rate_min), interest_rate_max: numeric(form.interest_rate_max), processing_fee_pct: numeric(form.processing_fee_pct),
//         min_ticket_size: numeric(form.min_ticket_size), max_ticket_size: numeric(form.max_ticket_size), min_tenure_months: numeric(form.min_tenure_months), max_tenure_months: numeric(form.max_tenure_months), notes: form.notes.trim() || undefined,
//       } });
//       onSaved();
//     } catch (e: any) { setError(e.message); } finally { setBusy(false); }
//   }
//   return <Modal open onClose={onClose} title="Add platform lender" width="max-w-3xl" footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "Saving…" : "Save lender"}</button></>}>
//     {error && <ErrorBox message={error} />}
//     <div className="grid gap-3 sm:grid-cols-2">
//       <Field label="Lender name *"><input className={inputCls} value={form.name} onChange={set("name")} /></Field>
//       <Field label="Short code *"><input className={inputCls} value={form.short_code} onChange={set("short_code")} /></Field>
//       <Field label="Lender type"><select className={inputCls} value={form.bank_type} onChange={set("bank_type")}><option>Bank</option><option>NBFC</option><option>HFC</option><option>Co-op</option><option>Fintech</option></select></Field>
//       <Field label="Website"><input className={inputCls} value={form.website} onChange={set("website")} placeholder="https://" /></Field>
//       <Field label="Payout percentage *"><input type="number" min="0.01" max="10" step="0.01" className={inputCls} value={form.payout_percentage} onChange={set("payout_percentage")} /></Field>
//       <Field label="Processing fee (%)"><input type="number" step="0.01" className={inputCls} value={form.processing_fee_pct} onChange={set("processing_fee_pct")} /></Field>
//       <Field label="Interest rate min (%)"><input type="number" step="0.01" className={inputCls} value={form.interest_rate_min} onChange={set("interest_rate_min")} /></Field>
//       <Field label="Interest rate max (%)"><input type="number" step="0.01" className={inputCls} value={form.interest_rate_max} onChange={set("interest_rate_max")} /></Field>
//       <Field label="Minimum ticket (₹)"><input type="number" className={inputCls} value={form.min_ticket_size} onChange={set("min_ticket_size")} /></Field>
//       <Field label="Maximum ticket (₹)"><input type="number" className={inputCls} value={form.max_ticket_size} onChange={set("max_ticket_size")} /></Field>
//       <Field label="Minimum tenure (months)"><input type="number" className={inputCls} value={form.min_tenure_months} onChange={set("min_tenure_months")} /></Field>
//       <Field label="Maximum tenure (months)"><input type="number" className={inputCls} value={form.max_tenure_months} onChange={set("max_tenure_months")} /></Field>
//       <div className="sm:col-span-2"><p className="mb-2 text-xs font-medium">Supported loan products</p><div className="flex flex-wrap gap-2">{LOAN_TYPES.map((product) => <label key={product} className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs"><input type="checkbox" checked={form.supported_products.includes(product)} onChange={() => toggleProduct(product)} />{product}</label>)}</div></div>
//       <Field label="Notes" className="sm:col-span-2"><textarea className={inputCls + " min-h-20 py-2"} value={form.notes} onChange={set("notes")} /></Field>
//     </div>
//     <p className="mt-3 text-[11px] text-muted-foreground">This shared directory is platform-wide. Only SuperAdmin can create or disable these entries; backend authorization remains authoritative.</p>
//   </Modal>;
// }

// function DealsModal({ lender, onClose }: { lender: Lender | null; onClose: () => void }) {
//   const [stage, setStage] = useState("");
//   const { data, loading, error } = useApi<LenderDeals>(lender ? `/lenders/${lender.id}/deals` : null, { stage, limit: 100 });
//   useEffect(() => { setStage(""); }, [lender?.id]);
//   if (!lender) return null;
//   const st = data?.stats;
//   return (
//     <Modal open onClose={onClose} title={`${lender.name} — past deals`} width="max-w-4xl">
//       {error && <ErrorBox message={error} />}
//       {st && (
//         <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
//           <StatCard icon={<BarChart3 className="h-5 w-5" />} label="Total deals" value={st.total_deals} tone="blue" />
//           <StatCard icon={<Percent className="h-5 w-5" />} label="Approval rate" value={`${st.approval_rate_pct}%`} tone="green" />
//           <StatCard icon={<Clock className="h-5 w-5" />} label="Avg submit→disburse" value={st.avg_submit_to_disburse_days != null ? `${st.avg_submit_to_disburse_days}d` : "—"} tone="orange" />
//           <StatCard icon={<Landmark className="h-5 w-5" />} label="Disbursed" value={inrCompact(st.disbursed_amount)} tone="purple" />
//         </div>
//       )}
//       {st && (
//         <p className="text-sm text-muted-foreground">
//           Commission: net expected <b className="text-foreground">{inr(st.commission_net_expected)}</b> · received <b className="text-foreground">{inr(st.commission_received)}</b>
//         </p>
//       )}
//       <select className={inputCls + " !w-auto"} value={stage} onChange={(e) => setStage(e.target.value)}>
//         <option value="">All stages</option>{STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
//       </select>
//       {loading ? <Loading /> : !data?.deals.length ? <Empty text="No deals with this lender yet" /> : (
//         <div className="overflow-x-auto rounded-lg border">
//           <table className="w-full">
//             <thead className="bg-muted/40"><tr>
//               <th className={th}>Application</th><th className={th}>Applicant</th><th className={th}>Type</th><th className={th}>Amount</th>
//               <th className={th}>Approved</th><th className={th}>Disbursed</th><th className={th}>Stage</th><th className={th}>Created</th>
//             </tr></thead>
//             <tbody>
//               {data.deals.map((d) => (
//                 <tr key={d.id} className="border-t">
//                   <td className={td + " font-mono text-xs"}>{d.application_number}</td>
//                   <td className={td}>{d.applicant_name ?? "—"}</td>
//                   <td className={td}>{label(d.loan_type) || "—"}</td>
//                   <td className={td}>{inrCompact(d.loan_amount)}</td>
//                   <td className={td}>{inrCompact(d.approved_amount)}</td>
//                   <td className={td}>{inrCompact(d.disbursed_amount)}</td>
//                   <td className={td}><StageBadge stage={d.stage} /></td>
//                   <td className={td + " text-muted-foreground"}>{fmtDate(d.created_at)}</td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       )}
//     </Modal>
//   );
// }





// src/routes/_authenticated/fintech.lenders.tsx — Lender master
import { type FormEvent, useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { defineRoute } from "@/lib/router-compat";
import { Plus, Search, Pencil, Trash2, Landmark, Phone, Mail, Clock, Percent, BarChart3, Power, X, ShieldCheck, Globe } from "lucide-react";
import { api, useApi, Lender, LenderDeals, PlatformLender, LOAN_TYPES, STAGES, useLoanProducts, inr, inrCompact, fmtDate, label } from "@/lib/fintech-api";
import {
  PageHeader, Card, Modal, Field, Pill, Loading, Empty, ErrorBox, StatCard, StageBadge,
  inputCls, btnPrimary, btnGhost, th, td,
} from "@/components/fintech/ui";

export const Route = defineRoute("/_authenticated/fintech/lenders")({
  head: () => ({ meta: [{ title: "Lenders — Fintech DSA" }] }),
  component: LendersPage,
});

const BANK_TYPES = ["Bank", "NBFC", "HFC", "Co-op"];
const CYCLES = ["weekly", "fortnightly", "monthly", "quarterly"];

function LendersPage() {
  const { isSuperAdmin, isAdmin } = useAuth();
  const platform = useApi<PlatformLender[]>("/lenders/platform");
  const [platformEdit, setPlatformEdit] = useState<PlatformLender | "new" | null>(null);
  const [criteriaOpen, setCriteriaOpen] = useState(false);
  const [platformError, setPlatformError] = useState("");
  const [platformBusyId, setPlatformBusyId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const banxx = useApi<{ banxx_lenders: { provider_lender_id: number; name: string; logo_url?: string }[] }>("/lenders/unified", { search: q });
  const [bankType, setBankType] = useState("");
  const [product, setProduct] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [edit, setEdit] = useState<Partial<Lender> | null>(null);
  const [deals, setDeals] = useState<Lender | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { const t = setTimeout(() => setQ(search), 300); return () => clearTimeout(t); }, [search]);

  const { data, loading, error, reload } = useApi<Lender[]>("/lenders", {
    search: q, bank_type: bankType, product, is_active: !showInactive, include_shared: false, limit: 500,
  });

  async function togglePlatform(lender: PlatformLender) {
    setPlatformError(""); setPlatformBusyId(lender.id);
    try { await api(`/lenders/platform/${lender.id}/toggle-active`, { method: "PATCH" }); await platform.reload(); }
    catch (e: any) { setPlatformError(e.message); }
    finally { setPlatformBusyId(null); }
  }

  async function toggle(l: Lender) {
    if (l.is_active && !confirm(`Disable ${l.name}? Existing applications keep their link.`)) return;
    try { await api(`/lenders/${l.id}/toggle-active`, { method: "PATCH" }); reload(); } catch (e: any) { setErr(e.message); }
  }
  async function hardDelete(l: Lender) {
    if (!confirm(`Permanently delete ${l.name}? This cannot be undone.`)) return;
    try { await api(`/lenders/${l.id}`, { method: "DELETE", query: { hard: true } }); reload(); } catch (e: any) { setErr(e.message); }
  }

  const avgPayout = data?.length ? data.reduce((a, l) => a + (l.payout_percentage ?? 0), 0) / data.length : 0;

  return (
    <div className="p-6 space-y-5">
      <PageHeader
        title="Lender Master"
        actions={isAdmin && <div className="flex flex-wrap gap-2">
          <button className={btnGhost} onClick={() => setCriteriaOpen(true)}>Loan eligibility settings</button>
          <button className={btnPrimary} onClick={() => setEdit({ bank_type: "Bank", payout_cycle: "monthly", payout_percentage: 1, is_active: true })}><Plus className="h-4 w-4" />Add Lender</button>
        </div>}
      />

      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <div className="rounded-lg bg-primary/10 p-2 text-primary"><Globe className="h-5 w-5" /></div>
            <div><h3 className="font-semibold">Platform lender directory</h3><p className="text-xs text-muted-foreground">Shared manual lender records managed centrally. Banxx offers remain attached to individual customer applications.</p></div>
          </div>
          {isSuperAdmin && <button className={btnPrimary} onClick={() => setPlatformEdit("new")}><Plus className="h-4 w-4" />Add platform lender</button>}
        </div>
        {platform.error && <ErrorBox message={platform.error} />}
        {platformError && <ErrorBox message={platformError} />}
        {platform.loading ? <p className="text-sm text-muted-foreground">Loading platform lenders…</p> : !platform.data?.length ? <p className="text-sm text-muted-foreground">No platform lenders have been added yet.</p> : (
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {platform.data.map((lender) => <div key={lender.id} className="rounded-lg border p-3 space-y-2">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="font-semibold text-sm truncate">{lender.name}</p><p className="text-xs text-muted-foreground">{lender.short_code} · {lender.bank_type}</p></div><span className={`rounded-full px-2 py-0.5 text-[10px] ${lender.is_active ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}`}>{lender.is_active ? "Active" : "Disabled"}</span></div>
              <div className="flex flex-wrap gap-1">{(lender.supported_products ?? []).map((p) => <Pill key={p} tone="bg-blue-500/10 text-blue-600">{p}</Pill>)}</div>
              <p className="text-xs text-muted-foreground">Rate: {lender.interest_rate_min ?? "—"}%–{lender.interest_rate_max ?? "—"}% · Payout: {lender.payout_percentage}%</p>
              {lender.website && <a href={lender.website} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">Website</a>}
              {isSuperAdmin && <button className={btnGhost + " w-full"} onClick={() => setPlatformEdit(lender)}><Pencil className="h-3.5 w-3.5" />Edit platform lender</button>}
              {isSuperAdmin && <button className={btnGhost + " w-full"} disabled={platformBusyId === lender.id} onClick={() => togglePlatform(lender)}><Power className="h-3.5 w-3.5" />{platformBusyId === lender.id ? "Updating…" : lender.is_active ? "Disable platform lender" : "Enable platform lender"}</button>}
            </div>)}
          </div>
        )}
        {!isSuperAdmin && <p className="flex items-center gap-1 text-[11px] text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5" />Only platform SuperAdmin can add or disable shared lenders.</p>}
      </Card>
      <Card className="p-4 space-y-3">
        <h3 className="font-semibold">Banxx lenders</h3>
        {banxx.error && <ErrorBox message={banxx.error} />}
        {banxx.loading ? <Loading /> : !banxx.data?.banxx_lenders.length
          ? <p className="text-sm text-muted-foreground">{q ? "No Banxx lenders match this search." : "Lenders appear here when Banxx returns them for a Personal Loan application."}</p>
          : <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {banxx.data.banxx_lenders.map((lender) => (
                <li key={lender.provider_lender_id} className="flex items-center gap-3 rounded-lg border p-3 text-sm font-medium">
                  {lender.logo_url ? <img className="h-8 w-8 rounded object-contain" src={lender.logo_url} alt="" /> : <Landmark className="h-4 w-4" />}
                  {lender.name}
                </li>
              ))}
            </ul>}
      </Card>
      <div className="grid gap-4 grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<Landmark className="h-5 w-5" />} label={showInactive ? "Disabled lenders" : "Active lenders"} value={data?.length ?? 0} tone="blue" />
        <StatCard icon={<Percent className="h-5 w-5" />} label="Avg payout" value={`${avgPayout.toFixed(2)}%`} tone="green" />
      </div>

      <Card className="p-4 flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input className={inputCls + " pl-9"} placeholder="Search by name or short code" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className={inputCls + " !w-auto"} value={bankType} onChange={(e) => setBankType(e.target.value)}>
          <option value="">All types</option>{BANK_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select className={inputCls + " !w-auto"} value={product} onChange={(e) => setProduct(e.target.value)}>
          <option value="">All products</option>{LOAN_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />Show disabled</label>
      </Card>

      {(error || err) && <ErrorBox message={error || err} />}
      {loading ? <Loading /> : !data?.length ? <Empty text="No lenders found" /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((l) => (
            <Card key={l.id} className="p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0">
                    {(l.short_code || l.name).slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold truncate">{l.name}</h3>
                    <p className="text-xs text-muted-foreground">{l.short_code}{l.bank_type ? ` · ${l.bank_type}` : ""}</p>
                  </div>
                </div>
                <Pill tone={l.is_active ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}>{l.is_active ? "Active" : "Disabled"}</Pill>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-muted/50 p-2"><p className="text-[11px] text-muted-foreground">Payout</p><p className="font-bold text-sm">{l.payout_percentage ?? "—"}%</p></div>
                <div className="rounded-lg bg-muted/50 p-2"><p className="text-[11px] text-muted-foreground">Sanction</p><p className="font-bold text-sm">{l.expected_sanction_days ?? "—"}d</p></div>
                <div className="rounded-lg bg-muted/50 p-2"><p className="text-[11px] text-muted-foreground">Disburse</p><p className="font-bold text-sm">{l.expected_disbursement_days ?? "—"}d</p></div>
              </div>

              {(l.supported_products?.length ?? 0) > 0 && (
                <div className="flex flex-wrap gap-1">
                  {l.supported_products!.slice(0, 4).map((p) => <Pill key={p} tone="bg-blue-500/10 text-blue-600">{p}</Pill>)}
                  {l.supported_products!.length > 4 && <Pill tone="bg-muted text-muted-foreground">+{l.supported_products!.length - 4}</Pill>}
                </div>
              )}

              <div className="text-sm space-y-1 text-muted-foreground">
                {(l.interest_rate_min || l.interest_rate_max) && <p>Rate: {l.interest_rate_min ?? "?"}% – {l.interest_rate_max ?? "?"}%</p>}
                {(l.min_ticket_size || l.max_ticket_size) && <p>Ticket: {inrCompact(l.min_ticket_size)} – {l.max_ticket_size ? inrCompact(l.max_ticket_size) : "no cap"}</p>}
                {(l.payout_slab?.slabs?.length ?? 0) > 0 && <p>Payout slabs: {l.payout_slab!.slabs!.map((s) => `${s.pct}%`).join(" / ")}</p>}
                {l.rm_name && <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{l.rm_name}{l.rm_phone ? ` · ${l.rm_phone}` : ""}</p>}
                {l.rm_email && <p className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />{l.rm_email}</p>}
                <p className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />Payout cycle: {l.payout_cycle ?? "monthly"}</p>
              </div>

              <div className="flex gap-2 mt-auto pt-1">
                <button className={btnGhost + (isAdmin ? " flex-1" : " w-full")} onClick={() => setDeals(l)}><BarChart3 className="h-4 w-4" />Deals</button>
                {isAdmin && <>
                  <button className={btnGhost} title="Edit" onClick={() => setEdit(l)}><Pencil className="h-4 w-4" /></button>
                  <button className={btnGhost} title={l.is_active ? "Disable" : "Enable"} onClick={() => toggle(l)}><Power className="h-4 w-4" /></button>
                  {!l.is_active && <button className={btnGhost + " text-red-600"} title="Delete permanently" onClick={() => hardDelete(l)}><Trash2 className="h-4 w-4" /></button>}
                </>}
              </div>
            </Card>
          ))}
        </div>
      )}

      {isAdmin && <LenderModal lender={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      {isSuperAdmin && platformEdit && (
        <PlatformLenderModal lender={platformEdit === "new" ? null : platformEdit} onClose={() => setPlatformEdit(null)}
          onSaved={() => { setPlatformEdit(null); platform.reload(); }} />
      )}
      {isAdmin && criteriaOpen && <LoanCriteriaModal onClose={() => setCriteriaOpen(false)} />}
      <DealsModal lender={deals} onClose={() => setDeals(null)} />
    </div>
  );
}

// ═════════════ Add / edit ═════════════
type SlabRow = { min: string; max: string; pct: string };

function LenderModal({ lender, onClose, onSaved }: { lender: Partial<Lender> | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Record<string, any>>({});
  const [products, setProducts] = useState<string[]>([]);
  const [slabs, setSlabs] = useState<SlabRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!lender) return;
    setF({ ...lender });
    setProducts(lender.supported_products ?? []);
    setSlabs((lender.payout_slab?.slabs ?? []).map((s) => ({ min: String(s.min ?? 0), max: s.max == null ? "" : String(s.max), pct: String(s.pct ?? "") })));
    setErr("");
  }, [lender]);

  if (!lender) return null;
  const isEdit = !!lender.id;
  const set = (k: string) => (e: any) => setF((p) => ({ ...p, [k]: e.target.value }));
  const num = (k: string) => (f[k] === "" || f[k] === undefined || f[k] === null ? undefined : Number(f[k]));
  const str = (k: string) => (typeof f[k] === "string" && f[k].trim() ? f[k].trim() : undefined);

  function validate(): string {
    if ((f.name ?? "").trim().length < 2) return "Lender name must be at least 2 characters";
    const pay = num("payout_percentage");
    if (pay === undefined || !(pay > 0 && pay <= 10)) return "Payout % must be greater than 0 and at most 10";
    const pairs: [string, string, string][] = [
      ["min_ticket_size", "max_ticket_size", "ticket size"], ["min_tenure_months", "max_tenure_months", "tenure"],
      ["interest_rate_min", "interest_rate_max", "interest rate"],
    ];
    for (const [lo, hi, nm] of pairs) {
      const a = num(lo), b = num(hi);
      if (a !== undefined && b !== undefined && b < a) return `Max ${nm} must be ≥ min ${nm}`;
    }
    for (const s of slabs) {
      if (!(Number(s.pct) > 0 && Number(s.pct) <= 10)) return "Each slab payout % must be between 0 and 10";
      if (s.max !== "" && Number(s.max) <= Number(s.min || 0)) return "Slab max must be greater than slab min";
    }
    return "";
  }

  async function save() {
    const v = validate();
    if (v) return setErr(v);
    setBusy(true); setErr("");
    try {
      const body: Record<string, unknown> = {
        name: f.name.trim(), short_code: str("short_code"), bank_type: str("bank_type") ?? "Bank", website: str("website"),
        supported_products: products, payout_percentage: num("payout_percentage"), payout_cycle: str("payout_cycle") ?? "monthly",
        payout_slab: { slabs: slabs.map((s) => ({ min: Number(s.min || 0), max: s.max === "" ? null : Number(s.max), pct: Number(s.pct) })) },
        expected_sanction_days: num("expected_sanction_days"), expected_disbursement_days: num("expected_disbursement_days"),
        interest_rate_min: num("interest_rate_min"), interest_rate_max: num("interest_rate_max"),
        min_ticket_size: num("min_ticket_size"), max_ticket_size: num("max_ticket_size"),
        min_tenure_months: num("min_tenure_months"), max_tenure_months: num("max_tenure_months"),
        processing_fee_pct: num("processing_fee_pct"),
        rm_name: str("rm_name"), rm_phone: str("rm_phone"), rm_email: str("rm_email"),
        escalation_contact: str("escalation_contact"), escalation_phone: str("escalation_phone"), regional_office: str("regional_office"),
        notes: str("notes"),
      };
      await api(isEdit ? `/lenders/${lender!.id}` : "/lenders", { method: isEdit ? "PUT" : "POST", body });
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  const toggleProduct = (p: string) => setProducts((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));

  // Every standard product, plus any saved product that isn't in LOAN_TYPES
  // (so it still shows as a ticked chip and can be unticked instead of being hidden).
  const productOptions = [
    ...LOAN_TYPES,
    ...products.filter((p) => !LOAN_TYPES.some((t) => t.toLowerCase() === p.toLowerCase())),
  ];

  return (
    <Modal open onClose={onClose} title={isEdit ? `Edit ${lender.name}` : "Add lender"} width="max-w-3xl"
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</button></>}>
      {err && <ErrorBox message={err} />}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Field label="Name *" className="col-span-2"><input className={inputCls} value={f.name ?? ""} onChange={set("name")} /></Field>
        <Field label="Short code"><input className={inputCls} value={f.short_code ?? ""} onChange={set("short_code")} /></Field>
        <Field label="Type"><select className={inputCls} value={f.bank_type ?? "Bank"} onChange={set("bank_type")}>{BANK_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Payout % * (0–10)"><input type="number" step="0.01" className={inputCls} value={f.payout_percentage ?? ""} onChange={set("payout_percentage")} /></Field>
        <Field label="Payout cycle"><select className={inputCls} value={f.payout_cycle ?? "monthly"} onChange={set("payout_cycle")}>{CYCLES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Sanction TAT (days)"><input type="number" className={inputCls} value={f.expected_sanction_days ?? ""} onChange={set("expected_sanction_days")} /></Field>
        <Field label="Disbursement TAT (days)"><input type="number" className={inputCls} value={f.expected_disbursement_days ?? ""} onChange={set("expected_disbursement_days")} /></Field>
        <Field label="Processing fee %"><input type="number" step="0.01" className={inputCls} value={f.processing_fee_pct ?? ""} onChange={set("processing_fee_pct")} /></Field>
        <Field label="Interest min %"><input type="number" step="0.01" className={inputCls} value={f.interest_rate_min ?? ""} onChange={set("interest_rate_min")} /></Field>
        <Field label="Interest max %"><input type="number" step="0.01" className={inputCls} value={f.interest_rate_max ?? ""} onChange={set("interest_rate_max")} /></Field>
        <div />
        <Field label="Min ticket (₹)"><input type="number" className={inputCls} value={f.min_ticket_size ?? ""} onChange={set("min_ticket_size")} /></Field>
        <Field label="Max ticket (₹)"><input type="number" className={inputCls} value={f.max_ticket_size ?? ""} onChange={set("max_ticket_size")} /></Field>
        <div />
        <Field label="Min tenure (months)"><input type="number" className={inputCls} value={f.min_tenure_months ?? ""} onChange={set("min_tenure_months")} /></Field>
        <Field label="Max tenure (months)"><input type="number" className={inputCls} value={f.max_tenure_months ?? ""} onChange={set("max_tenure_months")} /></Field>
      </div>

      <div>
        <p className="text-xs font-medium text-muted-foreground mb-1.5">Supported products <span className="font-normal">(used to suggest lenders on an application; leave empty = all)</span></p>
        <div className="flex flex-wrap gap-2">
          {productOptions.map((p) => (
            <label key={p} className={"cursor-pointer rounded-full border px-3 py-1 text-sm " + (products.includes(p) ? "bg-primary/10 border-primary text-primary" : "")}>
              <input type="checkbox" hidden checked={products.includes(p)} onChange={() => toggleProduct(p)} />{p}
            </label>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-xs font-medium text-muted-foreground">Payout slabs <span className="font-normal">(optional — overrides payout % by disbursed amount)</span></p>
          <button className={btnGhost + " !h-7 px-2! text-xs"} onClick={() => setSlabs((s) => [...s, { min: s.length ? s[s.length - 1].max : "0", max: "", pct: "" }])}><Plus className="h-3.5 w-3.5" />Add slab</button>
        </div>
        {slabs.map((s, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 mb-2">
            <input type="number" className={inputCls} placeholder="From ₹" value={s.min} onChange={(e) => setSlabs((p) => p.map((x, j) => (j === i ? { ...x, min: e.target.value } : x)))} />
            <input type="number" className={inputCls} placeholder="Up to ₹ (blank = no cap)" value={s.max} onChange={(e) => setSlabs((p) => p.map((x, j) => (j === i ? { ...x, max: e.target.value } : x)))} />
            <input type="number" step="0.01" className={inputCls} placeholder="Payout %" value={s.pct} onChange={(e) => setSlabs((p) => p.map((x, j) => (j === i ? { ...x, pct: e.target.value } : x)))} />
            <button className={btnGhost + " !px-2"} onClick={() => setSlabs((p) => p.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Field label="RM name"><input className={inputCls} value={f.rm_name ?? ""} onChange={set("rm_name")} /></Field>
        <Field label="RM phone"><input className={inputCls} value={f.rm_phone ?? ""} onChange={set("rm_phone")} /></Field>
        <Field label="RM email"><input className={inputCls} value={f.rm_email ?? ""} onChange={set("rm_email")} /></Field>
        <Field label="Escalation contact"><input className={inputCls} value={f.escalation_contact ?? ""} onChange={set("escalation_contact")} /></Field>
        <Field label="Escalation phone"><input className={inputCls} value={f.escalation_phone ?? ""} onChange={set("escalation_phone")} /></Field>
        <Field label="Regional office"><input className={inputCls} value={f.regional_office ?? ""} onChange={set("regional_office")} /></Field>
        <Field label="Website" className="col-span-2 md:col-span-3"><input className={inputCls} value={f.website ?? ""} onChange={set("website")} /></Field>
        <Field label="Notes" className="col-span-2 md:col-span-3"><textarea className={inputCls + " h-20 py-2"} value={f.notes ?? ""} onChange={set("notes")} /></Field>
      </div>
    </Modal>
  );
}

// ═════════════ Past deals ═════════════
function PlatformLenderModal({ lender, onClose, onSaved }: { lender: PlatformLender | null; onClose: () => void; onSaved: () => void }) {
  const str = (value: number | string | null | undefined) => String(value ?? "");
  const [form, setForm] = useState({
    name: lender?.name ?? "", short_code: lender?.short_code ?? "", bank_type: lender?.bank_type ?? "Bank",
    website: lender?.website ?? "", supported_products: lender?.supported_products ?? ["Personal Loan"],
    payout_percentage: str(lender?.payout_percentage ?? 1), interest_rate_min: str(lender?.interest_rate_min),
    interest_rate_max: str(lender?.interest_rate_max), processing_fee_pct: str(lender?.processing_fee_pct),
    min_ticket_size: str(lender?.min_ticket_size), max_ticket_size: str(lender?.max_ticket_size),
    min_tenure_months: str(lender?.min_tenure_months), max_tenure_months: str(lender?.max_tenure_months),
    notes: lender?.notes ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form) => (e: any) => setForm((p) => ({ ...p, [key]: e.target.value } as typeof form));
  const toggleProduct = (value: string) => setForm((p) => ({ ...p, supported_products: p.supported_products.includes(value) ? p.supported_products.filter((x) => x !== value) : [...p.supported_products, value] }));
  const numeric = (value: string) => value.trim() === "" ? undefined : Number(value);
  async function save() {
    setError("");
    if (form.name.trim().length < 2) return setError("Enter a lender name.");
    if (form.short_code.trim().length < 2) return setError("Enter a short code.");
    if (!(Number(form.payout_percentage) > 0 && Number(form.payout_percentage) <= 10)) return setError("Payout percentage must be greater than 0 and at most 10.");
    setBusy(true);
    try {
      await api(lender ? `/lenders/platform/${lender.id}` : "/lenders/platform", { method: lender ? "PUT" : "POST", body: {
        name: form.name.trim(), short_code: form.short_code.trim().toUpperCase(), bank_type: form.bank_type, website: form.website.trim() || undefined,
        supported_products: form.supported_products, payout_percentage: Number(form.payout_percentage), payout_cycle: lender?.payout_cycle ?? "monthly", logo_url: lender?.logo_url,
        interest_rate_min: numeric(form.interest_rate_min), interest_rate_max: numeric(form.interest_rate_max), processing_fee_pct: numeric(form.processing_fee_pct),
        min_ticket_size: numeric(form.min_ticket_size), max_ticket_size: numeric(form.max_ticket_size), min_tenure_months: numeric(form.min_tenure_months), max_tenure_months: numeric(form.max_tenure_months), notes: form.notes.trim() || undefined,
      } });
      onSaved();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }
  return <Modal open onClose={onClose} title={lender ? "Edit platform lender" : "Add platform lender"} width="max-w-3xl" footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={save} disabled={busy}>{busy ? "Saving…" : "Save lender"}</button></>}>
    {error && <ErrorBox message={error} />}
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Lender name *"><input className={inputCls} value={form.name} onChange={set("name")} /></Field>
      <Field label="Short code *"><input className={inputCls} value={form.short_code} onChange={set("short_code")} /></Field>
      <Field label="Lender type"><select className={inputCls} value={form.bank_type} onChange={set("bank_type")}><option>Bank</option><option>NBFC</option><option>HFC</option><option>Co-op</option><option>Fintech</option></select></Field>
      <Field label="Website"><input className={inputCls} value={form.website} onChange={set("website")} placeholder="https://" /></Field>
      <Field label="Payout percentage *"><input type="number" min="0.01" max="10" step="0.01" className={inputCls} value={form.payout_percentage} onChange={set("payout_percentage")} /></Field>
      <Field label="Processing fee (%)"><input type="number" step="0.01" className={inputCls} value={form.processing_fee_pct} onChange={set("processing_fee_pct")} /></Field>
      <Field label="Interest rate min (%)"><input type="number" step="0.01" className={inputCls} value={form.interest_rate_min} onChange={set("interest_rate_min")} /></Field>
      <Field label="Interest rate max (%)"><input type="number" step="0.01" className={inputCls} value={form.interest_rate_max} onChange={set("interest_rate_max")} /></Field>
      <Field label="Minimum ticket (₹)"><input type="number" className={inputCls} value={form.min_ticket_size} onChange={set("min_ticket_size")} /></Field>
      <Field label="Maximum ticket (₹)"><input type="number" className={inputCls} value={form.max_ticket_size} onChange={set("max_ticket_size")} /></Field>
      <Field label="Minimum tenure (months)"><input type="number" className={inputCls} value={form.min_tenure_months} onChange={set("min_tenure_months")} /></Field>
      <Field label="Maximum tenure (months)"><input type="number" className={inputCls} value={form.max_tenure_months} onChange={set("max_tenure_months")} /></Field>
      <div className="sm:col-span-2"><p className="mb-2 text-xs font-medium">Supported loan products</p><div className="flex flex-wrap gap-2">{LOAN_TYPES.map((product) => <label key={product} className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs"><input type="checkbox" checked={form.supported_products.includes(product)} onChange={() => toggleProduct(product)} />{product}</label>)}</div></div>
      <Field label="Notes" className="sm:col-span-2"><textarea className={inputCls + " min-h-20 py-2"} value={form.notes} onChange={set("notes")} /></Field>
    </div>
    <p className="mt-3 text-[11px] text-muted-foreground">This shared directory is platform-wide. Platform SuperAdmins manage these entries.</p>
  </Modal>;
}

function DealsModal({ lender, onClose }: { lender: Lender | null; onClose: () => void }) {
  const [stage, setStage] = useState("");
  const { data, loading, error } = useApi<LenderDeals>(lender ? `/lenders/${lender.id}/deals` : null, { stage, limit: 100 });
  useEffect(() => { setStage(""); }, [lender?.id]);
  if (!lender) return null;
  const st = data?.stats;
  return (
    <Modal open onClose={onClose} title={`${lender.name} — past deals`} width="max-w-4xl">
      {error && <ErrorBox message={error} />}
      {st && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard icon={<BarChart3 className="h-5 w-5" />} label="Total deals" value={st.total_deals} tone="blue" />
          <StatCard icon={<Percent className="h-5 w-5" />} label="Approval rate" value={`${st.approval_rate_pct}%`} tone="green" />
          <StatCard icon={<Clock className="h-5 w-5" />} label="Avg submit→disburse" value={st.avg_submit_to_disburse_days != null ? `${st.avg_submit_to_disburse_days}d` : "—"} tone="orange" />
          <StatCard icon={<Landmark className="h-5 w-5" />} label="Disbursed" value={inrCompact(st.disbursed_amount)} tone="purple" />
        </div>
      )}
      {st && (
        <p className="text-sm text-muted-foreground">
          Commission: net expected <b className="text-foreground">{inr(st.commission_net_expected)}</b> · received <b className="text-foreground">{inr(st.commission_received)}</b>
        </p>
      )}
      <select className={inputCls + " w-auto!"} value={stage} onChange={(e) => setStage(e.target.value)}>
        <option value="">All stages</option>{STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
      </select>
      {loading ? <Loading /> : !data?.deals.length ? <Empty text="No deals with this lender yet" /> : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full">
            <thead className="bg-muted/40"><tr>
              <th className={th}>Application</th><th className={th}>Applicant</th><th className={th}>Type</th><th className={th}>Amount</th>
              <th className={th}>Approved</th><th className={th}>Disbursed</th><th className={th}>Stage</th><th className={th}>Created</th>
            </tr></thead>
            <tbody>
              {data.deals.map((d) => (
                <tr key={d.id} className="border-t">
                  <td className={td + " font-mono text-xs"}>{d.application_number}</td>
                  <td className={td}>{d.applicant_name ?? "—"}</td>
                  <td className={td}>{label(d.loan_type) || "—"}</td>
                  <td className={td}>{inrCompact(d.loan_amount)}</td>
                  <td className={td}>{inrCompact(d.approved_amount)}</td>
                  <td className={td}>{inrCompact(d.disbursed_amount)}</td>
                  <td className={td}><StageBadge stage={d.stage} /></td>
                  <td className={td + " text-muted-foreground"}>{fmtDate(d.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}


type CriteriaSettings = { defaults: Record<string, number | null>; overrides: Record<string, number> };

function LoanCriteriaModal({ onClose }: { onClose: () => void }) {
  const { products, loading, error } = useLoanProducts();
  const [selected, setSelected] = useState("");
  const key = selected || products[0]?.key;
  return (
    <Modal open onClose={onClose} title="Loan eligibility settings" width="max-w-2xl">
      {error && <ErrorBox message={error} />}
      {loading && <Loading />}
      {key && <>
        <Field label="Loan type">
          <select className={inputCls} value={key} onChange={(event) => setSelected(event.target.value)}>
            {products.map((product) => <option key={product.key} value={product.key}>{product.label}</option>)}
          </select>
        </Field>
        <LoanCriteriaFields key={key} productKey={key} />
      </>}
    </Modal>
  );
}

const CRITERIA_LABELS: Record<string, string> = {
  min_amount: "Minimum amount (₹)", max_amount: "Maximum amount (₹)",
  min_tenure: "Minimum tenure (months)", max_tenure: "Maximum tenure (months)",
  min_age: "Minimum applicant age", max_age: "Maximum applicant age",
  max_age_at_maturity: "Maximum age at maturity", min_income: "Minimum monthly income (₹)",
  min_cibil: "Minimum CIBIL score", max_foir: "Maximum EMI-to-income ratio (%)",
  min_experience_years: "Minimum salaried work experience (years)",
  min_vintage_years: "Minimum years in business", min_turnover: "Minimum annual turnover (₹)",
  max_ltv: "Maximum loan-to-value ratio (%)", min_coapp_income: "Minimum co-applicant income (₹)",
  max_vehicle_age_years: "Maximum used-vehicle age (years)",
};

function LoanCriteriaFields({ productKey }: { productKey: string }) {
  const path = `/loan-products/${productKey}/criteria-settings`;
  const { data, loading, error } = useApi<CriteriaSettings>(path);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setValues(Object.fromEntries(Object.entries(data.overrides).map(([key, value]) => [key, String(value)])));
  }, [data]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaveError("");
    setSaved(false);
    setSaving(true);
    const overrides = Object.fromEntries(Object.entries(values)
      .filter(([, value]) => value.trim() !== "")
      .map(([key, value]) => [key, Number(value)]));
    try {
      await api(path, { method: "PUT", body: overrides });
      setSaved(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? "Eligibility settings are unavailable."} />;
  return (
    <form onSubmit={save} className="mt-4 space-y-3">
      <p className="text-xs text-muted-foreground">Leave a field blank to use the default. Changes apply to this workspace.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {Object.entries(data.defaults).map(([key, value]) => (
          <Field key={key} label={CRITERIA_LABELS[key] ?? label(key)}>
            <input className={inputCls} type="number" min="0" step="any" value={values[key] ?? ""}
              placeholder={value == null ? "Product limits" : String(value)} disabled={saving}
              onChange={(event) => { setSaved(false); setValues({ ...values, [key]: event.target.value }); }} />
          </Field>
        ))}
      </div>
      {saveError && <ErrorBox message={saveError} />}
      {saved && <p role="status" className="text-sm text-emerald-700">Eligibility settings saved.</p>}
      <button className={btnPrimary} type="submit" disabled={saving}>{saving ? "Saving…" : "Save criteria"}</button>
    </form>
  );
}
