// Full college profile form (create + edit). Used by /college/new and /college/$collegeId.
import { useEffect, useState, type ReactNode } from "react";
import { Loader2, Save, X } from "lucide-react";
import { toast } from "sonner";
import { Card, Field, ErrorBox, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { ImageUploadField } from "@/components/cms/ImageUploadField";
import { useAuth } from "@/hooks/use-auth";
import {
  collegeApi, collegeLookups, PUBLICATION_STATUSES,
  type College, type CollegeCreate, type JsonMap, type PublicationStatus, type TenantOption,
} from "@/lib/college.api";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Quick-pick suggestions (any value can still be typed)
const AFFILIATIONS = ["AKTU", "CCS University", "Delhi University", "Mumbai University", "Pune University", "Anna University", "VTU", "JNTU", "GGSIPU", "Autonomous"];
const ACCREDITATIONS = ["NAAC A++", "NAAC A+", "NAAC A", "NAAC B++", "NBA", "NIRF Ranked", "ISO 9001:2015"];
const APPROVALS = ["UGC", "AICTE", "BCI", "MCI / NMC", "PCI", "NCTE", "DCI", "INC"];
const RECOGNITIONS = ["UGC 2(f)", "UGC 12(B)", "State Government", "Central Government", "Ministry of Education"];
const FACILITIES = ["Library", "Hostel", "Computer Labs", "Wi-Fi Campus", "Cafeteria", "Sports Complex", "Gym", "Transport", "Auditorium", "Medical Centre", "Placement Cell", "Research Centre"];
const RECRUITERS = ["TCS", "Infosys", "Wipro", "HCL", "Accenture", "Cognizant", "Capgemini", "Amazon", "Tech Mahindra"];

// ───────── small pieces ─────────
function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <Card>
      <div className="px-5 py-3.5 border-b">
        <h3 className="font-semibold text-sm">{title}</h3>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <div className="p-5 grid gap-4 sm:grid-cols-2">{children}</div>
    </Card>
  );
}

/** Chip input: pick from suggestions or type your own, Enter / comma to add. */
function TagInput({ label, value, onChange, suggestions, placeholder, className }: {
  label: string; value: string[]; onChange: (v: string[]) => void; suggestions: string[]; placeholder?: string; className?: string;
}) {
  const [draft, setDraft] = useState("");
  const listId = `tags-${label.replace(/\W+/g, "-").toLowerCase()}`;
  const add = (raw: string) => {
    const v = raw.trim();
    if (v && !value.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...value, v]);
    setDraft("");
  };
  return (
    <Field label={label} className={className}>
      <div>
        {value.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {value.map((t) => (
              <span key={t} className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary text-xs font-medium pl-2.5 pr-1 py-0.5">
                {t}
                <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} className="rounded-full p-0.5 hover:bg-primary/20" aria-label={`Remove ${t}`}><X className="h-3 w-3" /></button>
              </span>
            ))}
          </div>
        )}
        <input
          className={inputCls} list={listId} value={draft} autoComplete="off" placeholder={placeholder ?? "Select or type, press Enter to add"}
          onChange={(e) => {
            const v = e.target.value;
            // picking a datalist option fires onChange with the exact value → add straight away
            if (suggestions.includes(v)) add(v); else setDraft(v);
          }}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(draft); } }}
          onBlur={() => draft.trim() && add(draft)}
        />
        <datalist id={listId}>{suggestions.filter((s) => !value.includes(s)).map((s) => <option key={s} value={s} />)}</datalist>
      </div>
    </Field>
  );
}

// ───────── form state ─────────
type State = {
  tenant_id: string; publication_status: PublicationStatus;
  institution_name: string; college_code: string; description: string;
  logo_url: string; cover_image_url: string; brochure_url: string;
  email: string; phone: string; alternate_phone: string; website: string; contact_person: string;
  address: string; city: string; state: string; country: string; postal_code: string;
  affiliation: string[]; accreditation: string[]; approvals: string[]; recognition: string[];
  facilities: string[];
  hostel_available: boolean; hostel_boys: string; hostel_girls: string; hostel_fee: string; hostel_notes: string;
  place_percent: string; place_highest: string; place_average: string; place_recruiters: string[]; place_notes: string;
  admission_guidelines: string;
};

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
const obj = (v: unknown): JsonMap => (v && typeof v === "object" && !Array.isArray(v) ? (v as JsonMap) : {});

