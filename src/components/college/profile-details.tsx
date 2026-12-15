// Read-only view of every college field (CollegeOut).
import { type ReactNode } from "react";
import { Building2, Mail, Phone, Globe, MapPin, FileText, ExternalLink } from "lucide-react";
import { Card } from "@/components/fintech/ui";
import type { College, JsonMap } from "@/lib/college.api";

const isBlank = (v: unknown) => v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length);
const humanize = (k: string) => k.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
const obj = (v: unknown): JsonMap => (v && typeof v === "object" && !Array.isArray(v) ? (v as JsonMap) : {});
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
const money = (v: unknown) => (isBlank(v) || Number.isNaN(Number(v)) ? String(v ?? "—") : `₹${Number(v).toLocaleString("en-IN")}`);
const lpa = (v: unknown) => (isBlank(v) ? "—" : `${v} LPA`);

function Section({ title, children, cols = 2 }: { title: string; children: ReactNode; cols?: 1 | 2 }) {
  return (
    <Card>
      <div className="px-5 py-3.5 border-b"><h3 className="font-semibold text-sm">{title}</h3></div>
      <div className={"p-5 grid gap-x-6 gap-y-4 " + (cols === 2 ? "sm:grid-cols-2" : "")}>{children}</div>
    </Card>
  );
}

function Item({ label, children, wide }: { label: string; children?: ReactNode; wide?: boolean }) {
  const empty = children === null || children === undefined || children === "" || children === false;
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="text-sm mt-0.5 break-words whitespace-pre-wrap">{empty ? <span className="text-muted-foreground">—</span> : children}</div>
    </div>
  );
}

const Chips = ({ items }: { items: string[] }) =>
  items.length ? (
    <div className="flex flex-wrap gap-1.5">
      {items.map((t) => <span key={t} className="rounded-full bg-primary/10 text-primary text-xs font-medium px-2.5 py-0.5">{t}</span>)}
    </div>
  ) : null;

const ext = (href: string, text = href) => (
  <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">{text}<ExternalLink className="h-3 w-3" /></a>
);

/** Any key the backend holds that we do not have a label for is still shown. */
function extras(data: JsonMap, known: string[]) {
  return Object.entries(data)
    .filter(([k, v]) => !known.includes(k) && !isBlank(v))
    .map(([k, v]) => (
      <Item key={k} label={humanize(k)}>
        {Array.isArray(v) ? <Chips items={v.map(String)} /> : typeof v === "object" ? JSON.stringify(v) : String(v)}
      </Item>
    ));
}

const HOSTEL_KNOWN = ["available", "boys_capacity", "girls_capacity", "annual_fee", "notes"];
const PLACE_KNOWN = ["placement_percentage", "highest_package", "average_package", "top_recruiters", "notes"];

