// Program create / edit dialog.  POST /college/programs  ·  PUT /college/programs/{id}
import { useState } from "react";
import { Loader2, Plus, Save, X } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, ErrorBox, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import {
  programApi, PROGRAM_TYPES, DURATION_UNITS, STUDY_MODES,
  type Campus, type College, type DurationUnit, type JsonMap, type Program, type ProgramCreate, type ProgramType, type StudyMode,
} from "@/lib/college.api";

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED"];

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const text = (v: string) => v.trim();
const csv = (v: unknown) => (Array.isArray(v) ? v.map(String).join(", ") : "");
const fromCsv = (v: string) => v.split(",").map((x) => x.trim()).filter(Boolean);
/** One item per line. Non-string items (objects) are kept as JSON on their own line. */
const toLines = (v: unknown) => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join("\n") : "");
const fromLines = (v: string): unknown[] =>
  v.split("\n").map((x) => x.trim()).filter(Boolean).map((x) => {
    if (x.startsWith("{") || x.startsWith("[")) { try { return JSON.parse(x); } catch { /* keep as text */ } }
    return x;
  });
const strLines = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);

type Row = { k: string; v: string };
const toRows = (o: unknown): Row[] =>
  o && typeof o === "object" && !Array.isArray(o) ? Object.entries(o as JsonMap).map(([k, v]) => ({ k, v: typeof v === "object" ? JSON.stringify(v) : String(v ?? "") })) : [];
const fromRows = (rows: Row[]): JsonMap => {
  const out: JsonMap = {};
  for (const r of rows) {
    const k = r.k.trim(); if (!k) continue;
    const v = r.v.trim();
    if (v !== "" && !Number.isNaN(Number(v))) out[k] = Number(v);
    else if (v.startsWith("{") || v.startsWith("[")) { try { out[k] = JSON.parse(v); } catch { out[k] = v; } }
    else out[k] = v;
  }
  return out;
};

type State = {
  college_id: string; campus_id: string;
  program_name: string; program_code: string; program_type: ProgramType; category: string; specialization: string; description: string;
  duration_value: string; duration_unit: DurationUnit; study_mode: StudyMode;
  eligibility_criteria: string; minimum_percentage: string; entrance_exam_required: boolean; entrance_exams: string;
  total_fee: string; currency: string; fee_rows: Row[];
  required_documents: string; scholarship_details: string;
  syllabus: string; learning_outcomes: string;
  is_active: boolean; is_published: boolean; application_visible: boolean;
};

function toState(p: Program | null, collegeId: string): State {
  return {
    college_id: p ? String(p.college_id) : collegeId, campus_id: str(p?.campus_id),
    program_name: str(p?.program_name), program_code: str(p?.program_code), program_type: (p?.program_type ?? "UG") as ProgramType,
    category: str(p?.category), specialization: csv(p?.specialization), description: str(p?.description),
    duration_value: p ? str(p.duration_value) : "4", duration_unit: (p?.duration_unit ?? "years") as DurationUnit, study_mode: (p?.study_mode ?? "Offline") as StudyMode,
    eligibility_criteria: str(p?.eligibility_criteria), minimum_percentage: str(p?.minimum_percentage),
    entrance_exam_required: Boolean(p?.entrance_exam_required), entrance_exams: csv(p?.entrance_exams),
    total_fee: p ? str(p.total_fee) : "0", currency: p?.currency || "INR", fee_rows: toRows(p?.fee_structure),
    required_documents: toLines(p?.required_documents), scholarship_details: toLines(p?.scholarship_details),
    syllabus: str(p?.syllabus), learning_outcomes: toLines(p?.learning_outcomes),
    is_active: p?.is_active ?? true, is_published: p?.is_published ?? false, application_visible: p?.application_visible ?? true,
  };
}

