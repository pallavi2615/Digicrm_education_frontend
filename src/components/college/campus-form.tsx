// Campus create / edit dialog.  POST /college/campuses  ·  PUT /college/campuses/{id}
import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, ErrorBox, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import {
  campusApi,
  type College, type Campus, type CampusCreate, type JsonMap,
} from "@/lib/college.api";

const CAMPUS_TYPES = ["Main", "Branch", "Satellite", "City", "Off-campus"];

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const obj = (v: unknown): JsonMap => (v && typeof v === "object" && !Array.isArray(v) ? (v as JsonMap) : {});
const text = (v: string) => v.trim();
const num = (v: string) => (v.trim() === "" ? undefined : Number(v));

/** Keep unknown keys already stored by the backend; drop keys the user cleared. */
function mergeJson(base: JsonMap, patch: Record<string, unknown>): JsonMap {
  const out: JsonMap = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined || v === "") delete out[k]; else out[k] = v;
  }
  return out;
}

type State = {
  college_id: string;
  campus_name: string; campus_code: string; campus_type: string; description: string;
  email: string; phone: string; contact_person: string;
  address: string; city: string; state: string; country: string; postal_code: string;
  facilities: string;                       // comma separated
  area: string; buildings: string; classrooms: string; labs: string; library_seats: string; notes: string;
};

function toState(c: Campus | null, collegeId: string): State {
  const i = obj(c?.infrastructure_details);
  return {
    college_id: c ? String(c.college_id) : collegeId,
    campus_name: str(c?.campus_name), campus_code: str(c?.campus_code), campus_type: str(c?.campus_type), description: str(c?.description),
    email: str(c?.email), phone: str(c?.phone), contact_person: str(c?.contact_person),
    address: str(c?.address), city: str(c?.city), state: str(c?.state), country: str(c?.country) || (c ? "" : "India"), postal_code: str(c?.postal_code),
    facilities: Array.isArray(c?.facilities) ? c!.facilities!.map(String).join(", ") : "",
    area: str(i.total_area_acres), buildings: str(i.buildings), classrooms: str(i.classrooms), labs: str(i.labs), library_seats: str(i.library_seats), notes: str(i.notes),
  };
}

