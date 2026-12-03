// // src/lib/fintech-api.ts
// // Fintech layer on top of your existing "@/lib/api" (token, refresh, 401 handling, error parsing).
// import { useCallback, useEffect, useMemo, useState } from "react";
// import { apiFetch, apiDownload, API_URL } from "@/lib/api";

// const BASE = "/api/v1/fintech";

// export type Query = Record<string, string | number | boolean | null | undefined>;

// export async function api<T = any>(
//   path: string,
//   opts: { method?: string; body?: unknown; form?: FormData; query?: Query } = {},
// ): Promise<T> {
//   const qs = new URLSearchParams();
//   Object.entries(opts.query ?? {}).forEach(([k, v]) => {
//     if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
//   });
//   const url = `${BASE}${path}${qs.toString() ? `?${qs}` : ""}`;
//   const init: RequestInit = { method: opts.method ?? "GET" };
//   if (opts.form) init.body = opts.form; // multipart (KYC upload, sanction letter)
//   else if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
//   return apiFetch<T>(url, init);
// }

// export function downloadKyc(docId: number, fileName: string) {
//   return apiDownload(`${BASE}/kyc/${docId}/download`, fileName);
// }

// /** Sanction letter is served by the API only when it was uploaded ("local:"). External URLs are opened directly. */
// export async function downloadSanctionLetter(loanId: number, appNo: string) {
//   const res = await fetch(`${API_URL}${BASE}/loans/${loanId}/sanction-letter`, {
//     headers: {
//       Authorization: `Bearer ${localStorage.getItem("access_token") ?? ""}`,
//       "ngrok-skip-browser-warning": "true",
//     },
//   });
//   if (res.status === 401) throw new Error("Session expired. Please log in again.");
//   if (!res.ok) {
//     let m = "Download failed";
//     try { const j = await res.json(); if (typeof j.detail === "string") m = j.detail; } catch { /* ignore */ }
//     throw new Error(m);
//   }
//   const blob = await res.blob();
//   const ext = ({ "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" } as Record<string, string>)[blob.type] ?? "pdf";
//   const a = document.createElement("a");
//   a.href = URL.createObjectURL(blob);
//   a.download = `sanction_${appNo}.${ext}`;
//   document.body.appendChild(a);
//   a.click();
//   a.remove();
//   URL.revokeObjectURL(a.href);
// }

// export function useApi<T = any>(path: string | null, query?: Query) {
//   const [data, setData] = useState<T | null>(null);
//   const [loading, setLoading] = useState(!!path);
//   const [error, setError] = useState<string | null>(null);
//   const key = JSON.stringify([path, query]);
//   const load = useCallback(async () => {
//     if (!path) { setLoading(false); setData(null); return; }
//     setLoading(true);
//     setError(null);
//     try {
//       setData(await api<T>(path, { query }));
//     } catch (e: any) {
//       setError(e.message);
//     } finally {
//       setLoading(false);
//     }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [key]);
//   useEffect(() => { load(); }, [load]);
//   return { data, loading, error, reload: load, setData };
// }

// // ───────── Constants (mirror the backend) ─────────
// export type LoanStage =
//   | "docs_pending" | "submitted_to_bank" | "under_review"
//   | "sanctioned" | "disbursed" | "rejected";

// export const STAGES: { value: LoanStage; label: string; tone: string; dot: string }[] = [
//   { value: "docs_pending", label: "Docs Pending", tone: "bg-amber-500/10 text-amber-600", dot: "bg-amber-500" },
//   { value: "submitted_to_bank", label: "Submitted", tone: "bg-blue-500/10 text-blue-600", dot: "bg-blue-500" },
//   { value: "under_review", label: "Under Review", tone: "bg-violet-500/10 text-violet-600", dot: "bg-violet-500" },
//   { value: "sanctioned", label: "Sanctioned", tone: "bg-emerald-500/10 text-emerald-600", dot: "bg-emerald-500" },
//   { value: "disbursed", label: "Disbursed", tone: "bg-green-600/10 text-green-700", dot: "bg-green-600" },
//   { value: "rejected", label: "Rejected", tone: "bg-red-500/10 text-red-600", dot: "bg-red-500" },
// ];
// export const stageMeta = (s: string) => STAGES.find((x) => x.value === s) ?? STAGES[0];

// /** Same as ALLOWED_TRANSITIONS in fintech_workflow.py */
// export const ALLOWED_NEXT: Record<LoanStage, LoanStage[]> = {
//   docs_pending: ["submitted_to_bank", "rejected"],
//   submitted_to_bank: ["under_review", "sanctioned", "rejected", "docs_pending"],
//   under_review: ["sanctioned", "rejected", "docs_pending"],
//   sanctioned: ["disbursed", "rejected"],
//   disbursed: [],
//   rejected: ["docs_pending"],
// };

// export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
// export const DOC_TYPES = [
//   "pan", "aadhaar", "voter_id", "driving_license", "passport", "itr", "salary_slip",
//   "bank_statement", "property_doc", "sale_deed", "noc", "photograph", "signature", "other",
// ];
// export const EMPLOYMENT_TYPES = ["salaried", "self_employed", "business", "student", "retired"];
// // NOTE: lender.supported_products are matched (case-insensitive) against loan_type → keep these identical.
// export const LOAN_TYPES = ["Personal Loan", "Home Loan", "Business Loan", "Loan Against Property", "Auto Loan", "Education Loan"];
// export const BUREAUS = ["CIBIL", "Experian", "Equifax", "CRIF"];

