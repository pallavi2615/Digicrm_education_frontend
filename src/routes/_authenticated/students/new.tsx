// Add Student — POST /students (StudentCreateSchema). Email is REQUIRED by the backend; the response contains a
// one-time temporary_password for the student's login, which is shown in a dialog after saving.
import { useMemo, useState } from "react";
import { defineRoute, useNavigate } from "@/lib/router-compat";
import { Loader2, Save, UserPlus, Info, Copy } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Card, Field, Modal, ErrorBox, inputCls, btnPrimary, btnGhost, Notice } from "@/components/fintech/ui";
import { StudentPage } from "@/components/student/ui";
import { studentApi, fmtMoney, COURSES, BRANCHES, COUNSELLORS, SOURCES, type NewStudent, type CreatedStudent } from "@/lib/student-api";

export const Route = defineRoute("/_authenticated/students/new")({
  head: () => ({ meta: [{ title: "Add Student — DigiCRM" }] }),
  component: NewStudentPage,
});

// same rules as the backend (EMAIL_RE / PHONE_RE / _check_profile_values)
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_RE = /^\+?[0-9][0-9\s-]{5,18}$/;

const EMPTY = {
  name: "", date_of_birth: "", gender: "", nationality: "Indian", phone: "", email: "",
  address: "", city: "", state: "", country: "India", postal_code: "",
  guardian_name: "", guardian_relationship: "Father", guardian_phone: "", guardian_email: "",
  emergency_contact_name: "", emergency_contact_phone: "",
  last_qualification: "12th", previous_institution: "", passing_year: "", percentage: "",
  course: "", branch: BRANCHES[0], source: SOURCES[0], counsellor: COUNSELLORS[0],
  fee_total: 0, discount: 0, fee_paid: 0, notes: "",
};
type Form = typeof EMPTY;

const nn = (v: string) => (v.trim() === "" ? null : v.trim());