function toState(c: College | null, tenantId: string): State {
  const h = obj(c?.hostel_details), pl = obj(c?.placement_details);
  return {
    tenant_id: tenantId, publication_status: c?.publication_status ?? "draft",
    institution_name: str(c?.institution_name), college_code: str(c?.college_code), description: str(c?.description),
    logo_url: str(c?.logo_url), cover_image_url: str(c?.cover_image_url), brochure_url: str(c?.brochure_url),
    email: str(c?.email), phone: str(c?.phone), alternate_phone: str(c?.alternate_phone), website: str(c?.website), contact_person: str(c?.contact_person),
    address: str(c?.address), city: str(c?.city), state: str(c?.state), country: str(c?.country) || (c ? "" : "India"), postal_code: str(c?.postal_code),
    affiliation: list(c?.affiliation), accreditation: list(c?.accreditation), approvals: list(c?.approvals), recognition: list(c?.recognition),
    facilities: list(c?.facilities),
    hostel_available: Boolean(h.available), hostel_boys: str(h.boys_capacity), hostel_girls: str(h.girls_capacity), hostel_fee: str(h.annual_fee), hostel_notes: str(h.notes),
    place_percent: str(pl.placement_percentage), place_highest: str(pl.highest_package), place_average: str(pl.average_package),
    place_recruiters: list(pl.top_recruiters), place_notes: str(pl.notes),
    admission_guidelines: str(c?.admission_guidelines),
  };
}

const text = (v: string) => v.trim();
const num = (v: string) => (v.trim() === "" ? undefined : Number(v));

/** Merge our known keys over the stored object so unknown keys saved elsewhere are preserved. */
function mergeJson(base: JsonMap, patch: Record<string, unknown>): JsonMap {
  const out: JsonMap = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    const empty = v === undefined || v === "" || (Array.isArray(v) && v.length === 0);
    if (empty) delete out[k]; else out[k] = v;
  }
  return out;
}

function toPayload(f: State, existing: College | null): CollegeCreate {
  return {
    institution_name: text(f.institution_name),
    college_code: text(f.college_code) || null,
    description: text(f.description) || null,
    logo_url: text(f.logo_url) || null,
    cover_image_url: text(f.cover_image_url) || null,
    brochure_url: text(f.brochure_url) || null,
    email: text(f.email) || null,
    phone: text(f.phone) || null,
    alternate_phone: text(f.alternate_phone) || null,
    website: text(f.website) || null,
    contact_person: text(f.contact_person) || null,
    address: text(f.address) || null,
    city: text(f.city) || null,
    state: text(f.state) || null,
    country: text(f.country) || null,
    postal_code: text(f.postal_code) || null,
    affiliation: f.affiliation, accreditation: f.accreditation, approvals: f.approvals, recognition: f.recognition,
    facilities: f.facilities,
    hostel_details: mergeJson(obj(existing?.hostel_details), {
      available: f.hostel_available, boys_capacity: num(f.hostel_boys), girls_capacity: num(f.hostel_girls),
      annual_fee: num(f.hostel_fee), notes: text(f.hostel_notes),
    }),
    placement_details: mergeJson(obj(existing?.placement_details), {
      placement_percentage: num(f.place_percent), highest_package: num(f.place_highest), average_package: num(f.place_average),
      top_recruiters: f.place_recruiters, notes: text(f.place_notes),
    }),
    admission_guidelines: text(f.admission_guidelines) || null,
  };
}

