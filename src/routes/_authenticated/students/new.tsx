import { useMemo, useState } from "react";
import { defineRoute, useNavigate } from "@/lib/router-compat";
import { Loader2, Save, UserPlus, Info } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Card, Field, ErrorBox, inputCls, btnPrimary, btnGhost, Notice } from "@/components/fintech/ui";
import { StudentPage } from "@/components/student/ui";
import { studentApi, fmtMoney, COURSES, BRANCHES, COUNSELLORS, SOURCES } from "@/lib/student-api";

export const Route = defineRoute("/_authenticated/students/new")({
  head: () => ({ meta: [{ title: "Add Student — DigiCRM" }] }),
  component: NewStudentPage,
});

// Common guardian relations (the field also accepts any typed value)
const RELATIONS = [
  "Father", "Mother", "Guardian", "Self", "Brother", "Sister",
  "Grandfather", "Grandmother", "Uncle", "Aunt", "Husband", "Wife",
  "Step-father", "Step-mother", "Brother-in-law", "Sister-in-law", "Cousin", "Family friend", "Other",
];

const EMPTY = {
  name: "", dob: "", gender: "", phone: "", email: "", city: "",
  guardian_name: "", guardian_relation: "Father", guardian_phone: "",
  qualification: "12th", board: "", score: "",
  course: "", branch: BRANCHES[0], mode: "Offline", source: SOURCES[0], counsellor: COUNSELLORS[0],
  fee_total: 0, discount: 0, fee_paid: 0, notes: "",
};

function NewStudentPage() {
  const nav = useNavigate();
  const [f, setF] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.type === "number" ? Number(e.target.value) : e.target.value }));

  const net = Math.max(0, f.fee_total - f.discount);
  const due = Math.max(0, net - f.fee_paid);

  const problems = useMemo(() => {
    const p: string[] = [];
    if (!f.name.trim()) p.push("Student name is required");
    if (!/^\d{10}$/.test(f.phone)) p.push("Enter a 10-digit mobile number");
    if (!f.email.trim()) p.push("Email is required");
    else if (!/^\S+@\S+\.\S+$/.test(f.email)) p.push("Email looks invalid");
    if (!f.course.trim()) p.push("Select or type a course");
    if (f.discount > f.fee_total) p.push("Discount cannot exceed the course fee");
    return p;
  }, [f]);

  async function save(another: boolean) {
    setErr("");
    if (problems.length) return setErr(problems[0]);
    setSaving(true);
    try {
      const created = await studentApi.createStudent({
        name: f.name.trim(), phone: f.phone, email: f.email, city: f.city, course: f.course.trim(), branch: f.branch,
        counsellor: f.counsellor, source: f.source, fee_total: net, fee_paid: f.fee_paid,
        guardian_name: f.guardian_name, guardian_phone: f.guardian_phone, notes: f.notes,
      });
      toast.success(`${f.name} added`, {
        description: created.temporary_password ? `Temporary password: ${created.temporary_password}` : undefined,
        duration: 20000,
      });
      if (another) setF(EMPTY); else nav("/students/all");
    } catch (e: any) { setErr(e.message); } finally { setSaving(false); }
  }

  return (
    <StudentPage>
      <PageHeader title="Add Student" subtitle="Capture a new lead or walk-in. You can move them through counselling and admission later." />

      <div className="grid gap-5 lg:grid-cols-[1fr_320px] items-start">
        <div className="space-y-5">
          <Section title="Student details" hint="Basic identity and contact">
            <Field label="Full name *" className="sm:col-span-2"><input className={inputCls} value={f.name} onChange={set("name")} placeholder="e.g. Aarav Sharma" /></Field>
            <Field label="Date of birth"><input type="date" className={inputCls} value={f.dob} onChange={set("dob")} /></Field>
            <Field label="Gender">
              <select className={inputCls} value={f.gender} onChange={set("gender")}><option value="">Select</option><option>Male</option><option>Female</option><option>Other</option></select>
            </Field>
            <Field label="Mobile *"><input className={inputCls} inputMode="numeric" maxLength={10} value={f.phone} onChange={set("phone")} placeholder="10-digit number" /></Field>
            <Field label="Email *"><input type="email" className={inputCls} value={f.email} onChange={set("email")} /></Field>
            <Field label="City" className="sm:col-span-2"><input className={inputCls} value={f.city} onChange={set("city")} /></Field>
          </Section>

          <Section title="Parent / guardian" hint="Fee reminders and updates go here">
            <Field label="Guardian name"><input className={inputCls} value={f.guardian_name} onChange={set("guardian_name")} /></Field>
            <Field label="Relation">
              <input
                className={inputCls} list="relation-options" value={f.guardian_relation} onChange={set("guardian_relation")}
                placeholder="Select from list or type" autoComplete="off"
              />
              <datalist id="relation-options">
                {RELATIONS.map((r) => <option key={r} value={r} />)}
              </datalist>
            </Field>
            <Field label="Guardian mobile" className="sm:col-span-2"><input className={inputCls} inputMode="numeric" maxLength={10} value={f.guardian_phone} onChange={set("guardian_phone")} /></Field>
          </Section>

          <Section title="Academic background">
            <Field label="Last qualification">
              <select className={inputCls} value={f.qualification} onChange={set("qualification")}><option>10th</option><option>12th</option><option>Graduate</option><option>Post-graduate</option></select>
            </Field>
            <Field label="Board / university"><input className={inputCls} value={f.board} onChange={set("board")} placeholder="CBSE, UP Board…" /></Field>
            <Field label="Score (%)"><input type="number" min={0} max={100} className={inputCls} value={f.score} onChange={set("score")} /></Field>
          </Section>

          <Section title="Course & enquiry" hint="Pick a course from the list or type your own">
            <Field label="Course *" className="sm:col-span-2">
              <input
                className={inputCls} list="course-options" value={f.course} onChange={set("course")}
                placeholder="Select from list or type a course name" autoComplete="off"
              />
              <datalist id="course-options">
                {COURSES.map((c) => <option key={c.name} value={c.name} />)}
              </datalist>
            </Field>
            <Field label="Branch"><select className={inputCls} value={f.branch} onChange={set("branch")}>{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select></Field>
            <Field label="Mode"><select className={inputCls} value={f.mode} onChange={set("mode")}><option>Offline</option><option>Online</option><option>Hybrid</option></select></Field>
            <Field label="Lead source"><select className={inputCls} value={f.source} onChange={set("source")}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Assigned counsellor"><select className={inputCls} value={f.counsellor} onChange={set("counsellor")}>{COUNSELLORS.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Notes" className="sm:col-span-2"><textarea rows={3} className={inputCls + " !h-auto py-2"} value={f.notes} onChange={set("notes")} placeholder="Goals, budget concerns, preferred timing…" /></Field>
          </Section>
        </div>

        {/* Sticky summary */}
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