export function CampusFormModal({ campus, colleges, defaultCollegeId, onSaved, onClose }: {
  campus: Campus | null;                 // null = create
  colleges: College[];                   // options for the college dropdown (create only)
  defaultCollegeId?: string;
  onSaved: (c: Campus) => void;
  onClose: () => void;
}) {
  const isNew = !campus;
  const [f, setF] = useState<State>(() => toState(campus, defaultCollegeId ?? ""));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const on = (k: keyof State) => (e: React.ChangeEvent<any>) => setF((p) => ({ ...p, [k]: e.target.value }));

  function validate(): string {
    if (isNew && !f.college_id) return "Select a college";
    if (text(f.campus_name).length < 2) return "Campus name must be at least 2 characters";
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) return "Email looks invalid";
    for (const [label, v] of [["Area", f.area], ["Buildings", f.buildings], ["Classrooms", f.classrooms], ["Labs", f.labs], ["Library seats", f.library_seats]] as const) {
      if (v.trim() && Number.isNaN(Number(v))) return `${label} must be a number`;
    }
    return "";
  }

  async function save() {
    const problem = validate();
    setErr(problem);
    if (problem) return;
    setBusy(true);
    try {
      const body = {
        campus_name: text(f.campus_name),
        campus_code: text(f.campus_code) || null,
        campus_type: text(f.campus_type) || null,
        description: text(f.description) || null,
        email: text(f.email) || null,
        phone: text(f.phone) || null,
        contact_person: text(f.contact_person) || null,
        address: text(f.address) || null,
        city: text(f.city) || null,
        state: text(f.state) || null,
        country: text(f.country) || null,
        postal_code: text(f.postal_code) || null,
        facilities: f.facilities.split(",").map((x) => x.trim()).filter(Boolean),
        infrastructure_details: mergeJson(obj(campus?.infrastructure_details), {
          total_area_acres: num(f.area), buildings: num(f.buildings), classrooms: num(f.classrooms),
          labs: num(f.labs), library_seats: num(f.library_seats), notes: text(f.notes),
        }),
      };
      const saved = isNew
        ? await campusApi.create({ ...body, college_id: Number(f.college_id) } as CampusCreate)
        : await campusApi.update(campus!.id, body);
      toast.success(isNew ? "Campus created" : "Campus updated");
      onSaved(saved);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} width="max-w-2xl" title={isNew ? "Add campus" : `Edit campus — ${campus!.campus_name}`}
      footer={<>
        <button className={btnGhost} disabled={busy} onClick={onClose}>Cancel</button>
        <button className={btnPrimary} disabled={busy} onClick={save}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{isNew ? "Create campus" : "Save changes"}
        </button>
      </>}>
      {err && <ErrorBox message={err} />}
      <div className="grid gap-4 sm:grid-cols-2">
        {isNew && (
          <Field label="College *" className="sm:col-span-2">
            <select className={inputCls} value={f.college_id} onChange={on("college_id")}>
              <option value="">Select a college</option>
              {colleges.map((c) => <option key={c.id} value={c.id}>{c.institution_name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Campus name *" className="sm:col-span-2"><input className={inputCls} value={f.campus_name} onChange={on("campus_name")} placeholder="e.g. North Campus" /></Field>
        <Field label="Campus code"><input className={inputCls} maxLength={100} value={f.campus_code} onChange={on("campus_code")} /></Field>
        <Field label="Campus type">
          <input className={inputCls} list="campus-types" maxLength={50} value={f.campus_type} onChange={on("campus_type")} placeholder="Select or type" />
          <datalist id="campus-types">{CAMPUS_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
        </Field>
        <Field label="Description" className="sm:col-span-2"><textarea rows={3} className={inputCls + " !h-auto py-2"} value={f.description} onChange={on("description")} /></Field>

        <Field label="Contact person"><input className={inputCls} value={f.contact_person} onChange={on("contact_person")} /></Field>
        <Field label="Email"><input type="email" className={inputCls} value={f.email} onChange={on("email")} /></Field>
        <Field label="Phone"><input className={inputCls} inputMode="tel" maxLength={30} value={f.phone} onChange={on("phone")} /></Field>
        <div className="hidden sm:block" />

        <Field label="Address" className="sm:col-span-2"><textarea rows={2} className={inputCls + " !h-auto py-2"} value={f.address} onChange={on("address")} /></Field>
        <Field label="City"><input className={inputCls} value={f.city} onChange={on("city")} /></Field>
        <Field label="State"><input className={inputCls} value={f.state} onChange={on("state")} /></Field>
        <Field label="Country"><input className={inputCls} value={f.country} onChange={on("country")} /></Field>
        <Field label="Postal code"><input className={inputCls} maxLength={20} value={f.postal_code} onChange={on("postal_code")} /></Field>

        <Field label="Facilities (comma separated)" className="sm:col-span-2"><input className={inputCls} value={f.facilities} onChange={on("facilities")} placeholder="Library, Hostel, Sports Complex" /></Field>

        <Field label="Total area (acres)"><input type="number" min={0} step="0.1" className={inputCls} value={f.area} onChange={on("area")} /></Field>
        <Field label="Buildings"><input type="number" min={0} className={inputCls} value={f.buildings} onChange={on("buildings")} /></Field>
        <Field label="Classrooms"><input type="number" min={0} className={inputCls} value={f.classrooms} onChange={on("classrooms")} /></Field>
        <Field label="Labs"><input type="number" min={0} className={inputCls} value={f.labs} onChange={on("labs")} /></Field>
        <Field label="Library seats"><input type="number" min={0} className={inputCls} value={f.library_seats} onChange={on("library_seats")} /></Field>
        <div className="hidden sm:block" />
        <Field label="Infrastructure notes" className="sm:col-span-2"><textarea rows={2} className={inputCls + " !h-auto py-2"} value={f.notes} onChange={on("notes")} /></Field>
      </div>
    </Modal>
  );
}