// // ───────── Types ─────────
// export interface Lender {
//   id: number; name: string; short_code?: string | null; bank_type?: string | null;
//   payout_percentage?: number | null; payout_cycle?: string | null;
//   payout_slab?: { slabs?: { min: number; max: number | null; pct: number }[] } | null;
//   supported_products?: string[] | null;
//   expected_sanction_days?: number | null; expected_disbursement_days?: number | null;
//   interest_rate_min?: number | null; interest_rate_max?: number | null;
//   min_ticket_size?: number | null; max_ticket_size?: number | null;
//   min_tenure_months?: number | null; max_tenure_months?: number | null;
//   processing_fee_pct?: number | null;
//   rm_name?: string | null; rm_phone?: string | null; rm_email?: string | null;
//   escalation_contact?: string | null; escalation_phone?: string | null; regional_office?: string | null;
//   website?: string | null; notes?: string | null; is_active: boolean;
// }
// export interface Loan {
//   id: number; application_number: string; stage: LoanStage; loan_type?: string | null;
//   loan_amount?: number | null; approved_amount?: number | null; disbursed_amount?: number | null;
//   approved_tenure_months?: number | null; approved_interest_rate?: number | null;
//   tenure_months?: number | null; interest_rate?: number | null; emi_amount?: number | null;
//   processing_fee?: number | null;
//   applicant_name?: string | null; applicant_phone?: string | null; applicant_email?: string | null;
//   applicant_pan?: string | null; applicant_aadhaar?: string | null; applicant_dob?: string | null;
//   employment_type?: string | null; monthly_income?: number | null; cibil_score?: number | null;
//   purpose?: string | null; lead_id?: number | null;
//   lender_id?: number | null; agent_id?: number | null; created_at?: string; stage_updated_at?: string | null;
//   disbursed_at?: string | null; rejection_reason?: string | null; bank_reference_number?: string | null;
//   bank_contact_person?: string | null; sanction_letter_url?: string | null; sanction_conditions?: string | null;
// }
// export interface KycDoc {
//   id: number; doc_type: string; doc_label?: string | null; file_name?: string | null;
//   status: "pending" | "verified" | "rejected";
//   verified_at?: string | null; rejection_reason?: string | null;
// }
// export interface KycListItem extends KycDoc {
//   loan_id: number; applicant_name?: string | null; application_number?: string | null; created_at?: string;
// }
// export interface Commission {
//   id: number; loan_id: number; agent_id?: number | null; disbursed_amount?: number | null;
//   payout_percentage?: number | null; expected_amount?: number | null; tds_deducted?: number | null;
//   net_expected?: number | null; received_amount?: number | null; received_date?: string | null;
//   status: "pending" | "received" | "partial" | "disputed";
//   bank_reference?: string | null; invoice_number?: string | null;
//   dispute_reason?: string | null; resolution_notes?: string | null; created_at?: string;
// }
// export interface CommissionSummary {
//   total_commissions: number; total_expected: number; total_net_expected: number;
//   total_received: number; total_pending: number;
// }
// export interface CreditCheck {
//   id: number; loan_id?: number | null; lead_id?: number | null; bureau_name?: string | null;
//   cibil_score?: number | null; score_band?: string | null; risk_category?: string | null;
//   enquiries_last_6m?: number | null; active_loans?: number | null; overdue_amount?: number | null;
//   report_url?: string | null; provider_reference?: string | null; consent_given?: boolean | null;
//   fetched_at?: string | null;
// }
// export interface ChecklistItem {
//   label: string; status: "verified" | "pending" | "rejected" | "missing"; accepted_types: string[]; doc_ids: number[];
// }
// export interface Blocker { type: string; message: string; fields?: string[]; items?: string[] }
// export interface Readiness { ready: boolean; blockers: Blocker[]; checklist?: ChecklistItem[] }
// export interface TimelineItem { from: string | null; to: string; by?: number | null; remarks?: string | null; at?: string | null }
// export interface Loan360 {
//   loan: Loan;
//   lender: { id: number; name: string; short_code?: string; payout_percentage?: number; rm_name?: string; rm_phone?: string; expected_sanction_days?: number } | null;
//   documents: KycDoc[];
//   document_checklist: ChecklistItem[];
//   commission: Commission | null;
//   credit_checks: CreditCheck[];
//   timeline: TimelineItem[];
//   next_stages: LoanStage[];
//   submission_readiness: Readiness;
//   summary: { docs_pending: number; docs_verified: number; docs_rejected: number; days_in_stage: number };
// }
// export interface EligibleLender {
//   id: number; name: string; short_code?: string; bank_type?: string; payout_percentage: number;
//   interest_rate_min?: number | null; interest_rate_max?: number | null; processing_fee_pct?: number | null;
//   expected_sanction_days?: number | null; expected_disbursement_days?: number | null;
// }
// export interface BulkResult { stage: string; updated: number[]; failed: { loan_id: number; error: any }[] }
// export interface LenderDeals {
//   lender: { id: number; name: string; payout_percentage: number; expected_sanction_days: number; expected_disbursement_days: number };
//   stats: {
//     total_deals: number; stage_counts: Record<string, number>; disbursed_amount: number; approval_rate_pct: number;
//     avg_submit_to_disburse_days: number | null; commission_net_expected: number; commission_received: number;
//   };
//   deals: { id: number; application_number: string; applicant_name?: string; loan_type?: string; loan_amount?: number;
//     approved_amount?: number; disbursed_amount?: number; stage: LoanStage; created_at?: string; disbursed_at?: string }[];
// }

// // ───────── Stats computed from /loans (the new backend has no /dashboard/summary) ─────────
// export function useLoanStats() {
//   const { data, loading, error, reload } = useApi<Loan[]>("/loans", { limit: 500 });
//   const stats = useMemo(() => {
//     const rows = data ?? [];
//     const counts: Record<string, number> = {};
//     let pipeline = 0, disbursedMonth = 0;
//     const ms = new Date(); ms.setDate(1); ms.setHours(0, 0, 0, 0);
//     rows.forEach((l) => {
//       counts[l.stage] = (counts[l.stage] ?? 0) + 1;
//       if (["docs_pending", "submitted_to_bank", "under_review"].includes(l.stage)) pipeline += l.loan_amount ?? 0;
//       if (l.stage === "disbursed" && l.disbursed_at && new Date(l.disbursed_at) >= ms) disbursedMonth += l.disbursed_amount ?? 0;
//     });
//     const total = rows.length;
//     return {
//       counts, total, pipeline, disbursedMonth,
//       conversion: total ? Math.round(((counts.disbursed ?? 0) / total) * 1000) / 10 : 0,
//       capped: total >= 500,
//     };
//   }, [data]);
//   return { ...stats, loading, error, reload };
// }

// // ───────── Formatters ─────────
// export const inr = (n?: number | null) =>
//   n === null || n === undefined ? "—" : `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
// export const inrCompact = (n?: number | null) => {
//   if (n === null || n === undefined) return "—";
//   const v = Number(n);
//   if (v >= 1e7) return `₹${(v / 1e7).toFixed(2)} Cr`;
//   if (v >= 1e5) return `₹${(v / 1e5).toFixed(2)} L`;
//   if (v >= 1e3) return `₹${(v / 1e3).toFixed(1)} K`;
//   return `₹${v.toFixed(0)}`;
// };
// export const fmtDate = (d?: string | null) =>
//   d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
// export const fmtDateTime = (d?: string | null) =>
//   d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
// export const label = (s?: string | null) =>
//   (s ?? "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

// /** bulk-update `failed[].error` can be a string or {message, blockers[]} */
// export const detailText = (d: any): string => {
//   if (typeof d === "string") return d;
//   if (d && typeof d === "object") {
//     const extra = Array.isArray(d.blockers) ? d.blockers.map((b: Blocker) => b.message).join("; ") : "";
//     return [d.message, extra].filter(Boolean).join(" — ") || JSON.stringify(d);
//   }
//   return String(d);
// };





// // src/lib/fintech-api.ts
// import { useCallback, useEffect, useMemo, useState } from "react";
// import { apiFetch, apiDownload, API_URL } from "@/lib/api";