// ───────── the form ─────────
export function CollegeProfileForm({ college, defaultTenantId, onSaved, onCancel }: {
  college: College | null;            // null = create
  defaultTenantId?: string;           // super admin: tenant preselected from the list page
  onSaved: (c: College) => void;
  onCancel: () => void;
}) {
  const { isSuperAdmin } = useAuth();
  const isNew = !college;
  const [f, setF] = useState<State>(() => toState(college, defaultTenantId ?? ""));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const tenants = useLoad(() => (isSuperAdmin && isNew ? collegeLookups.tenants() : Promise.resolve([] as TenantOption[])), [] as TenantOption[], [isSuperAdmin, isNew]);

  // re-sync when a different/updated college is loaded
  useEffect(() => { setF(toState(college, defaultTenantId ?? "")); }, [college?.id, college?.updated_at]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof State>(k: K, v: State[K]) => setF((p) => ({ ...p, [k]: v }));
  const on = (k: keyof State) => (e: React.ChangeEvent<any>) => set(k, e.target.value as never);

  function validate(): string {
    if (!text(f.institution_name)) return "Institution name is required";
    if (isNew && isSuperAdmin && !f.tenant_id) return "Select a tenant";
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) return "Email looks invalid";
    if (f.website.trim() && !/^https?:\/\//i.test(f.website.trim())) return "Website must start with http:// or https://";
    for (const [label, v] of [["Placement %", f.place_percent], ["Highest package", f.place_highest], ["Average package", f.place_average], ["Boys capacity", f.hostel_boys], ["Girls capacity", f.hostel_girls], ["Hostel fee", f.hostel_fee]] as const) {
      if (v.trim() && Number.isNaN(Number(v))) return `${label} must be a number`;
    }
    if (f.place_percent.trim() && (Number(f.place_percent) < 0 || Number(f.place_percent) > 100)) return "Placement % must be between 0 and 100";
    return "";
  }

  async function save() {
    const problem = validate();
    setErr(problem);
    if (problem) return;
    setBusy(true);
    try {
      const body = toPayload(f, college);
      let saved: College;
      if (isNew) {
        saved = await collegeApi.create({
          ...body, publication_status: f.publication_status,
          ...(isSuperAdmin && f.tenant_id ? { tenant_id: Number(f.tenant_id) } : {}),
        });
        toast.success("College profile created");
      } else {
        saved = await collegeApi.update(college!.id, body);
        toast.success("College profile updated");
      }
      onSaved(saved);
    } catch (e: any) { setErr(e.message); window.scrollTo({ top: 0, behavior: "smooth" }); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      {err && <ErrorBox message={err} />}

      <Section title="Basic details" hint="Name and identity of the institution">
        {isNew && isSuperAdmin && (
          <Field label="Tenant *" className="sm:col-span-2">
            <select className={inputCls} value={f.tenant_id} onChange={on("tenant_id")}>
              <option value="">{tenants.loading ? "Loading tenants…" : "Select a tenant"}</option>
              {tenants.data.map((t) => <option key={t.id} value={t.id}>{t.name}{t.subdomain ? ` (${t.subdomain})` : ""}</option>)}
            </select>
          </Field>
        )}
        <Field label="Institution name *" className="sm:col-span-2"><input className={inputCls} value={f.institution_name} onChange={on("institution_name")} placeholder="e.g. Sunrise Institute of Technology" /></Field>
        <Field label="College code"><input className={inputCls} value={f.college_code} onChange={on("college_code")} placeholder="Saved in UPPERCASE, e.g. SIT01" /></Field>
        {isNew && (
          <Field label="Publication status">
            <select className={inputCls} value={f.publication_status} onChange={on("publication_status")}>
              {PUBLICATION_STATUSES.map((s) => <option key={s} value={s}>{cap(s)}</option>)}
            </select>
          </Field>
        )}
        <Field label="Description" className="sm:col-span-2"><textarea rows={4} className={inputCls + " !h-auto py-2"} value={f.description} onChange={on("description")} placeholder="About the college, campus, vision…" /></Field>
      </Section>

      <Section title="Branding & documents" hint="Logo, cover image and brochure">
        <ImageUploadField label="Logo" value={f.logo_url} onChange={(u) => set("logo_url", u ?? "")} folder="college-logos" hint="JPG, PNG or WebP, up to 2 MB" />
        <ImageUploadField label="Cover image" value={f.cover_image_url} onChange={(u) => set("cover_image_url", u ?? "")} folder="college-covers" hint="Wide banner works best" />
        <Field label="Brochure URL" className="sm:col-span-2"><input className={inputCls} value={f.brochure_url} onChange={on("brochure_url")} placeholder="https://… (PDF link)" /></Field>
      </Section>

      <Section title="Contact" hint="Public contact details">
        <Field label="Contact person"><input className={inputCls} value={f.contact_person} onChange={on("contact_person")} /></Field>
        <Field label="Email"><input type="email" className={inputCls} value={f.email} onChange={on("email")} /></Field>
        <Field label="Phone"><input className={inputCls} inputMode="tel" maxLength={30} value={f.phone} onChange={on("phone")} /></Field>
        <Field label="Alternate phone"><input className={inputCls} inputMode="tel" maxLength={30} value={f.alternate_phone} onChange={on("alternate_phone")} /></Field>
        <Field label="Website" className="sm:col-span-2"><input className={inputCls} value={f.website} onChange={on("website")} placeholder="https://www.college.edu" /></Field>
      </Section>

      <Section title="Address">
        <Field label="Address" className="sm:col-span-2"><textarea rows={2} className={inputCls + " !h-auto py-2"} value={f.address} onChange={on("address")} /></Field>
        <Field label="City"><input className={inputCls} value={f.city} onChange={on("city")} /></Field>
        <Field label="State"><input className={inputCls} value={f.state} onChange={on("state")} /></Field>
        <Field label="Country"><input className={inputCls} value={f.country} onChange={on("country")} /></Field>
        <Field label="Postal code"><input className={inputCls} maxLength={20} value={f.postal_code} onChange={on("postal_code")} /></Field>
      </Section>

      <Section title="Affiliation & accreditation" hint="Pick from the list or type your own, then press Enter">
        <TagInput label="Affiliation" value={f.affiliation} onChange={(v) => set("affiliation", v)} suggestions={AFFILIATIONS} />
        <TagInput label="Accreditation" value={f.accreditation} onChange={(v) => set("accreditation", v)} suggestions={ACCREDITATIONS} />
        <TagInput label="Approvals" value={f.approvals} onChange={(v) => set("approvals", v)} suggestions={APPROVALS} />
        <TagInput label="Recognition" value={f.recognition} onChange={(v) => set("recognition", v)} suggestions={RECOGNITIONS} />
      </Section>

      <Section title="Facilities">
        <TagInput className="sm:col-span-2" label="Campus facilities" value={f.facilities} onChange={(v) => set("facilities", v)} suggestions={FACILITIES} />
      </Section>

      <Section title="Hostel details">
        <label className="sm:col-span-2 flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4" checked={f.hostel_available} onChange={(e) => set("hostel_available", e.target.checked)} />
          Hostel facility available
        </label>
        <Field label="Boys capacity"><input type="number" min={0} className={inputCls} value={f.hostel_boys} onChange={on("hostel_boys")} /></Field>
        <Field label="Girls capacity"><input type="number" min={0} className={inputCls} value={f.hostel_girls} onChange={on("hostel_girls")} /></Field>
        <Field label="Annual hostel fee (₹)"><input type="number" min={0} className={inputCls} value={f.hostel_fee} onChange={on("hostel_fee")} /></Field>
        <div className="hidden sm:block" />
        <Field label="Notes" className="sm:col-span-2"><textarea rows={2} className={inputCls + " !h-auto py-2"} value={f.hostel_notes} onChange={on("hostel_notes")} placeholder="Mess, AC rooms, warden, rules…" /></Field>
      </Section>

      <Section title="Placement details">
        <Field label="Placement (%)"><input type="number" min={0} max={100} className={inputCls} value={f.place_percent} onChange={on("place_percent")} /></Field>
        <Field label="Highest package (LPA)"><input type="number" min={0} step="0.1" className={inputCls} value={f.place_highest} onChange={on("place_highest")} /></Field>
        <Field label="Average package (LPA)"><input type="number" min={0} step="0.1" className={inputCls} value={f.place_average} onChange={on("place_average")} /></Field>
        <div className="hidden sm:block" />
        <TagInput className="sm:col-span-2" label="Top recruiters" value={f.place_recruiters} onChange={(v) => set("place_recruiters", v)} suggestions={RECRUITERS} />
        <Field label="Notes" className="sm:col-span-2"><textarea rows={2} className={inputCls + " !h-auto py-2"} value={f.place_notes} onChange={on("place_notes")} /></Field>
      </Section>

      <Section title="Admission">
        <Field label="Admission guidelines" className="sm:col-span-2"><textarea rows={5} className={inputCls + " !h-auto py-2"} value={f.admission_guidelines} onChange={on("admission_guidelines")} placeholder="Eligibility, process, documents required, important dates…" /></Field>
      </Section>

      <div className="flex justify-end gap-2 pb-4">
        <button className={btnGhost} disabled={busy} onClick={onCancel}>Cancel</button>
        <button className={btnPrimary} disabled={busy} onClick={save}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{isNew ? "Create college" : "Save changes"}
        </button>
      </div>
    </div>
  );
}