function NewStudentPage() {
  const nav = useNavigate();
  const [f, setF] = useState<Form>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [created, setCreated] = useState<{ s: CreatedStudent; another: boolean } | null>(null);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.type === "number" ? Number(e.target.value) : e.target.value }));

  const net = Math.max(0, f.fee_total - f.discount);
  const due = Math.max(0, net - f.fee_paid);
  const thisYear = new Date().getFullYear();

  const problems = useMemo(() => {
    const p: string[] = [];
    if (!f.name.trim()) p.push("Student name is required");
    if (!PHONE_RE.test(f.phone.trim())) p.push("Enter a valid phone number (6–19 digits, optional +)");
    if (!f.email.trim()) p.push("Email is required");
    else if (!EMAIL_RE.test(f.email.trim())) p.push("Email must be a valid email address");
    for (const [v, label] of [[f.guardian_phone, "Guardian phone"], [f.emergency_contact_phone, "Emergency phone"]] as const)
      if (v.trim() && !PHONE_RE.test(v.trim())) p.push(`${label} is not valid`);
    if (f.date_of_birth && new Date(f.date_of_birth) >= new Date(new Date().toDateString())) p.push("Date of birth must be in the past");
    if (f.passing_year && !(Number(f.passing_year) >= 1980 && Number(f.passing_year) <= thisYear + 1)) p.push("Passing year is not valid");
    if (f.percentage.trim() && !(Number(f.percentage.replace("%", "")) >= 0 && Number(f.percentage.replace("%", "")) <= 100)) p.push("Percentage must be between 0 and 100");
    if (f.discount > f.fee_total) p.push("Discount cannot exceed the course fee");
    if (f.fee_paid > net) p.push("Fee paid cannot be greater than total fee");
    return p;
  }, [f, net, thisYear]);

  async function save(another: boolean) {
    setErr("");
    if (problems.length) return setErr(problems[0]);
    setSaving(true);
    try {
      const body: NewStudent = {
        name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim().toLowerCase(),
        date_of_birth: nn(f.date_of_birth), gender: (f.gender || null) as NewStudent["gender"], nationality: nn(f.nationality),
        address: nn(f.address), city: nn(f.city), state: nn(f.state), country: nn(f.country), postal_code: nn(f.postal_code),
        guardian_name: nn(f.guardian_name), guardian_relationship: nn(f.guardian_relationship), guardian_phone: nn(f.guardian_phone), guardian_email: nn(f.guardian_email),
        emergency_contact_name: nn(f.emergency_contact_name), emergency_contact_phone: nn(f.emergency_contact_phone),
        last_qualification: nn(f.last_qualification), previous_institution: nn(f.previous_institution),
        passing_year: f.passing_year ? Number(f.passing_year) : null, percentage: nn(f.percentage),
        course: nn(f.course), branch: nn(f.branch), counsellor: nn(f.counsellor), source: nn(f.source),
        fee_total: net, fee_paid: f.fee_paid, notes: nn(f.notes),
      };
      const s = await studentApi.createStudent(body);
      setCreated({ s, another });
    } catch (e: any) { setErr(e.message); } finally { setSaving(false); }
  }

  function closeCreated() {
    if (!created) return;
    const { s, another } = created;
    setCreated(null);
    if (another) setF(EMPTY); else nav({ to: "/students/$studentId", params: { studentId: s.id } });
  }

  return (
    <StudentPage>
      <PageHeader title="Add Student" subtitle="Capture a new lead or walk-in. You can move them through counselling and admission later." />

      <div className="grid gap-5 lg:grid-cols-[1fr_320px] items-start">
        <div className="space-y-5">
          <Section title="Student details" hint="Name, phone and email are required">
            <Field label="Full name *" className="sm:col-span-2"><input className={inputCls} value={f.name} onChange={set("name")} placeholder="e.g. Aarav Sharma" /></Field>
            <Field label="Mobile *"><input className={inputCls} inputMode="tel" maxLength={20} value={f.phone} onChange={set("phone")} placeholder="+91 98xxxxxxxx" /></Field>
            <Field label="Email *"><input type="email" className={inputCls} value={f.email} onChange={set("email")} /></Field>
            <Field label="Date of birth"><input type="date" className={inputCls} value={f.date_of_birth} onChange={set("date_of_birth")} /></Field>
            <Field label="Gender">
              <select className={inputCls} value={f.gender} onChange={set("gender")}><option value="">Select</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select>
            </Field>
            <Field label="Nationality"><input className={inputCls} value={f.nationality} onChange={set("nationality")} /></Field>
          </Section>

          <Section title="Address">
            <Field label="Address" className="sm:col-span-2"><input className={inputCls} value={f.address} onChange={set("address")} /></Field>
            <Field label="City"><input className={inputCls} value={f.city} onChange={set("city")} /></Field>
            <Field label="State"><input className={inputCls} value={f.state} onChange={set("state")} /></Field>
            <Field label="Country"><input className={inputCls} value={f.country} onChange={set("country")} /></Field>
            <Field label="Postal code"><input className={inputCls} maxLength={20} value={f.postal_code} onChange={set("postal_code")} /></Field>
          </Section>

          <Section title="Parent / guardian & emergency contact" hint="Fee reminders and updates go to the guardian">
            <Field label="Guardian name"><input className={inputCls} value={f.guardian_name} onChange={set("guardian_name")} /></Field>
            <Field label="Relationship">
              <select className={inputCls} value={f.guardian_relationship} onChange={set("guardian_relationship")}><option>Father</option><option>Mother</option><option>Guardian</option><option>Self</option></select>
            </Field>
            <Field label="Guardian mobile"><input className={inputCls} inputMode="tel" value={f.guardian_phone} onChange={set("guardian_phone")} /></Field>
            <Field label="Guardian email"><input type="email" className={inputCls} value={f.guardian_email} onChange={set("guardian_email")} /></Field>
            <Field label="Emergency contact name"><input className={inputCls} value={f.emergency_contact_name} onChange={set("emergency_contact_name")} /></Field>
            <Field label="Emergency contact phone"><input className={inputCls} inputMode="tel" value={f.emergency_contact_phone} onChange={set("emergency_contact_phone")} /></Field>
          </Section>

          <Section title="Academic background" hint="More qualifications and entrance exams can be added from the student profile">
            <Field label="Last qualification">
              <select className={inputCls} value={f.last_qualification} onChange={set("last_qualification")}><option>10th</option><option>12th</option><option>Graduate</option><option>Post-graduate</option></select>
            </Field>
            <Field label="Previous institution"><input className={inputCls} value={f.previous_institution} onChange={set("previous_institution")} placeholder="School / college" /></Field>
            <Field label="Passing year"><input type="number" className={inputCls} value={f.passing_year} onChange={set("passing_year")} placeholder={String(thisYear)} /></Field>
            <Field label="Percentage"><input className={inputCls} value={f.percentage} onChange={set("percentage")} placeholder="e.g. 82.5" /></Field>
          </Section>

          <Section title="Course & enquiry" hint="Choosing a course fills the standard fee">
            <Field label="Course" className="sm:col-span-2">
              <select
                className={inputCls} value={f.course}
                onChange={(e) => { const c = COURSES.find((x) => x.name === e.target.value); setF((p) => ({ ...p, course: e.target.value, fee_total: c?.fee ?? 0 })); }}
              >
                <option value="">Select a course</option>
                {COURSES.map((c) => <option key={c.name} value={c.name}>{c.name} — {fmtMoney(c.fee)}</option>)}
              </select>
            </Field>
            <Field label="Branch"><select className={inputCls} value={f.branch} onChange={set("branch")}>{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select></Field>
            <Field label="Lead source"><select className={inputCls} value={f.source} onChange={set("source")}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Assigned counsellor" className="sm:col-span-2"><select className={inputCls} value={f.counsellor} onChange={set("counsellor")}>{COUNSELLORS.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Notes" className="sm:col-span-2"><textarea rows={3} className={inputCls + " !h-auto py-2"} value={f.notes} onChange={set("notes")} placeholder="Goals, budget concerns, preferred timing…" /></Field>
          </Section>
        </div>

        <div className="lg:sticky lg:top-4 space-y-4">
          <Card className="p-5 space-y-4">
            <h3 className="font-semibold">Fee summary</h3>
            <Field label="Course fee (₹)"><input type="number" min={0} className={inputCls} value={f.fee_total} onChange={set("fee_total")} /></Field>
            <Field label="Discount / scholarship (₹)"><input type="number" min={0} className={inputCls} value={f.discount} onChange={set("discount")} /></Field>
            <Field label="Registration amount paid (₹)"><input type="number" min={0} className={inputCls} value={f.fee_paid} onChange={set("fee_paid")} /></Field>
            <div className="rounded-lg bg-muted/50 p-3 space-y-1.5 text-sm">
              <Row k="Net fee" v={fmtMoney(net)} />
              <Row k="Paid now" v={fmtMoney(f.fee_paid)} />
              <div className="border-t pt-1.5"><Row k="Balance due" v={fmtMoney(due)} bold /></div>
            </div>
            {f.fee_paid > 0 && <p className="text-xs text-muted-foreground">A “Paid at registration” receipt is created automatically so the fee ledger matches.</p>}
          </Card>

          {err && <ErrorBox message={err} />}
          {!err && problems.length > 0 && f.name && <Notice tone="warn"><Info className="h-3.5 w-3.5 inline mr-1" />{problems[0]}</Notice>}

          <div className="flex flex-col gap-2">
            <button className={btnPrimary + " w-full"} disabled={saving} onClick={() => save(false)}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save student
            </button>
            <button className={btnGhost + " w-full"} disabled={saving} onClick={() => save(true)}><UserPlus className="h-4 w-4" /> Save & add another</button>
            <button className="text-sm text-muted-foreground hover:text-foreground py-1" onClick={() => nav("/students/all")}>Cancel</button>
          </div>
        </div>
      </div>

      <Modal open={!!created} onClose={closeCreated} title="Student created"
        footer={<button className={btnPrimary} onClick={closeCreated}>{created?.another ? "Add another" : "Open profile"}</button>}>
        {created && (
          <>
            <p className="text-sm"><b>{created.s.name}</b> ({created.s.student_number}) was added as a new lead.</p>
            {created.s.temporary_password && (
              <div className="rounded-lg border bg-muted/40 p-3 space-y-2">
                <p className="text-xs text-muted-foreground">Temporary login password for {created.s.email} — shown only once. The student must change it on first login.</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 rounded bg-background border px-2 py-1.5 text-sm select-all">{created.s.temporary_password}</code>
                  <button className={btnGhost + " !h-8"} onClick={() => { navigator.clipboard?.writeText(created.s.temporary_password!); toast.success("Copied"); }}><Copy className="h-3.5 w-3.5" /> Copy</button>
                </div>
              </div>
            )}
          </>
        )}
      </Modal>
    </StudentPage>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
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
const Row = ({ k, v, bold }: { k: string; v: string; bold?: boolean }) => (
  <div className={"flex justify-between " + (bold ? "font-semibold" : "text-muted-foreground")}><span>{k}</span><span>{v}</span></div>
);