// const BASE = "/api/v1/fintech";

// export type Query = Record<string, string | number | boolean | null | undefined>;

// export async function api<T = any>(
//   path: string,
//   opts: { method?: string; body?: unknown; form?: FormData; query?: Query } = {},
// ): Promise<T> {
//   const qs = new URLSearchParams();
//   Object.entries(opts.query ?? {}).forEach(([k, v]) => {
//     if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
//   });
//   const url = `${BASE}${path}${qs.toString() ? `?${qs}` : ""}`;
//   const init: RequestInit = { method: opts.method ?? "GET" };
//   if (opts.form) init.body = opts.form;
//   else if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
//   return apiFetch<T>(url, init);
// }

// export function downloadKyc(docId: number, fileName: string) {
//   return apiDownload(`${BASE}/kyc/${docId}/download`, fileName);
// }

// export async function downloadSanctionLetter(loanId: number, appNo: string) {
//   const res = await fetch(`${API_URL}${BASE}/loans/${loanId}/sanction-letter`, {
//     headers: {
//       Authorization: `Bearer ${localStorage.getItem("access_token") ?? ""}`,
//       "ngrok-skip-browser-warning": "true",
//     },
//   });
//   if (res.status === 401) throw new Error("Session expired. Please log in again.");
//   if (!res.ok) {
//     let m = "Download failed";
//     try { const j = await res.json(); if (typeof j.detail === "string") m = j.detail; } catch { /* ignore */ }
//     throw new Error(m);
//   }
//   const blob = await res.blob();
//   const ext = ({ "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" } as Record<string, string>)[blob.type] ?? "pdf";
//   const a = document.createElement("a");
//   a.href = URL.createObjectURL(blob);
//   a.download = `sanction_${appNo}.${ext}`;
//   document.body.appendChild(a);
//   a.click();
//   a.remove();
//   URL.revokeObjectURL(a.href);
// }

// export function useApi<T = any>(path: string | null, query?: Query) {
//   const [data, setData] = useState<T | null>(null);
//   const [loading, setLoading] = useState(!!path);
//   const [error, setError] = useState<string | null>(null);
//   const key = JSON.stringify([path, query]);
//   const load = useCallback(async () => {
//     if (!path) { setLoading(false); setData(null); return; }
//     setLoading(true);
//     setError(null);
//     try {
//       setData(await api<T>(path, { query }));
//     } catch (e: any) {
//       setError(e.message);
//     } finally {
//       setLoading(false);
//     }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [key]);
//   useEffect(() => { load(); }, [load]);
//   return { data, loading, error, reload: load, setData };
// }

// // ───────── Constants (UK-specific) ─────────
// export type LoanStage =
//   | "docs_pending" | "submitted_to_bank" | "under_review"
//   | "sanctioned" | "disbursed" | "rejected";

// export const STAGES: { value: LoanStage; label: string; tone: string; dot: string }[] = [
//   { value: "docs_pending", label: "Docs Pending", tone: "bg-amber-500/10 text-amber-600", dot: "bg-amber-500" },
//   { value: "submitted_to_bank", label: "Submitted", tone: "bg-blue-500/10 text-blue-600", dot: "bg-blue-500" },
//   { value: "under_review", label: "Under Review", tone: "bg-violet-500/10 text-violet-600", dot: "bg-violet-500" },
//   { value: "sanctioned", label: "Sanctioned", tone: "bg-emerald-500/10 text-emerald-600", dot: "bg-emerald-500" },
//   { value: "disbursed", label: "Disbursed", tone: "bg-green-600/10 text-green-700", dot: "bg-green-600" },
//   { value: "rejected", label: "Rejected", tone: "bg-red-500/10 text-red-600", dot: "bg-red-500" },
// ];
// export const stageMeta = (s: string) => STAGES.find((x) => x.value === s) ?? STAGES[0];

// export const ALLOWED_NEXT: Record<LoanStage, LoanStage[]> = {
//   docs_pending: ["submitted_to_bank", "rejected"],
//   submitted_to_bank: ["under_review", "sanctioned", "rejected", "docs_pending"],
//   under_review: ["sanctioned", "rejected", "docs_pending"],
//   sanctioned: ["disbursed", "rejected"],
//   disbursed: [],
//   rejected: ["docs_pending"],
// };

// // ═══════════════════════════════════════════════════════════
// // ⭐ UK DOCUMENT TYPES (14 categories)
// // ═══════════════════════════════════════════════════════════
// export const UK_DOCUMENT_CATEGORIES = [
//   {
//     category: "Identity Verification",
//     key: "identity",
//     documents: [
//       { value: "passport", label: "Passport" },
//       { value: "uk_driving_license", label: "UK Driving Licence" },
//       { value: "national_id", label: "National ID" },
//     ],
//   },
//   {
//     category: "Proof of Address",
//     key: "address",
//     documents: [
//       { value: "utility_bill", label: "Utility Bill" },
//       { value: "council_tax_bill", label: "Council Tax Bill" },
//       { value: "bank_statement_address", label: "Bank Statement (Address)" },
//       { value: "tenancy_agreement", label: "Tenancy Agreement" },
//     ],
//   },
//   {
//     category: "Personal Information",
//     key: "personal",
//     documents: [
//       { value: "date_of_birth_proof", label: "Date of Birth Proof" },
//       { value: "national_insurance", label: "National Insurance" },
//       { value: "address_history", label: "Address History" },
//     ],
//   },
//   {
//     category: "Employment Details",
//     key: "employment",
//     documents: [
//       { value: "employment_contract", label: "Employment Contract" },
//       { value: "employer_details", label: "Employer Details" },
//       { value: "employment_confirmation", label: "Employment Confirmation" },
//     ],
//   },
//   {
//     category: "Income Proof",
//     key: "income",
//     documents: [
//       { value: "salary_slip", label: "Salary Slip" },
//       { value: "p60", label: "P60" },
//       { value: "pension_statement", label: "Pension Statement" },
//       { value: "bonus_statement", label: "Bonus Statement" },
//     ],
//   },
//   {
//     category: "Bank Statements",
//     key: "bank",
//     documents: [
//       { value: "personal_bank_statement", label: "Personal Bank Statement" },
//       { value: "business_bank_statement", label: "Business Bank Statement" },
//     ],
//   },
//   {
//     category: "Self-Employed Documents",
//     key: "self_employed",
//     documents: [
//       { value: "sa302", label: "SA302" },
//       { value: "tax_year_overview", label: "Tax Year Overview" },
//       { value: "business_accounts", label: "Business Accounts" },
//       { value: "utr_details", label: "UTR Details" },
//     ],
//   },
//   {
//     category: "Credit Report",
//     key: "credit",
//     documents: [
//       { value: "experian_report", label: "Experian Report" },
//       { value: "equifax_report", label: "Equifax Report" },
//       { value: "transunion_report", label: "TransUnion Report" },
//     ],
//   },
//   {
//     category: "Existing Liabilities",
//     key: "liabilities",
//     documents: [
//       { value: "existing_loan_statement", label: "Existing Loan Statement" },
//       { value: "credit_card_statement", label: "Credit Card Statement" },
//       { value: "mortgage_statement", label: "Mortgage Statement" },
//     ],
//   },
//   {
//     category: "Residential & Immigration",
//     key: "immigration",
//     documents: [
//       { value: "visa", label: "Visa" },
//       { value: "evisa", label: "eVisa" },
//       { value: "share_code", label: "Share Code" },
//       { value: "residency_evidence", label: "Residency Evidence" },
//     ],
//   },
//   {
//     category: "Property Documents",
//     key: "property",
//     documents: [
//       { value: "property_details", label: "Property Details" },
//       { value: "valuation_report", label: "Valuation Report" },
//       { value: "title_register", label: "Title Register" },
//       { value: "mortgage_offer", label: "Mortgage Offer" },
//     ],
//   },
//   {
//     category: "Vehicle Documents",
//     key: "vehicle",
//     documents: [
//       { value: "vehicle_registration", label: "Vehicle Registration" },
//       { value: "purchase_invoice", label: "Purchase Invoice" },
//       { value: "vehicle_insurance", label: "Vehicle Insurance" },
//     ],
//   },
//   {
//     category: "Business Documents (KYB)",
//     key: "kyb",
//     documents: [
//       { value: "certificate_of_incorporation", label: "Certificate of Incorporation" },
//       { value: "companies_house_details", label: "Companies House Details" },
//       { value: "vat_certificate", label: "VAT Certificate" },
//       { value: "company_accounts", label: "Company Accounts" },
//     ],
//   },
//   {
//     category: "Loan Application Documents",
//     key: "loan",
//     documents: [
//       { value: "loan_application_form", label: "Loan Application Form" },
//       { value: "loan_purpose", label: "Loan Purpose Statement" },
//       { value: "loan_offer", label: "Loan Offer" },
//       { value: "repayment_details", label: "Repayment Details" },
//     ],
//   },
// ] as const;

