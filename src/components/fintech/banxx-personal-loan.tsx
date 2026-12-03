import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Clock3, ExternalLink, Landmark, Loader2, RefreshCw, Send, ShieldCheck } from "lucide-react";
import {
  BanxxOffer, BanxxPersonalLoanPayload, BanxxSummaryResponse, BanxxSubmitResponse,
  getBanxxPersonalLoanOffers, refreshBanxxPersonalLoanOffers, refreshBanxxPersonalLoanSummary, submitBanxxPersonalLoan,
  Loan,
} from "@/lib/fintech-api";
import { Card, ErrorBox, Notice, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";

type EmploymentStatus = 1 | 2;
type WaitMode = 0 | 1 | 2;

const BUSINESS_REGISTRATION = [
  { value: 1, label: "GST registration" },
  { value: 2, label: "Shop & Establishment" },
  { value: 3, label: "Municipal Corporation" },
  { value: 4, label: "Palika / Gram Panchayat" },
  { value: 5, label: "Udyog Aadhaar" },
  { value: 6, label: "Drugs / Food & Drugs licence" },
  { value: 7, label: "Other business proof" },
  { value: 8, label: "No business proof" },
];

const selectClass = inputCls;
const normalizeError = (error: unknown) => error instanceof Error ? error.message : String(error);

function isMissingBanxxMapping(error: unknown) {
  const message = normalizeError(error).toLowerCase();
  return message.includes("no banxx lead is linked") || message.includes("no banxx lead");
}

function isValidIp(value: string) {
  const v = value.trim();
  // Accept IPv4 and IPv6 literals; the backend validates the final value with IPvAnyAddress.
  if (v.includes(":")) return /^[0-9a-f:]+$/i.test(v) && v.length <= 45;
  const parts = v.split(".");
  return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) >= 0 && Number(part) <= 255);
}