export function CollegeDetails({ college: c }: { college: College }) {
  const h = obj(c.hostel_details), p = obj(c.placement_details);
  const place = [c.address, c.city, c.state, c.country, c.postal_code].filter(Boolean);
  return (
    <div className="space-y-5">
      {/* Banner */}
      <Card>
        <div className="relative h-36 sm:h-44 rounded-t-xl overflow-hidden bg-gradient-to-r from-primary/15 to-primary/5">
          {c.cover_image_url && <img src={c.cover_image_url} alt="" className="h-full w-full object-cover" onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = "none")} />}
        </div>
        <div className="px-5 pb-5 -mt-10 flex items-end gap-4">
          <div className="h-20 w-20 rounded-xl border-4 border-card bg-muted flex items-center justify-center overflow-hidden shrink-0">
            {c.logo_url
              ? <img src={c.logo_url} alt="Logo" className="h-full w-full object-contain bg-white" onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = "none")} />
              : <Building2 className="h-8 w-8 text-muted-foreground" />}
          </div>
          <div className="pb-1 min-w-0">
            <h3 className="text-lg font-semibold truncate">{c.institution_name}</h3>
            {c.college_code && <p className="text-sm text-muted-foreground">Code: {c.college_code}</p>}
          </div>
        </div>
      </Card>

      <Section title="Basic details">
        <Item label="Institution name">{c.institution_name}</Item>
        <Item label="College code">{c.college_code}</Item>
        <Item label="College ID">{c.id}</Item>
        <Item label="Tenant ID">{c.tenant_id}</Item>
        <Item label="Publication status">{c.publication_status ? c.publication_status[0].toUpperCase() + c.publication_status.slice(1) : null}</Item>
        <Item label="Active">{c.is_active ? "Yes" : "No"}</Item>
        <Item label="Description" wide>{c.description}</Item>
      </Section>

      <Section title="Branding & documents">
        <Item label="Logo URL">{c.logo_url && ext(c.logo_url)}</Item>
        <Item label="Cover image URL">{c.cover_image_url && ext(c.cover_image_url)}</Item>
        <Item label="Brochure" wide>{c.brochure_url && <span className="inline-flex items-center gap-1.5"><FileText className="h-4 w-4 text-muted-foreground" />{ext(c.brochure_url, "Open brochure")}</span>}</Item>
      </Section>

      <Section title="Contact">
        <Item label="Contact person">{c.contact_person}</Item>
        <Item label="Email">{c.email && <a className="inline-flex items-center gap-1 text-primary hover:underline" href={`mailto:${c.email}`}><Mail className="h-3.5 w-3.5" />{c.email}</a>}</Item>
        <Item label="Phone">{c.phone && <a className="inline-flex items-center gap-1 text-primary hover:underline" href={`tel:${c.phone}`}><Phone className="h-3.5 w-3.5" />{c.phone}</a>}</Item>
        <Item label="Alternate phone">{c.alternate_phone && <a className="inline-flex items-center gap-1 text-primary hover:underline" href={`tel:${c.alternate_phone}`}><Phone className="h-3.5 w-3.5" />{c.alternate_phone}</a>}</Item>
        <Item label="Website" wide>{c.website && <span className="inline-flex items-center gap-1"><Globe className="h-3.5 w-3.5 text-muted-foreground" />{ext(c.website)}</span>}</Item>
      </Section>

      <Section title="Address">
        <Item label="Address" wide>{c.address && <span className="inline-flex gap-1.5"><MapPin className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />{c.address}</span>}</Item>
        <Item label="City">{c.city}</Item>
        <Item label="State">{c.state}</Item>
        <Item label="Country">{c.country}</Item>
        <Item label="Postal code">{c.postal_code}</Item>
        {place.length === 0 && null}
      </Section>

      <Section title="Affiliation & accreditation">
        <Item label="Affiliation"><Chips items={arr(c.affiliation)} /></Item>
        <Item label="Accreditation"><Chips items={arr(c.accreditation)} /></Item>
        <Item label="Approvals"><Chips items={arr(c.approvals)} /></Item>
        <Item label="Recognition"><Chips items={arr(c.recognition)} /></Item>
      </Section>

      <Section title="Facilities" cols={1}>
        <Item label="Campus facilities"><Chips items={arr(c.facilities)} /></Item>
      </Section>

      <Section title="Hostel details">
        <Item label="Hostel available">{isBlank(h.available) ? null : h.available ? "Yes" : "No"}</Item>
        <Item label="Annual hostel fee">{isBlank(h.annual_fee) ? null : money(h.annual_fee)}</Item>
        <Item label="Boys capacity">{isBlank(h.boys_capacity) ? null : String(h.boys_capacity)}</Item>
        <Item label="Girls capacity">{isBlank(h.girls_capacity) ? null : String(h.girls_capacity)}</Item>
        <Item label="Notes" wide>{isBlank(h.notes) ? null : String(h.notes)}</Item>
        {extras(h, HOSTEL_KNOWN)}
      </Section>

      <Section title="Placement details">
        <Item label="Placement">{isBlank(p.placement_percentage) ? null : `${p.placement_percentage}%`}</Item>
        <Item label="Highest package">{isBlank(p.highest_package) ? null : lpa(p.highest_package)}</Item>
        <Item label="Average package">{isBlank(p.average_package) ? null : lpa(p.average_package)}</Item>
        <Item label="Top recruiters" wide><Chips items={arr(p.top_recruiters)} /></Item>
        <Item label="Notes" wide>{isBlank(p.notes) ? null : String(p.notes)}</Item>
        {extras(p, PLACE_KNOWN)}
      </Section>

      <Section title="Admission" cols={1}>
        <Item label="Admission guidelines">{c.admission_guidelines}</Item>
      </Section>
    </div>
  );
}