// // Flat list for dropdowns
// export const DOC_TYPES = UK_DOCUMENT_CATEGORIES.flatMap((c) =>
//   c.documents.map((d) => d.value)
// );

// export const EMPLOYMENT_TYPES = ["salaried", "self_employed", "business", "student", "retired"];
// export const LOAN_TYPES = ["Personal Loan", "Home Loan", "Business Loan", "Loan Against Property", "Auto Loan", "Buy-to-Let"];
// export const BUREAUS = ["Experian", "Equifax", "TransUnion", "Experian Business"];

// // ═══════════════════════════════════════════════════════════
// // TYPES
// // ═══════════════════════════════════════════════════════════
// export interface Lender {
//   id: number; name: string; short_code?: string | null; bank_type?: string | null;
//   payout_percentage?: number | null; payout_cycle?: string | null;
//   payout_slab?: { slabs?: { min: number; max: number | null; pct: number }[] } | null;
//   supported_products?: string[] | null;
//   expected_sanction_days?: number | null; expected_disbursement_days?: number | null;
//   interest_rate_min?: number | null; interest_rate_max?: number | null;
//   min_ticket_size?: number | null; max_ticket_size?: number | null;
//   min_tenure_months?: number | null; max_tenure_months?: number | null;
//   processing_fee_pct?: number | null;
//   rm_name?: string | null; rm_phone?: string | null; rm_email?: string | null;
//   escalation_contact?: string | null; escalation_phone?: string | null; regional_office?: string | null;
//   website?: string | null; notes?: string | null; is_active: boolean;
// }

// export interface Loan {
//   id: number; application_number: string; stage: LoanStage; loan_type?: string | null;
//   loan_amount?: number | null; approved_amount?: number | null; disbursed_amount?: number | null;
//   approved_tenure_months?: number | null; approved_interest_rate?: number | null;
//   tenure_months?: number | null; interest_rate?: number | null; emi_amount?: number | null;
//   processing_fee?: number | null;
//   applicant_name?: string | null; applicant_phone?: string | null; applicant_email?: string | null;
//   applicant_pan?: string | null; applicant_aadhaar?: string | null; applicant_dob?: string | null;
//   employment_type?: string | null; monthly_income?: number | null; cibil_score?: number | null;
//   purpose?: string | null; lead_id?: number | null;
//   lender_id?: number | null; agent_id?: number | null; created_at?: string; stage_updated_at?: string | null;
//   disbursed_at?: string | null; rejection_reason?: string | null; bank_reference_number?: string | null;
//   bank_contact_person?: string | null; sanction_letter_url?: string | null; sanction_conditions?: string | null;
// }

// export interface KycDoc {
//   id: number; doc_type: string; doc_label?: string | null; file_name?: string | null;
//   status: "pending" | "verified" | "rejected";
//   verified_at?: string | null; rejection_reason?: string | null;
// }

// export interface KycListItem extends KycDoc {
//   loan_id: number; applicant_name?: string | null; application_number?: string | null; created_at?: string;
// }

// export interface Commission {
//   id: number; loan_id: number; agent_id?: number | null; disbursed_amount?: number | null;
//   payout_percentage?: number | null; expected_amount?: number | null; tds_deducted?: number | null;
//   net_expected?: number | null; received_amount?: number | null; received_date?: string | null;
//   status: "pending" | "received" | "partial" | "disputed";
//   bank_reference?: string | null; invoice_number?: string | null;
//   dispute_reason?: string | null; resolution_notes?: string | null; created_at?: string;
// }

// export interface CommissionSummary {
//   total_commissions: number; total_expected: number; total_net_expected: number;
//   total_received: number; total_pending: number;
// }

// export interface CreditCheck {
//   id: number; loan_id?: number | null; lead_id?: number | null; bureau_name?: string | null;
//   cibil_score?: number | null; score_band?: string | null; risk_category?: string | null;
//   enquiries_last_6m?: number | null; active_loans?: number | null; overdue_amount?: number | null;
//   report_url?: string | null; provider_reference?: string | null; consent_given?: boolean | null;
//   fetched_at?: string | null;
// }

// export interface ChecklistItem {
//   label: string;
//   category?: string;
//   status: "verified" | "pending" | "rejected" | "missing";
//   accepted_types: string[];
//   doc_ids: number[];
//   stage_required_at?: string;
//   is_blocking?: boolean;
// }

// export interface Blocker { type: string; message: string; fields?: string[]; items?: string[] }
// export interface Readiness { ready: boolean; blockers: Blocker[]; checklist?: ChecklistItem[] }
// export interface TimelineItem { from: string | null; to: string; by?: number | null; remarks?: string | null; at?: string | null }