function formatMoney(value?: string | null) {
  if (!value) return "—";
  const n = Number(value.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}` : value;
}

export function BanxxPersonalLoan({ loan, canSubmitApplication }: { loan: Loan; canSubmitApplication: boolean }) {
  const custom = loan.custom_fields ?? {};
  const initialEmployment: EmploymentStatus = ["self_employed", "business"].includes(String(loan.employment_type ?? "").toLowerCase()) ? 2 : 1;
  const [employment, setEmployment] = useState<EmploymentStatus>(initialEmployment);
  const [pincode, setPincode] = useState(String(custom.pincode ?? custom.residential_pincode ?? ""));
  const [consentIp, setConsentIp] = useState("");
  const [consent, setConsent] = useState(false);
  const [waitMode, setWaitMode] = useState<WaitMode>(2);
  const [employerName, setEmployerName] = useState(String(custom.employer_name ?? custom.employerName ?? loan.company_name ?? ""));
  const [officePincode, setOfficePincode] = useState(String(custom.office_pincode ?? custom.officePincode ?? ""));
  const [businessRegistrationType, setBusinessRegistrationType] = useState(String(custom.business_registration_type ?? "8"));
  const [residenceType, setResidenceType] = useState(String(custom.residence_type ?? ""));
  const [businessEntityType, setBusinessEntityType] = useState(String(custom.business_entity_type ?? ""));
  const [businessCurrentTurnover, setBusinessCurrentTurnover] = useState(String(custom.business_current_turnover ?? ""));
  const [businessYears, setBusinessYears] = useState(String(custom.business_years ?? ""));
  const [businessAccount, setBusinessAccount] = useState(String(custom.business_account ?? ""));
  const [offers, setOffers] = useState<BanxxOffer[]>([]);
  const [providerLeadId, setProviderLeadId] = useState("");
  const [mappingId, setMappingId] = useState<number | null>(null);
  const [summary, setSummary] = useState<BanxxSummaryResponse | null>(null);
  const [hasMapping, setHasMapping] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [busy, setBusy] = useState<"submit" | "offers" | "summary" | "" > ("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const stageAllowsSubmission = ["docs_pending", "submitted_to_bank", "under_review"].includes(loan.stage);
  const businessProofRequired = employment === 2 && Number(businessRegistrationType) !== 8;
  const canSubmit = useMemo(() => {
    const phone = String(loan.applicant_phone ?? "").replace(/\D/g, "");
    const pan = String(loan.applicant_pan ?? "").trim();
    const dob = Boolean(loan.applicant_dob);
    const email = Boolean(loan.applicant_email);
    const income = Number(loan.monthly_income ?? 0) > 0;
    const basic = phone.length === 10 && /^[A-Z]{5}[0-9]{4}[A-Z]$/i.test(pan) && dob && email && income && /^\d{6}$/.test(pincode);
    const employmentFields = employment === 1
      ? employerName.trim().length > 0 && /^\d{6}$/.test(officePincode)
      : Boolean(businessRegistrationType) && (!businessProofRequired || Boolean(residenceType && businessEntityType && businessCurrentTurnover && businessYears && businessAccount));
    return basic && employmentFields && consent && isValidIp(consentIp) && !hasMapping;
  }, [loan, pincode, employment, employerName, officePincode, businessRegistrationType, businessProofRequired, residenceType, businessEntityType, businessCurrentTurnover, businessYears, businessAccount, consent, consentIp, hasMapping]);

  const loadExisting = useCallback(async () => {
    setLoadingExisting(true);
    setError("");
    try {
      const response = await getBanxxPersonalLoanOffers(loan.id);
      setHasMapping(true);
      setMappingId(response.mapping_id);
      setProviderLeadId(response.provider_lead_id);
      setOffers(response.offers ?? []);
    } catch (e) {
      if (isMissingBanxxMapping(e)) {
        setHasMapping(false); setMappingId(null); setProviderLeadId(""); setOffers([]);
      } else { setError(normalizeError(e)); }
    } finally { setLoadingExisting(false); }
  }, [loan.id]);

  useEffect(() => {
    setEmployment(initialEmployment);
    setPincode(String(custom.pincode ?? custom.residential_pincode ?? ""));
    setEmployerName(String(custom.employer_name ?? custom.employerName ?? loan.company_name ?? ""));
    setOfficePincode(String(custom.office_pincode ?? custom.officePincode ?? ""));
    setBusinessRegistrationType(String(custom.business_registration_type ?? "8"));
    setResidenceType(String(custom.residence_type ?? ""));
    setBusinessEntityType(String(custom.business_entity_type ?? ""));
    setBusinessCurrentTurnover(String(custom.business_current_turnover ?? ""));
    setBusinessYears(String(custom.business_years ?? ""));
    setBusinessAccount(String(custom.business_account ?? ""));
    setConsent(false); setConsentIp(""); setSummary(null); setMessage("");
    loadExisting();
  }, [loan.id, loadExisting]);

  useEffect(() => {
    if (!hasMapping || busy) return;
    let current = true;
    const timer = setInterval(async () => {
      try {
        const response = await getBanxxPersonalLoanOffers(loan.id);
        if (current) setOffers(response.offers ?? []);
      } catch {
        // Keep the last successful response available until the next poll.
      }
    }, 30_000);
    return () => { current = false; clearInterval(timer); };
  }, [loan.id, hasMapping, busy]);

  function buildPayload(): BanxxPersonalLoanPayload {
    const payload: BanxxPersonalLoanPayload = {
      pincode: pincode.trim(), employment_status: employment,
      consent_date: new Date().toISOString(), consent_ip: consentIp.trim(), wait_for_all_offers: waitMode,
    };
    if (employment === 1) {
      payload.employer_name = employerName.trim(); payload.office_pincode = officePincode.trim();
    } else {
      payload.business_registration_type = Number(businessRegistrationType);
      if (Number(businessRegistrationType) !== 8) {
        payload.residence_type = Number(residenceType);
        payload.business_entity_type = Number(businessEntityType);
        payload.business_current_turnover = Number(businessCurrentTurnover);
        payload.business_years = Number(businessYears);
        payload.business_account = Number(businessAccount);
      }
    }
    return payload;
  }

  async function submit() {
    setError(""); setMessage("");
    if (!consent) return setError("Please confirm that the customer has given consent before submitting.");
    if (!isValidIp(consentIp)) return setError("Enter the actual customer IP address recorded when consent was obtained.");
    if (!/^\d{6}$/.test(pincode)) return setError("Enter a valid 6-digit residential pincode.");
    if (!loan.applicant_name || !loan.applicant_phone || !loan.applicant_pan || !loan.applicant_dob || !loan.applicant_email || !(Number(loan.monthly_income) > 0)) {
      return setError("Complete applicant name, mobile, PAN, date of birth, email and monthly income in the DigiCRM loan application first.");
    }
    if (employment === 1 && (!employerName.trim() || !/^\d{6}$/.test(officePincode))) return setError("Salaried applicants need employer name and a valid 6-digit office pincode.");
    if (employment === 2 && !businessRegistrationType) return setError("Select the business registration type.");
    if (businessProofRequired && (!residenceType || !businessEntityType || !businessCurrentTurnover || !businessYears || !businessAccount)) {
      return setError("Complete all required self-employed business details.");
    }
    setBusy("submit");
    try {
      const response: BanxxSubmitResponse = await submitBanxxPersonalLoan(loan.id, buildPayload());
      setHasMapping(true); setMappingId(response.mapping_id); setProviderLeadId(response.provider_lead_id);
      setOffers(response.offers ?? []); setMessage(response.message || "Application submitted to Banxx successfully.");
      setConsent(false);
    } catch (e) { setError(normalizeError(e)); } finally { setBusy(""); }
  }

  async function refreshOffers() {
    setBusy("offers"); setError(""); setMessage("");
    try {
      const response = await refreshBanxxPersonalLoanOffers(loan.id);
      setHasMapping(true); setMappingId(response.mapping_id); setProviderLeadId(response.provider_lead_id); setOffers(response.offers ?? []);
      setMessage(`${response.offers_count ?? response.offers?.length ?? 0} lender offer(s) refreshed.`);
    } catch (e) { setError(normalizeError(e)); } finally { setBusy(""); }
  }

  async function refreshSummary() {
    setBusy("summary"); setError(""); setMessage("");
    try {
      const response = await refreshBanxxPersonalLoanSummary(loan.id);
      setSummary(response); setMessage("Banxx application summary refreshed.");
    } catch (e) { setError(normalizeError(e)); } finally { setBusy(""); }
  }

  if (loadingExisting) return <Card className="p-4"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Checking Banxx application status…</div></Card>;

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2"><div className="rounded-lg bg-primary/10 p-2 text-primary"><Landmark className="h-5 w-5" /></div><div><h3 className="font-semibold">Banxx · CreditLinks Personal Loan</h3><p className="text-xs text-muted-foreground">Submit this DigiCRM applicant to Banxx and track customer-specific lender offers.</p></div></div>
          <span className={`rounded-full px-2 py-1 text-xs font-medium ${hasMapping ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}`}>{hasMapping ? "Submitted" : "Not submitted"}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
          <div className="rounded-lg bg-muted/50 p-2"><p className="text-muted-foreground">Applicant</p><p className="font-semibold">{loan.applicant_name || "Missing"}</p></div>
          <div className="rounded-lg bg-muted/50 p-2"><p className="text-muted-foreground">Mobile</p><p className="font-semibold">{loan.applicant_phone || "Missing"}</p></div>
          <div className="rounded-lg bg-muted/50 p-2"><p className="text-muted-foreground">Monthly income</p><p className="font-semibold">{loan.monthly_income ? `₹${Number(loan.monthly_income).toLocaleString("en-IN")}` : "Missing"}</p></div>
        </div>
        {providerLeadId && <p className="text-xs text-muted-foreground">Banxx Lead ID: <span className="font-mono font-semibold text-foreground">{providerLeadId}</span>{mappingId ? ` · DigiCRM mapping #${mappingId}` : ""}</p>}
        {error && <ErrorBox message={error} />}
        {message && <Notice tone="success">{message}</Notice>}
      </Card>

      {!hasMapping ? (
        canSubmitApplication && stageAllowsSubmission && <Card className="p-4 space-y-4">
          <div><h4 className="font-semibold text-sm">Request Banxx lender offers</h4><p className="text-xs text-muted-foreground mt-1">Applicant name, phone, PAN, DOB, email and monthly income are read from the saved DigiCRM loan application.</p></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium">Residential pincode *<input className={inputCls + " mt-1"} inputMode="numeric" maxLength={6} value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit pincode" /></label>
            <label className="text-xs font-medium">Employment status *<select className={selectClass + " mt-1"} value={employment} onChange={(e) => setEmployment(Number(e.target.value) as EmploymentStatus)}><option value={1}>Salaried</option><option value={2}>Self-employed</option></select></label>
          </div>
          {employment === 1 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium">Employer name *<input className={inputCls + " mt-1"} value={employerName} onChange={(e) => setEmployerName(e.target.value)} placeholder="Company / employer name" /></label>
              <label className="text-xs font-medium">Office pincode *<input className={inputCls + " mt-1"} inputMode="numeric" maxLength={6} value={officePincode} onChange={(e) => setOfficePincode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit office pincode" /></label>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="block text-xs font-medium">Business registration type *<select className={selectClass + " mt-1"} value={businessRegistrationType} onChange={(e) => setBusinessRegistrationType(e.target.value)}>{BUSINESS_REGISTRATION.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
              {businessProofRequired && <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium">Residence type *<select className={selectClass + " mt-1"} value={residenceType} onChange={(e) => setResidenceType(e.target.value)}><option value="">Select</option><option value="1">Rented</option><option value="2">Owned</option></select></label>
                <label className="text-xs font-medium">Business entity type *<select className={selectClass + " mt-1"} value={businessEntityType} onChange={(e) => setBusinessEntityType(e.target.value)}><option value="">Select</option><option value="1">Proprietorship</option><option value="2">Partnership</option><option value="3">Private Limited</option><option value="4">LLP</option></select></label>
                <label className="text-xs font-medium">Current business turnover *<select className={selectClass + " mt-1"} value={businessCurrentTurnover} onChange={(e) => setBusinessCurrentTurnover(e.target.value)}><option value="">Select</option><option value="2">Up to ₹12 lakh</option><option value="3">₹12–30 lakh</option><option value="4">Above ₹30 lakh</option></select></label>
                <label className="text-xs font-medium">Years in business *<select className={selectClass + " mt-1"} value={businessYears} onChange={(e) => setBusinessYears(e.target.value)}><option value="">Select</option><option value="1">Less than 1 year</option><option value="2">1–2 years</option><option value="3">More than 2 years</option></select></label>
                <label className="text-xs font-medium sm:col-span-2">Business current account? *<select className={selectClass + " mt-1"} value={businessAccount} onChange={(e) => setBusinessAccount(e.target.value)}><option value="">Select</option><option value="1">Yes</option><option value="2">No</option></select></label>
              </div>}
            </div>
          )}
          <label className="block text-xs font-medium">Offer response mode<select className={selectClass + " mt-1"} value={waitMode} onChange={(e) => setWaitMode(Number(e.target.value) as WaitMode)}><option value={0}>Wait up to 15 seconds for initial offers</option><option value={1}>Wait for all offers (may take up to 180 seconds)</option><option value={2}>Submit quickly; refresh offers after 15 seconds</option></select></label>
          <div className="rounded-lg border p-3 space-y-3">
            <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-600" /><p className="font-semibold text-sm">Customer consent</p></div>
            <p className="text-xs text-muted-foreground">Obtain the customer's permission before sharing their personal and financial information with Banxx and its lending partners.</p>
            <label className="block text-xs font-medium">Actual customer IP address at the time of consent *<input className={inputCls + " mt-1"} value={consentIp} onChange={(e) => setConsentIp(e.target.value)} placeholder="IPv4 or IPv6 address captured by your consent process" /></label>
            <label className="flex items-start gap-2 text-xs leading-5"><input type="checkbox" className="mt-0.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>I confirm that the customer has explicitly consented to sharing their application details with Banxx / CreditLinks and its lending partners. The consent timestamp will be recorded when I submit.</span></label>
            <p className="text-[11px] text-muted-foreground">Do not guess or fabricate the IP address or consent. The timestamp is generated when you submit after recording the customer's consent.</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[11px] text-muted-foreground">Required CRM details: valid mobile, PAN, DOB, email and monthly income.</p><button className={btnPrimary} disabled={!canSubmit || !!busy} onClick={submit}>{busy === "submit" ? <><Loader2 className="h-4 w-4 animate-spin" />Submitting…</> : <><Send className="h-4 w-4" />Submit to Banxx</>}</button></div>
        </Card>
      ) : (
        <>
          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="font-semibold text-sm">Banxx offers</h4><p className="text-xs text-muted-foreground">Offers belong to this applicant and Banxx lead.</p></div><div className="flex gap-2"><button className={btnGhost} disabled={!!busy} onClick={refreshOffers}>{busy === "offers" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Refresh offers</button><button className={btnGhost} disabled={!!busy} onClick={refreshSummary}>{busy === "summary" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clock3 className="h-4 w-4" />}Summary</button></div></div>
            {offers.length === 0 ? <div className="rounded-lg border border-dashed p-5 text-center"><AlertCircle className="mx-auto h-5 w-5 text-muted-foreground" /><p className="mt-2 text-sm font-medium">No offers received yet</p><p className="text-xs text-muted-foreground mt-1">Offers appear here automatically as Banxx returns them.</p></div> : <div className="space-y-3">
              {offers.map((offer) => <div key={`${offer.provider_lender_id}-${offer.is_unmatched ? "unmatched" : "matched"}`} className="rounded-lg border p-3 space-y-2">
                <div className="flex items-start justify-between gap-3"><div className="flex items-center gap-2 min-w-0">{offer.lender_logo ? <img src={offer.lender_logo} alt="" className="h-9 w-9 rounded-md object-contain border bg-white" /> : <div className="h-9 w-9 rounded-md bg-primary/10 text-primary flex items-center justify-center"><Landmark className="h-4 w-4" /></div>}<div className="min-w-0"><p className="font-semibold text-sm truncate">{offer.lender_name}</p><p className="text-[11px] text-muted-foreground">Lender ID: {offer.provider_lender_id}{offer.is_unmatched ? " · Unmatched offer" : ""}</p></div></div><span className="rounded-full bg-muted px-2 py-1 text-[11px]">{offer.status || "Status pending"}</span></div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Metric label="Offer amount" value={formatMoney(offer.offer_amount_up_to)} />
                  <Metric label="Interest rate" value={offer.offer_interest_rate || "—"} />
                  <Metric label="Tenure" value={offer.offer_tenure || "—"} />
                  <Metric label="Processing fee" value={offer.offer_processing_fees || "—"} />
                </div>
                {offer.rejection_reason && <p className="text-xs text-red-600">Reason: {offer.rejection_reason}</p>}
                {(offer.disbursed_amount || offer.disbursed_date) && <p className="text-xs text-muted-foreground">Disbursed: {offer.disbursed_amount || "—"}{offer.disbursed_date ? ` · ${offer.disbursed_date}` : ""}</p>}
                <div className="flex flex-wrap gap-3 text-xs">{offer.offer_link && <a className="inline-flex items-center gap-1 text-primary hover:underline" href={offer.offer_link} target="_blank" rel="noreferrer">Open lender journey <ExternalLink className="h-3 w-3" /></a>}{offer.kfs_url && <a className="inline-flex items-center gap-1 text-primary hover:underline" href={offer.kfs_url} target="_blank" rel="noreferrer">Key Fact Statement <ExternalLink className="h-3 w-3" /></a>}</div>
              </div>)}
            </div>}
          </Card>
          {summary && <Card className="p-4 space-y-2"><h4 className="font-semibold text-sm">Banxx application summary</h4><div className="grid grid-cols-3 gap-2"><Metric label="Total offers" value={String(summary.offers_total ?? "—")} /><Metric label="Minimum MPR" value={summary.min_mpr == null ? "—" : String(summary.min_mpr)} /><Metric label="Maximum MPR" value={summary.max_mpr == null ? "—" : String(summary.max_mpr)} /></div>{summary.redirection_url && <a className="inline-flex items-center gap-1 text-sm text-primary hover:underline" href={summary.redirection_url} target="_blank" rel="noreferrer">Continue application <ExternalLink className="h-4 w-4" /></a>}</Card>}
        </>
      )}
    </div>
  );
}

function Metric({ label: title, value }: { label: string; value: string }) {
  return <div className="rounded-md bg-muted/50 p-2"><p className="text-[10px] text-muted-foreground">{title}</p><p className="text-sm font-semibold break-words">{value}</p></div>;
}