export function ProgramFormModal({ program, colleges, campuses, defaultCollegeId, onCollegeChange, onSaved, onClose }: {
  program: Program | null;               // null = create
  colleges: College[];                   // create only: college dropdown
  campuses: Campus[];                    // campuses of the selected college
  defaultCollegeId?: string;
  onCollegeChange?: (collegeId: string) => void; // lets the page reload campuses when the college changes
  onSaved: (p: Program) => void;
  onClose: () => void;
}) {
  const isNew = !program;
  const [f, setF] = useState<State>(() => toState(program, defaultCollegeId ?? ""));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof State>(k: K, v: State[K]) => setF((p) => ({ ...p, [k]: v }));
  const on = (k: keyof State) => (e: React.ChangeEvent<any>) => set(k, e.target.value as never);

  function validate(): string {
    if (isNew && !f.college_id) return "Select a college";
    if (text(f.program_name).length < 2) return "Program name must be at least 2 characters";
    if (!(Number(f.duration_value) >= 1) || !Number.isInteger(Number(f.duration_value))) return "Duration must be a whole number of 1 or more";
    if (f.minimum_percentage.trim() && (Number.isNaN(Number(f.minimum_percentage)) || Number(f.minimum_percentage) < 0 || Number(f.minimum_percentage) > 100)) return "Minimum percentage must be between 0 and 100";
    if (Number.isNaN(Number(f.total_fee)) || Number(f.total_fee) < 0 || f.total_fee.trim() === "") return "Total fee must be 0 or more";
    return "";
  }

  async function save() {
    const problem = validate();
    setErr(problem);
    if (problem) return;
    setBusy(true);
    try {
      const body = {
        campus_id: f.campus_id ? Number(f.campus_id) : null,
        program_name: text(f.program_name),
        program_code: text(f.program_code) || null,
        program_type: f.program_type,
        category: text(f.category) || null,
        specialization: fromCsv(f.specialization),
        description: text(f.description) || null,
        duration_value: Number(f.duration_value),
        duration_unit: f.duration_unit,
        study_mode: f.study_mode,
        eligibility_criteria: text(f.eligibility_criteria) || null,
        minimum_percentage: f.minimum_percentage.trim() ? Number(f.minimum_percentage) : null,
        entrance_exam_required: f.entrance_exam_required,
        entrance_exams: f.entrance_exam_required ? fromCsv(f.entrance_exams) : [],
        total_fee: Number(f.total_fee),
        currency: text(f.currency) || "INR",
        fee_structure: fromRows(f.fee_rows),
        required_documents: fromLines(f.required_documents),
        scholarship_details: fromLines(f.scholarship_details),
        syllabus: text(f.syllabus) || null,
        learning_outcomes: strLines(f.learning_outcomes),
        application_visible: f.application_visible,
      };
      // Active / published on an existing program go through the dedicated PATCH endpoints (list page).
      const saved = isNew
        ? await programApi.create({ ...body, college_id: Number(f.college_id), is_active: f.is_active, is_published: f.is_published } as ProgramCreate)
        : await programApi.update(program!.id, body as any);
      toast.success(isNew ? "Program created" : "Program updated");
      onSaved(saved);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  const sec = "sm:col-span-2 border-t pt-4 -mb-1 text-sm font-semibold";
  return (
    <Modal open onClose={onClose} width="max-w-3xl" title={isNew ? "Add program" : `Edit program — ${program!.program_name}`}
      footer={<>
        <button className={btnGhost} disabled={busy} onClick={onClose}>Cancel</button>
        <button className={btnPrimary} disabled={busy} onClick={save}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{isNew ? "Create program" : "Save changes"}
        </button>
      </>}>
      {err && <ErrorBox message={err} />}
      <div className="grid gap-4 sm:grid-cols-2">
        {isNew && (
          <Field label="College *">
            <select className={inputCls} value={f.college_id} onChange={(e) => { set("college_id", e.target.value); set("campus_id", ""); onCollegeChange?.(e.target.value); }}>
              <option value="">Select a college</option>
              {colleges.map((c) => <option key={c.id} value={c.id}>{c.institution_name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Campus (optional)" className={isNew ? "" : "sm:col-span-2"}>
          <select className={inputCls} value={f.campus_id} onChange={on("campus_id")}>
            <option value="">All campuses / not specific</option>
            {campuses.filter((c) => c.is_active || String(c.id) === f.campus_id).map((c) => <option key={c.id} value={c.id}>{c.campus_name}</option>)}
          </select>
        </Field>

        <Field label="Program name *" className="sm:col-span-2"><input className={inputCls} value={f.program_name} onChange={on("program_name")} placeholder="e.g. B.Tech Computer Science" /></Field>
        <Field label="Program code"><input className={inputCls} maxLength={100} value={f.program_code} onChange={on("program_code")} placeholder="Unique within the college" /></Field>
        <Field label="Program type">
          <select className={inputCls} value={f.program_type} onChange={on("program_type")}>{PROGRAM_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        </Field>
        <Field label="Category"><input className={inputCls} maxLength={100} value={f.category} onChange={on("category")} placeholder="Engineering, Management…" /></Field>
        <Field label="Specialization (comma separated)"><input className={inputCls} value={f.specialization} onChange={on("specialization")} placeholder="AI, Data Science, Cyber Security" /></Field>
        <Field label="Description" className="sm:col-span-2"><textarea rows={3} className={inputCls + " !h-auto py-2"} value={f.description} onChange={on("description")} /></Field>

        <p className={sec}>Duration & mode</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Duration *"><input type="number" min={1} step={1} className={inputCls} value={f.duration_value} onChange={on("duration_value")} /></Field>
          <Field label="Unit"><select className={inputCls} value={f.duration_unit} onChange={on("duration_unit")}>{DURATION_UNITS.map((u) => <option key={u}>{u}</option>)}</select></Field>
        </div>
        <Field label="Study mode"><select className={inputCls} value={f.study_mode} onChange={on("study_mode")}>{STUDY_MODES.map((m) => <option key={m}>{m}</option>)}</select></Field>

        <p className={sec}>Eligibility</p>
        <Field label="Minimum percentage (%)"><input type="number" min={0} max={100} step="0.01" className={inputCls} value={f.minimum_percentage} onChange={on("minimum_percentage")} /></Field>
        <label className="flex items-center gap-2 text-sm self-end h-9">
          <input type="checkbox" className="h-4 w-4" checked={f.entrance_exam_required} onChange={(e) => set("entrance_exam_required", e.target.checked)} />
          Entrance exam required
        </label>
        {f.entrance_exam_required && (
          <Field label="Entrance exams (comma separated)" className="sm:col-span-2"><input className={inputCls} value={f.entrance_exams} onChange={on("entrance_exams")} placeholder="JEE Main, CUET" /></Field>
        )}
        <Field label="Eligibility criteria" className="sm:col-span-2"><textarea rows={2} className={inputCls + " !h-auto py-2"} value={f.eligibility_criteria} onChange={on("eligibility_criteria")} /></Field>

        <p className={sec}>Fees</p>
        <Field label="Total fee *"><input type="number" min={0} step="0.01" className={inputCls} value={f.total_fee} onChange={on("total_fee")} /></Field>
        <Field label="Currency">
          <input className={inputCls} list="program-currencies" maxLength={10} value={f.currency} onChange={on("currency")} />
          <datalist id="program-currencies">{CURRENCIES.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <div className="sm:col-span-2 space-y-2">
          <p className="text-xs text-muted-foreground">Fee structure (breakup, optional) — e.g. Tuition 80000, Exam fee 5000</p>
          {f.fee_rows.map((r, i) => (
            <div key={i} className="flex gap-2">
              <input className={inputCls} placeholder="Label" value={r.k} onChange={(e) => set("fee_rows", f.fee_rows.map((x, j) => (j === i ? { ...x, k: e.target.value } : x)))} />
              <input className={inputCls} placeholder="Amount" value={r.v} onChange={(e) => set("fee_rows", f.fee_rows.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)))} />
              <button type="button" className={btnGhost + " !px-2"} aria-label="Remove row" onClick={() => set("fee_rows", f.fee_rows.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
            </div>
          ))}
          <button type="button" className={btnGhost} onClick={() => set("fee_rows", [...f.fee_rows, { k: "", v: "" }])}><Plus className="h-4 w-4" />Add fee item</button>
        </div>

        <p className={sec}>Documents, scholarships & academics</p>
        <Field label="Required documents (one per line)"><textarea rows={4} className={inputCls + " !h-auto py-2"} value={f.required_documents} onChange={on("required_documents")} placeholder={"10th marksheet\n12th marksheet\nID proof"} /></Field>
        <Field label="Scholarships (one per line)"><textarea rows={4} className={inputCls + " !h-auto py-2"} value={f.scholarship_details} onChange={on("scholarship_details")} placeholder={"Merit scholarship – 50% for 90%+"} /></Field>
        <Field label="Learning outcomes (one per line)" className="sm:col-span-2"><textarea rows={3} className={inputCls + " !h-auto py-2"} value={f.learning_outcomes} onChange={on("learning_outcomes")} /></Field>
        <Field label="Syllabus" className="sm:col-span-2"><textarea rows={4} className={inputCls + " !h-auto py-2"} value={f.syllabus} onChange={on("syllabus")} /></Field>

        <p className={sec}>Visibility</p>
        <div className="sm:col-span-2 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={f.application_visible} onChange={(e) => set("application_visible", e.target.checked)} />Visible in applications</label>
          {isNew && <>
            <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={f.is_active} onChange={(e) => { set("is_active", e.target.checked); if (!e.target.checked) set("is_published", false); }} />Active</label>
            <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={f.is_published} disabled={!f.is_active} onChange={(e) => set("is_published", e.target.checked)} />Published</label>
          </>}
          {!isNew && <span className="text-xs text-muted-foreground">Activate / publish from the programs list.</span>}
        </div>
      </div>
    </Modal>
  );
}