// export interface Loan360 {
//   loan: Loan;
//   lender: { id: number; name: string; short_code?: string; payout_percentage?: number; rm_name?: string; rm_phone?: string; expected_sanction_days?: number } | null;
//   documents: KycDoc[];
//   document_checklist: ChecklistItem[];
//   commission: Commission | null;
//   credit_checks: CreditCheck[];
//   timeline: TimelineItem[];
//   next_stages: LoanStage[];
//   submission_readiness: Readiness;
//   summary: { docs_pending: number; docs_verified: number; docs_rejected: number; days_in_stage: number };
// }

// export interface EligibleLender {
//   id: number; name: string; short_code?: string; bank_type?: string; payout_percentage: number;
//   interest_rate_min?: number | null; interest_rate_max?: number | null; processing_fee_pct?: number | null;
//   expected_sanction_days?: number | null; expected_disbursement_days?: number | null;
// }

// export interface BulkResult { stage: string; updated: number[]; failed: { loan_id: number; error: any }[] }

// export interface LenderDeals {
//   lender: { id: number; name: string; payout_percentage: number; expected_sanction_days: number; expected_disbursement_days: number };
//   stats: {
//     total_deals: number; stage_counts: Record<string, number>; disbursed_amount: number; approval_rate_pct: number;
//     avg_submit_to_disburse_days: number | null; commission_net_expected: number; commission_received: number;
//   };
//   deals: { id: number; application_number: string; applicant_name?: string; loan_type?: string; loan_amount?: number;
//     approved_amount?: number; disbursed_amount?: number; stage: LoanStage; created_at?: string; disbursed_at?: string }[];
// }

// // ───────── Stats ─────────
// export function useLoanStats() {
//   const { data, loading, error, reload } = useApi<Loan[]>("/loans", { limit: 500 });
//   const stats = useMemo(() => {
//     const rows = data ?? [];
//     const counts: Record<string, number> = {};
//     let pipeline = 0, disbursedMonth = 0;
//     const ms = new Date(); ms.setDate(1); ms.setHours(0, 0, 0, 0);
//     rows.forEach((l) => {
//       counts[l.stage] = (counts[l.stage] ?? 0) + 1;
//       if (["docs_pending", "submitted_to_bank", "under_review"].includes(l.stage)) pipeline += l.loan_amount ?? 0;
//       if (l.stage === "disbursed" && l.disbursed_at && new Date(l.disbursed_at) >= ms) disbursedMonth += l.disbursed_amount ?? 0;
//     });
//     const total = rows.length;
//     return {
//       counts, total, pipeline, disbursedMonth,
//       conversion: total ? Math.round(((counts.disbursed ?? 0) / total) * 1000) / 10 : 0,
//       capped: total >= 500,
//     };
//   }, [data]);
//   return { ...stats, loading, error, reload };
// }

// // ═══════════════════════════════════════════════════════════
// // UK Currency & Date Formatters
// // ═══════════════════════════════════════════════════════════
// export const gbp = (n?: number | null) =>
//   n === null || n === undefined ? "—" : `£${Number(n).toLocaleString("en-GB", { maximumFractionDigits: 0 })}`;

// export const gbpCompact = (n?: number | null) => {
//   if (n === null || n === undefined) return "—";
//   const v = Number(n);
//   if (v >= 1e6) return `£${(v / 1e6).toFixed(2)}M`;
//   if (v >= 1e3) return `£${(v / 1e3).toFixed(1)}K`;
//   return `£${v.toFixed(0)}`;
// };

// export const fmtDate = (d?: string | null) =>
//   d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

// export const fmtDateTime = (d?: string | null) =>
//   d ? new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

// export const label = (s?: string | null) =>
//   (s ?? "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

// export const detailText = (d: any): string => {
//   if (typeof d === "string") return d;
//   if (d && typeof d === "object") {
//     const extra = Array.isArray(d.blockers) ? d.blockers.map((b: Blocker) => b.message).join("; ") : "";
//     return [d.message, extra].filter(Boolean).join(" — ") || JSON.stringify(d);
//   }
//   return String(d);
// };

// // ═══════════════════════════════════════════════════════════
// // Helper: Get category-wise document checklist
// // ═══════════════════════════════════════════════════════════
// export function getDocumentsByCategory(checklist: ChecklistItem[]) {
//   return UK_DOCUMENT_CATEGORIES.map((cat) => {
//     const items = checklist.filter((item) =>
//       cat.documents.some((doc) => item.accepted_types.includes(doc.value))
//     );
//     return {
//       category: cat.category,
//       key: cat.key,
//       items,
//     };
//   }).filter((cat) => cat.items.length > 0);
// }

// // ═══════════════════════════════════════════════════════════
// // ⭐ Backward Compatibility Aliases (for UK demo)
// // ═══════════════════════════════════════════════════════════
// export const inr = gbp;
// export const inrCompact = gbpCompact;
// export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;




// src/lib/fintech-api.ts
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch, apiDownload, API_URL } from "@/lib/api";

const BASE = "/api/v1/fintech";

export type Query = Record<string, string | number | boolean | null | undefined>;

export async function api<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; form?: FormData; query?: Query } = {},
): Promise<T> {
  const qs = new URLSearchParams();
  Object.entries(opts.query ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  });
  const url = `${BASE}${path}${qs.toString() ? `?${qs}` : ""}`;
  const init: RequestInit = { method: opts.method ?? "GET" };
  if (opts.form) init.body = opts.form;
  else if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
  return apiFetch<T>(url, init);
}

export function downloadKyc(docId: number, fileName: string) {
  return apiDownload(`${BASE}/kyc/${docId}/download`, fileName);
}

