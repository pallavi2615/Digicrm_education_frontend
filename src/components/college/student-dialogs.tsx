// Dialogs for College Student Management (/college/students).
import { useState, type ReactNode } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, Pill, Tabs, ErrorBox, Loading, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { API_URL } from "@/lib/api";
import {
  collegeStudentApi as api, forgetStudentIdentity, STUDENT_STATUSES,
  type CollegeStudent, type StudentActivity, type StudentDetail, type StudentStatus,
} from "@/lib/college-student.api";
import { collegeAdmissionApi, admissionStudents, studentLabel } from "@/lib/college-admission.api";
import { collegeLookups2, type Option } from "@/lib/college-lookups";
import type { StaffUser } from "@/lib/college.api";
import { fmtDate, label, nameOf, userName, type Names } from "@/components/college/application-utils";

const fileHref = (u: string) => (/^https?:\/\//i.test(u) ? u : `${API_URL}${u.startsWith("/") ? "" : "/"}${u}`);
const money = (n: number) => `₹${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (d?: string | null) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "");
const orNull = (v: string) => (v.trim() === "" ? null : v.trim());

const STATUS_TONE: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-600",
  inactive: "bg-slate-500/15 text-slate-600",
  graduated: "bg-blue-500/15 text-blue-600",
  alumni: "bg-violet-500/15 text-violet-600",
  transferred: "bg-amber-500/15 text-amber-600",
  dropped: "bg-red-500/15 text-red-600",
};
export const StudentStatusPill = ({ status }: { status: string }) => <Pill tone={STATUS_TONE[status] ?? STATUS_TONE.inactive}>{label(status)}</Pill>;

const Row = ({ k, children }: { k: string; children: ReactNode }) => (
  <div><p className="text-xs text-muted-foreground">{k}</p><div className="text-sm mt-0.5 break-words">{children || "—"}</div></div>
);
const TextArea = ({ v, set, rows = 3 }: { v: string; set: (s: string) => void; rows?: number }) => (
  <textarea rows={rows} className={inputCls + " !h-auto py-2"} value={v} onChange={(e) => set(e.target.value)} />
);
const footer = (busy: boolean, onClose: () => void, save: () => void, text: string) => (
  <><button className={btnGhost} disabled={busy} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{text}</button></>
);

// ───────── create a student from a confirmed admission ─────────
// POST /college/students { admission_id, roll_number?, batch_name?, section?, internal_notes? }
export function EnrollStudentModal({ collegeId, onClose, onSaved }: { collegeId: number; onClose: () => void; onSaved: (s: CollegeStudent) => void }) {
  const [pick, setPick] = useState("");
  const [search, setSearch] = useState("");
  const [f, setF] = useState({ roll_number: "", batch_name: "", section: "", internal_notes: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  // confirmed admissions that do not have a student record yet
  const res = useLoad(async () => {
    const [adm, existing] = await Promise.all([
      collegeAdmissionApi.list({ college_id: collegeId, admission_status: "confirmed", limit: 100 }),
      api.list({ college_id: collegeId, limit: 100 }),
    ]);
    const taken = new Set(existing.map((s) => s.admission_id));
    const open = adm.filter((a) => !taken.has(a.id));
    return { open, who: await admissionStudents(open.map((a) => a.college_application_id)) };
  }, { open: [] as Awaited<ReturnType<typeof collegeAdmissionApi.list>>, who: new Map() as Awaited<ReturnType<typeof admissionStudents>> }, [collegeId]);

  const text = (a: (typeof res.data.open)[number]) => {
    const s = res.data.who.get(a.college_application_id);
    return `${studentLabel(s, a.college_application_id)} · ${a.admission_number}`;
  };
  const q = search.trim().toLowerCase();
  const rows = res.data.open.filter((a) => !q || text(a).toLowerCase().includes(q));

  async function save() {
    setErr("");
    if (!pick) return setErr("Select a confirmed admission");
    setBusy(true);
    try {
      const s = await api.create({
        admission_id: Number(pick),
        ...(f.roll_number.trim() ? { roll_number: f.roll_number.trim() } : {}),
        ...(f.batch_name.trim() ? { batch_name: f.batch_name.trim() } : {}),
        ...(f.section.trim() ? { section: f.section.trim() } : {}),
        ...(f.internal_notes.trim() ? { internal_notes: f.internal_notes.trim() } : {}),
      });
      toast.success(`Student created — ${s.enrollment_number}`);
      onSaved(s);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title="Add student" width="max-w-xl" footer={footer(busy, onClose, save, "Create student")}>
      {err && <ErrorBox message={err} />}
      <Field label="Confirmed admission *">
        <div className="space-y-2">
          <input className={inputCls} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by student name or admission number…" />
          <select className={inputCls} value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">{res.loading ? "Loading…" : rows.length ? `Select an admission (${rows.length} available)` : q ? "No match" : "No confirmed admissions waiting"}</option>
            {rows.map((a) => <option key={a.id} value={a.id}>{text(a)}</option>)}
          </select>
          {res.error && <span className="block text-xs text-red-600">{res.error}</span>}
          {!res.loading && !res.error && !res.data.open.length && <span className="block text-[11px] text-muted-foreground">Only confirmed admissions become students. Confirm one in College Admissions first.</span>}
        </div>
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Roll number"><input className={inputCls} maxLength={100} value={f.roll_number} onChange={(e) => set("roll_number")(e.target.value)} /></Field>
        <Field label="Batch"><input className={inputCls} maxLength={150} value={f.batch_name} onChange={(e) => set("batch_name")(e.target.value)} placeholder="e.g. 2026–2030" /></Field>
        <Field label="Section"><input className={inputCls} maxLength={100} value={f.section} onChange={(e) => set("section")(e.target.value)} /></Field>
      </div>
      <Field label="Internal notes"><TextArea v={f.internal_notes} set={set("internal_notes")} /></Field>
      <p className="text-xs text-muted-foreground">The enrollment number is generated automatically. Program, campus and session are copied from the application.</p>
    </Modal>
  );
}

// ───────── edit basic details ─────────
// PATCH /college/students/{id} { roll_number, batch_name, section, internal_notes, portal_access_enabled }
export function EditStudentModal({ record, studentName, onClose, onSaved }: { record: CollegeStudent; studentName: string; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ roll_number: record.roll_number ?? "", batch_name: record.batch_name ?? "", section: record.section ?? "", internal_notes: record.internal_notes ?? "" });
  const [portal, setPortal] = useState(record.portal_access_enabled);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  async function save() {
    setErr(""); setBusy(true);
    try {
      await api.update(record.id, { roll_number: orNull(f.roll_number), batch_name: orNull(f.batch_name), section: orNull(f.section), internal_notes: orNull(f.internal_notes), portal_access_enabled: portal });
      toast.success("Student updated");
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={`Edit · ${studentName}`} footer={footer(busy, onClose, save, "Save changes")}>
      {err && <ErrorBox message={err} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Roll number"><input className={inputCls} maxLength={100} value={f.roll_number} onChange={(e) => set("roll_number")(e.target.value)} /></Field>
        <Field label="Batch"><input className={inputCls} maxLength={150} value={f.batch_name} onChange={(e) => set("batch_name")(e.target.value)} /></Field>
        <Field label="Section"><input className={inputCls} maxLength={100} value={f.section} onChange={(e) => set("section")(e.target.value)} /></Field>
      </div>
      <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={portal} onChange={(e) => setPortal(e.target.checked)} />Student portal access enabled</label>
      <Field label="Internal notes"><TextArea v={f.internal_notes} set={set("internal_notes")} /></Field>
    </Modal>
  );
}

// ───────── academic details ─────────
// PATCH /college/students/{id}/academics — program / session / campus must be active ones of the same college
export function AcademicsModal({ record, studentName, onClose, onSaved }: { record: CollegeStudent; studentName: string; onClose: () => void; onSaved: () => void }) {
  const opts = useLoad(async () => ({
    programs: await collegeLookups2.programs(record.college_id).catch(() => [] as Option[]),
    campuses: await collegeLookups2.campuses(record.college_id).catch(() => [] as Option[]),
    sessions: await collegeLookups2.sessions(record.college_id).catch(() => [] as Option[]),
  }), { programs: [] as Option[], campuses: [] as Option[], sessions: [] as Option[] }, [record.college_id]);
  const [f, setF] = useState({
    program_id: record.program_id ? String(record.program_id) : "", campus_id: record.campus_id ? String(record.campus_id) : "",
    academic_session_id: record.academic_session_id ? String(record.academic_session_id) : "",
    roll_number: record.roll_number ?? "", batch_name: record.batch_name ?? "", section: record.section ?? "",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const num = (v: string) => (v ? Number(v) : null);
  // an id the college no longer lists as active stays selectable so it is not silently dropped
  const withCurrent = (list: Option[], id: string) => (id && !list.some((o) => String(o.id) === id) ? [{ id: Number(id), label: `#${id} (inactive)` }, ...list] : list);
  const select = (k: "program_id" | "campus_id" | "academic_session_id", list: Option[]) => (
    <select className={inputCls} value={f[k]} onChange={(e) => set(k)(e.target.value)}>
      <option value="">{opts.loading ? "Loading…" : "— None —"}</option>
      {withCurrent(list, f[k]).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
  async function save() {
    setErr(""); setBusy(true);
    try {
      await api.updateAcademics(record.id, {
        program_id: num(f.program_id), campus_id: num(f.campus_id), academic_session_id: num(f.academic_session_id),
        roll_number: orNull(f.roll_number), batch_name: orNull(f.batch_name), section: orNull(f.section),
      });
      toast.success("Academic details updated");
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={`Academic details · ${studentName}`} width="max-w-xl" footer={footer(busy, onClose, save, "Save changes")}>
      {err && <ErrorBox message={err} />}
      {opts.error && <ErrorBox message={opts.error} />}
      <Field label="Program">{select("program_id", opts.data.programs)}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Campus">{select("campus_id", opts.data.campuses)}</Field>
        <Field label="Academic session">{select("academic_session_id", opts.data.sessions)}</Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Roll number"><input className={inputCls} maxLength={100} value={f.roll_number} onChange={(e) => set("roll_number")(e.target.value)} /></Field>
        <Field label="Batch"><input className={inputCls} maxLength={150} value={f.batch_name} onChange={(e) => set("batch_name")(e.target.value)} /></Field>
        <Field label="Section"><input className={inputCls} maxLength={100} value={f.section} onChange={(e) => set("section")(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

// ───────── status ─────────
// PATCH /college/students/{id}/status { student_status, remarks? } — any status can be set; setting the same status does nothing
export function StudentStatusModal({ record, studentName, onClose, onSaved }: { record: CollegeStudent; studentName: string; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState<StudentStatus>(record.student_status as StudentStatus);
  const [remarks, setRemarks] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const same = status === record.student_status;
  async function save() {
    setErr("");
    if (same) return setErr("Choose a different status");
    setBusy(true);
    try {
      await api.setStatus(record.id, { student_status: status, ...(remarks.trim() ? { remarks: remarks.trim() } : {}) });
      toast.success(`Status changed to ${label(status).toLowerCase()}`);
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={`Change status · ${studentName}`} footer={footer(busy, onClose, save, "Update status")}>
      {err && <ErrorBox message={err} />}
      <div className="flex items-center gap-2 text-sm"><span className="text-muted-foreground">Current status</span><StudentStatusPill status={record.student_status} /></div>
      <Field label="New status *">
        <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as StudentStatus)}>
          {STUDENT_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
      </Field>
      <Field label="Remarks"><TextArea v={remarks} set={setRemarks} /></Field>
    </Modal>
  );
}

// ───────── detail ─────────
type Tab = "overview" | "academics" | "documents" | "payments" | "history";

export function StudentDetailModal({ record, names, users, onClose, onEdit, onAcademics, onStatus }: {
  record: CollegeStudent; names: Names; users: StaffUser[]; onClose: () => void; onEdit: () => void; onAcademics: () => void; onStatus: () => void;
}) {
  const [tab, setTab] = useState<Tab>("overview");
  const d = useLoad(() => api.detail(record.id), null as StudentDetail | null, [record.id, record.updated_at]);
  const h = useLoad(() => (tab === "history" ? api.history(record.id) : Promise.resolve([] as StudentActivity[])), [] as StudentActivity[], [tab, record.id, record.updated_at]);
  const p = d.data?.profile, a = d.data?.academics;
  const title = p?.name || record.enrollment_number;

  /** history values that are ids → readable names */
  const readable = (action: string, v?: string | null) => {
    if (!v) return "—";
    const id = Number(v);
    if (action.includes("program_id")) return nameOf(names.programs, id);
    if (action.includes("campus_id")) return nameOf(names.campuses, id);
    if (action.includes("session_id")) return nameOf(names.sessions, id);
    if (action.includes("portal_access")) return v === "True" ? "Enabled" : "Disabled";
    if (action === "student_status_changed") return label(v);
    return v;
  };

  return (
    <Modal open onClose={onClose} title={title} width="max-w-3xl"
      footer={<><button className={btnGhost} onClick={onClose}>Close</button><button className={btnGhost} onClick={onEdit}>Edit</button><button className={btnGhost} onClick={onAcademics}>Academics</button><button className={btnPrimary} onClick={onStatus}>Change status</button></>}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StudentStatusPill status={record.student_status} />
        <span className="font-medium">{record.enrollment_number}</span>
        <span className="text-muted-foreground">{record.portal_access_enabled ? "Portal access on" : "Portal access off"}</span>
      </div>
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { key: "overview", label: "Overview" }, { key: "academics", label: "Academics" },
        { key: "documents", label: `Documents${d.data ? ` (${d.data.documents.length})` : ""}` },
        { key: "payments", label: `Payments${d.data ? ` (${d.data.payments.length})` : ""}` }, { key: "history", label: "History" },
      ]} />

      {tab !== "history" && (d.loading && !d.data ? <Loading /> : d.error ? <ErrorBox message={d.error} /> : !d.data ? null : (
        <>
          {tab === "overview" && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Row k="Name">{p?.name}</Row><Row k="Email">{p?.email}</Row><Row k="Phone">{p?.phone}</Row>
                <Row k="Student number">{p?.student_number}</Row><Row k="Date of birth">{day(p?.date_of_birth)}</Row><Row k="Gender">{label(p?.gender)}</Row>
                <Row k="Nationality">{p?.nationality}</Row>
                <Row k="Address">{[p?.address, p?.city, p?.state, p?.country, p?.postal_code].filter(Boolean).join(", ")}</Row>
                <Row k="Application">{d.data.application.application_number}{d.data.application.status ? <span className="block text-xs text-muted-foreground">{label(d.data.application.status)}</span> : null}</Row>
              </div>
              <p className="text-sm font-semibold">Guardian &amp; emergency contact</p>
              <div className="grid gap-4 sm:grid-cols-3">
                <Row k="Guardian">{p?.guardian_name}{p?.guardian_relationship ? <span className="block text-xs text-muted-foreground">{p.guardian_relationship}</span> : null}</Row>
                <Row k="Guardian phone">{p?.guardian_phone}</Row><Row k="Guardian email">{p?.guardian_email}</Row>
                <Row k="Emergency contact">{p?.emergency_contact_name}</Row><Row k="Emergency phone">{p?.emergency_contact_phone}</Row>
              </div>
              {d.data.internal_notes && <Row k="Internal notes"><span className="whitespace-pre-wrap">{d.data.internal_notes}</span></Row>}
            </div>
          )}

          {tab === "academics" && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Row k="Program">{nameOf(names.programs, record.program_id)}</Row>
                <Row k="Campus">{nameOf(names.campuses, record.campus_id)}</Row>
                <Row k="Academic session">{nameOf(names.sessions, record.academic_session_id)}</Row>
                <Row k="Roll number">{record.roll_number}</Row><Row k="Batch">{record.batch_name}</Row><Row k="Section">{record.section}</Row>
              </div>
              <p className="text-sm font-semibold">Previous education</p>
              <div className="grid gap-4 sm:grid-cols-3">
                <Row k="Last qualification">{a?.last_qualification}</Row><Row k="Previous institution">{a?.previous_institution}</Row>
                <Row k="Passing year">{a?.passing_year != null ? String(a.passing_year) : ""}</Row>
                <Row k="Percentage">{a?.percentage != null ? String(a.percentage) : ""}</Row><Row k="Interested course">{a?.interested_course}</Row>
              </div>
              {a?.academic_info && Object.keys(a.academic_info).length > 0 && (
                <div className="grid gap-4 sm:grid-cols-3">
                  {Object.entries(a.academic_info).map(([k, v]) => <Row key={k} k={label(k)}>{typeof v === "object" ? JSON.stringify(v) : String(v ?? "")}</Row>)}
                </div>
              )}
            </div>
          )}

          {tab === "documents" && (!d.data.documents.length ? <p className="text-sm text-muted-foreground">No documents.</p> : (
            <ul className="divide-y rounded-xl border">
              {d.data.documents.map((x) => (
                <li key={x.id} className="p-3 flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium flex flex-wrap items-center gap-2">{x.document_type}<Pill tone={x.status === "approved" ? "bg-emerald-500/15 text-emerald-600" : x.status === "pending" ? "bg-amber-500/15 text-amber-600" : "bg-red-500/15 text-red-600"}>{label(x.status)}</Pill></p>
                    {x.remarks && <p className="text-xs text-muted-foreground mt-0.5">{x.remarks}</p>}
                  </div>
                  <a href={fileHref(x.document_url)} target="_blank" rel="noreferrer" title="Open file" className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-muted"><ExternalLink className="h-4 w-4" /></a>
                </li>
              ))}
            </ul>
          ))}

          {tab === "payments" && (!d.data.payments.length ? <p className="text-sm text-muted-foreground">No fee payments yet.</p> : (
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-xs text-muted-foreground"><tr>{["Receipt", "Paid on", "Mode", "Reference", "Amount"].map((x) => <th key={x} className="text-left font-medium px-3 py-2">{x}</th>)}</tr></thead>
                <tbody className="divide-y">
                  {d.data.payments.map((x) => (
                    <tr key={x.id}><td className="px-3 py-2">{x.receipt_number || `#${x.id}`}</td><td className="px-3 py-2">{day(x.paid_on) || "—"}</td><td className="px-3 py-2">{label(x.mode)}</td><td className="px-3 py-2">{x.reference || "—"}</td><td className="px-3 py-2 font-medium">{money(x.amount)}</td></tr>
                  ))}
                </tbody>
                <tfoot className="border-t bg-muted/30"><tr><td className="px-3 py-2 font-semibold" colSpan={4}>Total paid</td><td className="px-3 py-2 font-semibold">{money(d.data.payments.reduce((t, x) => t + Number(x.amount), 0))}</td></tr></tfoot>
              </table>
            </div>
          ))}
        </>
      ))}

      {tab === "history" && (h.loading && !h.data.length ? <Loading /> : h.error ? <ErrorBox message={h.error} /> : !h.data.length ? <p className="text-sm text-muted-foreground">No activity yet.</p> : (
        <ol className="space-y-3 border-l pl-4">
          {h.data.map((x) => (
            <li key={x.id} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
              <p className="text-sm font-medium">{label(x.action.replace(/^academic_/, "").replace(/_id_updated$/, "_updated"))}
                {(x.old_value || x.new_value) && x.action !== "student_created" && <span className="font-normal text-muted-foreground"> · {readable(x.action, x.old_value)} → {readable(x.action, x.new_value)}</span>}
              </p>
              {x.action === "student_created" && x.new_value && <p className="text-sm text-muted-foreground">{x.new_value}</p>}
              {x.remarks && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{x.remarks}</p>}
              <p className="text-xs text-muted-foreground">{fmtDate(x.created_at)}{x.performed_by ? ` · ${userName(users, x.performed_by)}` : ""}</p>
            </li>
          ))}
        </ol>
      ))}
    </Modal>
  );
}

export { forgetStudentIdentity };