export async function downloadSanctionLetter(loanId: number, appNo: string) {
  const res = await fetch(`${API_URL}${BASE}/loans/${loanId}/sanction-letter`, {
    headers: {
      Authorization: `Bearer ${localStorage.getItem("access_token") ?? ""}`,
      "ngrok-skip-browser-warning": "true",
    },
  });
  if (res.status === 401) throw new Error("Session expired. Please log in again.");
  if (!res.ok) {
    let m = "Download failed";
    try { const j = await res.json(); if (typeof j.detail === "string") m = j.detail; } catch { /* ignore */ }
    throw new Error(m);
  }
  const blob = await res.blob();
  const ext = ({ "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" } as Record<string, string>)[blob.type] ?? "pdf";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `sanction_${appNo}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

export function useApi<T = any>(path: string | null, query?: Query) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(!!path);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify([path, query]);
  const load = useCallback(async () => {
    if (!path) { setLoading(false); setData(null); return; }
    setLoading(true);
    setError(null);
    try {
      setData(await api<T>(path, { query }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => { load(); }, [load]);
  return { data, loading, error, reload: load, setData };
}

// ───────── Constants ─────────
export type LoanStage =
  | "docs_pending" | "submitted_to_bank" | "under_review"
  | "sanctioned" | "disbursed" | "rejected";

export const STAGES: { value: LoanStage; label: string; tone: string; dot: string }[] = [
  { value: "docs_pending", label: "Docs Pending", tone: "bg-amber-500/10 text-amber-600", dot: "bg-amber-500" },
  { value: "submitted_to_bank", label: "Submitted", tone: "bg-blue-500/10 text-blue-600", dot: "bg-blue-500" },
  { value: "under_review", label: "Under Review", tone: "bg-violet-500/10 text-violet-600", dot: "bg-violet-500" },
  { value: "sanctioned", label: "Sanctioned", tone: "bg-emerald-500/10 text-emerald-600", dot: "bg-emerald-500" },
  { value: "disbursed", label: "Disbursed", tone: "bg-green-600/10 text-green-700", dot: "bg-green-600" },
  { value: "rejected", label: "Rejected", tone: "bg-red-500/10 text-red-600", dot: "bg-red-500" },
];
export const stageMeta = (s: string) => STAGES.find((x) => x.value === s) ?? STAGES[0];

export const ALLOWED_NEXT: Record<LoanStage, LoanStage[]> = {
  docs_pending: ["submitted_to_bank", "rejected"],
  submitted_to_bank: ["under_review", "sanctioned", "rejected", "docs_pending"],
  under_review: ["sanctioned", "rejected", "docs_pending"],
  sanctioned: ["disbursed", "rejected"],
  disbursed: [],
  rejected: ["docs_pending"],
};

// ═══════════════════════════════════════════════════════════
// ⭐ INDIAN DOCUMENT TYPES
// ═══════════════════════════════════════════════════════════
export const INDIAN_DOCUMENT_CATEGORIES = [
  {
    category: "Identity Proof (KYC)",
    key: "identity",
    documents: [
      { value: "aadhaar", label: "Aadhaar Card" },
      { value: "pan", label: "PAN Card" },
      { value: "voter_id", label: "Voter ID" },
      { value: "passport", label: "Passport" },
      { value: "driving_license", label: "Driving License" },
    ],
  },
  {
    category: "Address Proof",
    key: "address",
    documents: [
      { value: "utility_bill", label: "Utility Bill (Electricity/Water)" },
      { value: "rent_agreement", label: "Rent Agreement" },
      { value: "bank_statement_address", label: "Bank Statement (Address)" },
    ],
  },
  {
    category: "Income & Employment Proof",
    key: "income",
    documents: [
      { value: "salary_slip", label: "Salary Slip (Last 3 Months)" },
      { value: "form_16", label: "Form 16" },
      { value: "itr", label: "Income Tax Return (ITR)" },
      { value: "bank_statement", label: "Bank Statement (Last 6 Months)" },
      { value: "gst_returns", label: "GST Returns" },
    ],
  },
  {
    category: "Property Documents",
    key: "property",
    documents: [
      { value: "property_papers", label: "Property Papers" },
      { value: "sale_deed", label: "Sale Deed" },
      { value: "noc", label: "NOC" },
    ],
  },
  {
    category: "Other / Custom",
    key: "other",
    documents: [
      { value: "photograph", label: "Passport Size Photograph" },
      { value: "signature", label: "Signature" },
      { value: "other", label: "Other Document" },
    ],
  },
] as const;

// Flat list for dropdowns
export const DOC_TYPES = INDIAN_DOCUMENT_CATEGORIES.flatMap((c) =>
  c.documents.map((d) => d.value)
);

export const EMPLOYMENT_TYPES = ["salaried", "self_employed", "business", "student", "retired"];
export const LOAN_TYPES = ["Personal Loan", "Home Loan", "Business Loan", "Loan Against Property", "Auto Loan", "Gold Loan", "Education Loan", "Vehicle Loan"];
export const BUREAUS = ["CIBIL", "Experian", "Equifax", "CRIF"];

// ═══════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════
export interface Lender {
  id: number; name: string; short_code?: string | null; bank_type?: string | null;
  payout_percentage?: number | null; payout_cycle?: string | null;
  payout_slab?: { slabs?: { min: number; max: number | null; pct: number }[] } | null;
  supported_products?: string[] | null;
  expected_sanction_days?: number | null; expected_disbursement_days?: number | null;
  interest_rate_min?: number | null; interest_rate_max?: number | null;
  min_ticket_size?: number | null; max_ticket_size?: number | null;
  min_tenure_months?: number | null; max_tenure_months?: number | null;
  processing_fee_pct?: number | null;
  rm_name?: string | null; rm_phone?: string | null; rm_email?: string | null;
  escalation_contact?: string | null; escalation_phone?: string | null; regional_office?: string | null;
  website?: string | null; notes?: string | null; is_active: boolean;
}

export interface Loan {
  id: number; application_number: string; stage: LoanStage; loan_type?: string | null;
  loan_amount?: number | null; approved_amount?: number | null; disbursed_amount?: number | null;
  approved_tenure_months?: number | null; approved_interest_rate?: number | null;
  tenure_months?: number | null; interest_rate?: number | null; emi_amount?: number | null;
  processing_fee?: number | null;
  applicant_name?: string | null; applicant_phone?: string | null; applicant_email?: string | null;
  applicant_pan?: string | null; applicant_aadhaar?: string | null; applicant_dob?: string | null;
  employment_type?: string | null; monthly_income?: number | null; cibil_score?: number | null;
  purpose?: string | null; lead_id?: number | null;
  lender_id?: number | null; agent_id?: number | null; created_at?: string; stage_updated_at?: string | null;
  disbursed_at?: string | null; rejection_reason?: string | null; bank_reference_number?: string | null;
  bank_contact_person?: string | null; sanction_letter_url?: string | null; sanction_conditions?: string | null;
  // fields edited by the loan-type specific form
  company_name?: string | null; designation?: string | null; work_experience?: number | null; existing_emis?: number | null;
  down_payment?: number | null; property_address?: string | null; property_value?: number | null; property_type?: string | null;
  property_doc_available?: boolean | null;
  co_applicant_name?: string | null; co_applicant_pan?: string | null; co_applicant_income?: number | null; co_applicant_relation?: string | null;
  custom_fields?: Record<string, any> | null;
}

/** Result of reading an ID image with OCR + auto-verification (see backend kyc_ocr_service). */
export interface OcrSummary {
  status: "verified" | "mismatch" | "unreadable" | "failed" | "extracted" | "skipped" | "unsupported";
  message: string;
  holder?: "applicant" | "co_applicant";
  doc_type?: string | null;
  /** Masked values only – full PAN / Aadhaar numbers never reach the browser. */
  fields?: { number?: string; name?: string; father_name?: string; dob?: string; gender?: string };
  checks?: Record<string, boolean | null>;
  cibil?: { score?: number; band?: string; note?: string; error?: string } | null;
  at?: string;
}

/** Document types the OCR API can read. */
export const OCR_DOC_TYPES = ["pan", "aadhaar", "voter_id", "driving_license", "passport"];

export interface KycDoc {
  id: number; doc_type: string; doc_label?: string | null; file_name?: string | null;
  status: "pending" | "verified" | "rejected";
  verified_at?: string | null; rejection_reason?: string | null;
  ocr?: OcrSummary | null;
}

export interface KycListItem extends KycDoc {
  loan_id: number; applicant_name?: string | null; application_number?: string | null; created_at?: string;
}

export interface Commission {
  id: number; loan_id: number; agent_id?: number | null; disbursed_amount?: number | null;
  payout_percentage?: number | null; expected_amount?: number | null; tds_deducted?: number | null;
  net_expected?: number | null; received_amount?: number | null; received_date?: string | null;
  status: "pending" | "received" | "partial" | "disputed";
  bank_reference?: string | null; invoice_number?: string | null;
  dispute_reason?: string | null; resolution_notes?: string | null; created_at?: string;
}

export interface CommissionSummary {
  total_commissions: number; total_expected: number; total_net_expected: number;
  total_received: number; total_pending: number;
}

export interface CreditCheck {
  id: number; loan_id?: number | null; lead_id?: number | null; bureau_name?: string | null;
  cibil_score?: number | null; score_band?: string | null; risk_category?: string | null;
  enquiries_last_6m?: number | null; active_loans?: number | null; overdue_amount?: number | null;
  report_url?: string | null; provider_reference?: string | null; consent_given?: boolean | null;
  fetched_at?: string | null;
}

export interface ChecklistItem {
  label: string;
  category?: string;
  status: "verified" | "pending" | "rejected" | "missing";
  accepted_types: string[];
  doc_ids: number[];
  stage_required_at?: string;
  is_blocking?: boolean;
  /** false = optional document group (never blocks submission) */
  is_required?: boolean;
  /** optional group that becomes required when a condition on the form is met */
  conditional?: boolean;
  note?: string;
  accepted_documents?: { value: string; label: string }[];
}

export interface Blocker { type: string; message: string; fields?: string[]; items?: string[] }
/** One eligibility rule of the loan type. ok=false blocks the next stage, ok=null = cannot be checked yet. */
export interface CriteriaRule { id: string; label: string; ok: boolean | null; message: string }
export interface Readiness { ready: boolean; blockers: Blocker[]; checklist?: ChecklistItem[]; criteria?: CriteriaRule[] }
export interface TimelineItem { from: string | null; to: string; by?: number | null; remarks?: string | null; at?: string | null }

export interface Loan360 {
  loan: Loan;
  lender: { id: number; name: string; short_code?: string; payout_percentage?: number; rm_name?: string; rm_phone?: string; expected_sanction_days?: number } | null;
  documents: KycDoc[];
  document_checklist: ChecklistItem[];
  commission: Commission | null;
  credit_checks: CreditCheck[];
  timeline: TimelineItem[];
  next_stages: LoanStage[];
  submission_readiness: Readiness;
  summary: { docs_pending: number; docs_verified: number; docs_rejected: number; days_in_stage: number };
}

export interface EligibleLender {
  id: number; name: string; short_code?: string; bank_type?: string; payout_percentage: number;
  interest_rate_min?: number | null; interest_rate_max?: number | null; processing_fee_pct?: number | null;
  expected_sanction_days?: number | null; expected_disbursement_days?: number | null;
}

export interface BulkResult { stage: string; updated: number[]; failed: { loan_id: number; error: any }[] }

export interface LenderDeals {
  lender: { id: number; name: string; payout_percentage: number; expected_sanction_days: number; expected_disbursement_days: number };
  stats: {
    total_deals: number; stage_counts: Record<string, number>; disbursed_amount: number; approval_rate_pct: number;
    avg_submit_to_disburse_days: number | null; commission_net_expected: number; commission_received: number;
  };
  deals: { id: number; application_number: string; applicant_name?: string; loan_type?: string; loan_amount?: number;
    approved_amount?: number; disbursed_amount?: number; stage: LoanStage; created_at?: string; disbursed_at?: string }[];
}

// ───────── Stats ─────────
export function useLoanStats() {
  const { data, loading, error, reload } = useApi<Loan[]>("/loans", { limit: 500 });
  const stats = useMemo(() => {
    const rows = data ?? [];
    const counts: Record<string, number> = {};
    let pipeline = 0, disbursedMonth = 0;
    const ms = new Date(); ms.setDate(1); ms.setHours(0, 0, 0, 0);
    rows.forEach((l) => {
      counts[l.stage] = (counts[l.stage] ?? 0) + 1;
      if (["docs_pending", "submitted_to_bank", "under_review"].includes(l.stage)) pipeline += l.loan_amount ?? 0;
      if (l.stage === "disbursed" && l.disbursed_at && new Date(l.disbursed_at) >= ms) disbursedMonth += l.disbursed_amount ?? 0;
    });
    const total = rows.length;
    return {
      counts, total, pipeline, disbursedMonth,
      conversion: total ? Math.round(((counts.disbursed ?? 0) / total) * 1000) / 10 : 0,
      capped: total >= 500,
    };
  }, [data]);
  return { ...stats, loading, error, reload };
}

// ═══════════════════════════════════════════════════════════
// Indian Currency & Date Formatters
// ═══════════════════════════════════════════════════════════
export const inr = (n?: number | null) =>
  n === null || n === undefined ? "—" : `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export const inrCompact = (n?: number | null) => {
  if (n === null || n === undefined) return "—";
  const v = Number(n);
  if (v >= 1e7) return `₹${(v / 1e7).toFixed(2)}Cr`;
  if (v >= 1e5) return `₹${(v / 1e5).toFixed(2)}L`;
  if (v >= 1e3) return `₹${(v / 1e3).toFixed(1)}K`;
  return `₹${v.toFixed(0)}`;
};

// Keep aliases for backward compatibility
export const gbp = inr;
export const gbpCompact = inrCompact;

export const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export const fmtDateTime = (d?: string | null) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

export const label = (s?: string | null) =>
  (s ?? "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export const detailText = (d: any): string => {
  if (typeof d === "string") return d;
  if (d && typeof d === "object") {
    const extra = Array.isArray(d.blockers) ? d.blockers.map((b: Blocker) => b.message).join("; ") : "";
    return [d.message, extra].filter(Boolean).join(" — ") || JSON.stringify(d);
  }
  return String(d);
};

// ═══════════════════════════════════════════════════════════
// Helper: Get category-wise document checklist
// ═══════════════════════════════════════════════════════════
export function getDocumentsByCategory(checklist: ChecklistItem[]) {
  return INDIAN_DOCUMENT_CATEGORIES.map((cat) => {
    const items = checklist.filter((item) =>
      cat.documents.some((doc) => item.accepted_types.includes(doc.value))
    );
    return {
      category: cat.category,
      key: cat.key,
      items,
    };
  }).filter((cat) => cat.items.length > 0);
}

// ═══════════════════════════════════════════════════════════
// LOAN PRODUCTS  –  the form, documents and limits are driven by the loan type
// (backend: app/services/loan_products.py  →  GET /loan-products)
// ═══════════════════════════════════════════════════════════
export interface FieldOption { value: string; label: string }
export interface ShowIf { field: string; in?: string[]; not_in?: string[]; equals?: any; gte?: number }
export interface ProductField {
  key: string; label: string; type: "text" | "number" | "select" | "textarea" | "boolean" | "date";
  /** "column" = real loan column, "custom" = loan.custom_fields[key] */
  target: "column" | "custom"; section: string; required: boolean;
  options?: FieldOption[]; show_if?: ShowIf; placeholder?: string; help?: string; unit?: string;
  min?: number; max?: number; full?: boolean;
}
export interface ProductDocGroup {
  category: string; label: string; types: string[]; required: boolean; conditional: boolean; note: string;
  accepted_documents: FieldOption[];
}
export interface LoanProduct {
  key: string; label: string; description: string; aliases: string[];
  amount: { min: number; max: number; step: number };
  tenure: { min: number; max: number; default: number };
  rate: { min: number; max: number };
  co_applicant: "none" | "optional" | "recommended" | "required";
  ltv_max?: number | null; ltv_value_key?: string | null;
  fields: ProductField[];
  documents: Record<string, ProductDocGroup[]>;
}
export interface LenderOption extends EligibleLender {
  eligible: boolean; reason?: string | null; suggested_rate?: number | null; logo_url?: string | null;
  min_ticket_size?: number | null; max_ticket_size?: number | null;
  min_tenure_months?: number | null; max_tenure_months?: number | null;
}

let _productsCache: LoanProduct[] | null = null;
export function useLoanProducts() {
  const [products, setProducts] = useState<LoanProduct[]>(_productsCache ?? []);
  const [loading, setLoading] = useState(!_productsCache);
  const [error, setError] = useState("");
  useEffect(() => {
    if (_productsCache) return;
    api<LoanProduct[]>("/loan-products")
      .then((r) => { _productsCache = r; setProducts(r); })
      .catch((e: any) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  return { products, loading, error };
}

/** "Home" / "Home Loan" / "Housing" → product key ("home"); null when unknown. */
export function productKeyOf(products: LoanProduct[], loanType?: string | null): string | null {
  const v = (loanType ?? "").trim().toLowerCase().replace(/_/g, " ");
  if (!v) return null;
  return products.find((p) => p.aliases.includes(v) || p.label.toLowerCase() === v)?.key
    ?? products.find((p) => v.includes(p.key))?.key ?? null;
}

/** Evaluate a field's show_if against the current form values. */
export function fieldVisible(f: { show_if?: ShowIf }, get: (k: string) => any): boolean {
  const c = f.show_if;
  if (!c) return true;
  const raw = get(c.field);
  const v = raw === undefined || raw === null ? "" : String(raw).trim().toLowerCase();
  if (c.in) return c.in.map((x) => String(x).toLowerCase()).includes(v);
  if (c.not_in) return !c.not_in.map((x) => String(x).toLowerCase()).includes(v);
  if (c.equals !== undefined) return c.equals === true ? raw === true : v === String(c.equals).toLowerCase();
  if (c.gte !== undefined) return Number(raw) >= c.gte;
  return true;
}

/** Standard reducing-balance EMI. */
export function calcEmi(principal: number, annualRate: number, months: number): number | null {
  if (!(principal > 0) || !(months > 0) || !(annualRate >= 0)) return null;
  const r = annualRate / 12 / 100;
  if (r === 0) return principal / months;
  const f = Math.pow(1 + r, months);
  return (principal * r * f) / (f - 1);
}

// ⭐ PAN Regex
export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

// ───────── Banxx / CreditLinks Personal Loan integration ─────────
export interface BanxxOffer {
  id: number;
  provider_lender_id: number;
  lender_name: string;
  lender_logo?: string | null;
  offer_amount_up_to?: string | null;
  offer_tenure?: string | null;
  offer_interest_rate?: string | null;
  offer_processing_fees?: string | null;
  kfs_url?: string | null;
  disbursed_date?: string | null;
  disbursed_amount?: string | null;
  rejection_reason?: string | null;
  status?: string | null;
  offer_link?: string | null;
  is_unmatched: boolean;
  fetched_at?: string | null;
}

export interface BanxxPersonalLoanPayload {
  pincode: string;
  employment_status: 1 | 2;
  consent_date: string;
  consent_ip: string;
  wait_for_all_offers: 0 | 1 | 2;
  employer_name?: string;
  office_pincode?: string;
  business_registration_type?: number;
  residence_type?: number;
  business_entity_type?: number;
  business_current_turnover?: number;
  business_years?: number;
  business_account?: number;
  credit_score_class?: number;
  gl_intent?: number;
}

export interface BanxxOffersResponse {
  mapping_id: number;
  provider_lead_id: string;
  offers: BanxxOffer[];
  offers_count?: number;
}

export interface BanxxSubmitResponse {
  mapping_id: number;
  provider_lead_id: string;
  message: string;
  offers?: BanxxOffer[];
}

export interface BanxxSummaryResponse {
  provider_lead_id: string;
  offers_total?: number | null;
  min_mpr?: number | string | null;
  max_mpr?: number | string | null;
  redirection_url?: string | null;
}

export const submitBanxxPersonalLoan = (loanId: number, body: BanxxPersonalLoanPayload) =>
  api<BanxxSubmitResponse>(`/loans/${loanId}/banxx/personal/submit`, { method: "POST", body });

export const getBanxxPersonalLoanOffers = (loanId: number) =>
  api<BanxxOffersResponse>(`/loans/${loanId}/banxx/personal/offers`);

export const refreshBanxxPersonalLoanOffers = (loanId: number) =>
  api<BanxxOffersResponse>(`/loans/${loanId}/banxx/personal/offers/refresh`, { method: "POST" });

export const refreshBanxxPersonalLoanSummary = (loanId: number) =>
  api<BanxxSummaryResponse>(`/loans/${loanId}/banxx/personal/summary/refresh`, { method: "POST" });


export interface PlatformLender {
  id: number; name: string; short_code: string; bank_type: string; logo_url?: string | null; website?: string | null;
  supported_products: string[]; min_ticket_size?: number | null; max_ticket_size?: number | null;
  min_tenure_months?: number | null; max_tenure_months?: number | null; interest_rate_min?: number | null;
  interest_rate_max?: number | null; processing_fee_pct?: number | null; payout_percentage: number;
  payout_cycle: string; is_active: boolean; notes?: string | null;
}
