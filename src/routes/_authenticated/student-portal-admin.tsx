// Student Portal Admin (staff only) — POST /admin/parent-links, /admin/students/{id}/attendance|results|certificates.
// The student is picked from the existing Student Management list (studentApi.listStudents).
import { useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { toast } from "sonner";
import { Link2, CalendarCheck, Award, FileBadge, Search } from "lucide-react";
import { PageHeader, Card, Notice, Field, Tabs, inputCls, btnPrimary } from "@/components/fintech/ui";
import { useLoad, useDebounced } from "@/components/student/ui";
import { studentApi } from "@/lib/student-api";
import {
  portalApi, currentRole, isStaffRole, label,
  type AttendanceStatus, type ResultStatus,
} from "@/lib/student-parent-portal.api";
import { cn } from "@/lib/utils";

export const Route = defineRoute("/_authenticated/student-portal-admin")({
  head: () => ({ meta: [{ title: "Student Portal Admin — DigiCRM" }] }),
  component: PortalAdminPage,
});

type Tab = "link" | "attendance" | "results" | "certificates";
const TABS: { key: Tab; label: string }[] = [
  { key: "link", label: "Parent links" },
  { key: "attendance", label: "Attendance" },
  { key: "results", label: "Results" },
  { key: "certificates", label: "Certificates" },
];
const today = () => new Date().toISOString().slice(0, 10);
const num = (v: string) => (v.trim() === "" ? null : Number(v));

function PortalAdminPage() {
  const role = currentRole();
  const [tab, setTab] = useState<Tab>("link");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [sid, setSid] = useState<number | null>(null);

  const { data: list, loading } = useLoad(
    () => studentApi.listStudents({ search, limit: 20 }), { students: [], total: 0 }, [search],
  );

  if (!isStaffRole(role)) {
    return <div className="space-y-4"><PageHeader title="Student Portal Admin" /><Notice tone="warn">Staff access required.</Notice></div>;
  }
  const picked = list.students.find((s) => s.id === sid);

  return (
    <div className="space-y-5">
      <PageHeader title="Student Portal Admin" subtitle="Link parents to students and publish attendance, results and certificates to the portal." />

      <Card className="p-4 grid gap-3 md:grid-cols-2">
        <Field label="Find student">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-muted-foreground" />
            <input className={cn(inputCls, "pl-9")} placeholder="Name, phone or student number" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </Field>
        <Field label="Student">
          <select className={inputCls} value={sid ?? ""} onChange={(e) => setSid(e.target.value ? Number(e.target.value) : null)}>
            <option value="">{loading ? "Loading…" : "Select a student"}</option>
            {list.students.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.student_number}</option>)}
          </select>
        </Field>
      </Card>

      <Tabs tabs={TABS} value={tab} onChange={setTab} />

      {sid === null ? <Notice tone="info">Select a student above to continue.</Notice> : (
        <>
          {picked && <div className="text-sm text-muted-foreground">Working on <b className="text-foreground">{picked.name}</b> ({picked.student_number})</div>}
          {tab === "link" && <LinkForm sid={sid} />}
          {tab === "attendance" && <AttendanceForm sid={sid} />}
          {tab === "results" && <ResultForm sid={sid} />}
          {tab === "certificates" && <CertificateForm sid={sid} />}
        </>
      )}
    </div>
  );
}

function useSubmit(fn: () => Promise<unknown>, ok: string, onDone?: () => void) {
  const [saving, setSaving] = useState(false);
  const run = async () => {
    setSaving(true);
    try { await fn(); toast.success(ok); onDone?.(); }
    catch (e: any) { toast.error(e.message ?? "Request failed"); }
    finally { setSaving(false); }
  };
  return { saving, run };
}

function FormCard({ icon: Icon, title, note, children, saving, onSubmit, cta }: {
  icon: any; title: string; note?: string; children: React.ReactNode; saving: boolean; onSubmit: () => void; cta: string;
}) {
  return (
    <Card className="p-5 space-y-4 max-w-3xl">
      <div className="flex items-center gap-2 font-medium"><Icon className="h-4 w-4 text-primary" />{title}</div>
      {note && <Notice tone="info">{note}</Notice>}
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
      <div className="flex justify-end"><button className={btnPrimary} disabled={saving} onClick={onSubmit}>{saving ? "Saving…" : cta}</button></div>
    </Card>
  );
}

// ── Parent link ──
function LinkForm({ sid }: { sid: number }) {
  const [parentId, setParentId] = useState("");
  const [rel, setRel] = useState("Father");
  const { saving, run } = useSubmit(
    () => {
      if (!parentId.trim() || Number.isNaN(Number(parentId))) throw new Error("Enter a valid parent user ID");
      return portalApi.linkParent({ parent_user_id: Number(parentId), student_profile_id: sid, relationship: rel });
    },
    "Parent linked to student", () => setParentId(""),
  );
  return (
    <FormCard icon={Link2} title="Link a parent account" saving={saving} onSubmit={run} cta="Link parent"
      note="The parent must already exist as a user with the “parent” role in this institution. Linking again re-activates an existing link.">
      <Field label="Parent user ID"><input type="number" className={inputCls} value={parentId} onChange={(e) => setParentId(e.target.value)} /></Field>
      <Field label="Relationship">
        <select className={inputCls} value={rel} onChange={(e) => setRel(e.target.value)}>
          {["Father", "Mother", "Guardian", "Other"].map((r) => <option key={r}>{r}</option>)}
        </select>
      </Field>
    </FormCard>
  );
}

// ── Attendance ──
function AttendanceForm({ sid }: { sid: number }) {
  const [f, setF] = useState({ attendance_date: today(), status: "present" as AttendanceStatus, subject: "", remarks: "" });
  const { saving, run } = useSubmit(() => portalApi.markAttendance(sid, f), "Attendance saved", () => setF({ ...f, remarks: "" }));
  return (
    <FormCard icon={CalendarCheck} title="Mark attendance" saving={saving} onSubmit={run} cta="Save attendance"
      note="One record per student, date and subject — saving again for the same date and subject updates it.">
      <Field label="Date"><input type="date" className={inputCls} value={f.attendance_date} onChange={(e) => setF({ ...f, attendance_date: e.target.value })} /></Field>
      <Field label="Status">
        <select className={inputCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as AttendanceStatus })}>
          {(["present", "absent", "late", "leave"] as const).map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
      </Field>
      <Field label="Subject (optional)"><input className={inputCls} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
      <Field label="Remarks (optional)"><input className={inputCls} value={f.remarks} onChange={(e) => setF({ ...f, remarks: e.target.value })} /></Field>
    </FormCard>
  );
}

// ── Results ──
function ResultForm({ sid }: { sid: number }) {
  const blank = { exam_name: "", subject: "", academic_year: "", semester: "", marks_obtained: "", maximum_marks: "", grade: "", result_status: "published" as ResultStatus };
  const [f, setF] = useState(blank);
  const { saving, run } = useSubmit(
    () => {
      if (!f.exam_name.trim()) throw new Error("Exam name is required");
      const got = num(f.marks_obtained), max = num(f.maximum_marks);
      if (got !== null && max !== null && got > max) throw new Error("Marks obtained cannot exceed maximum marks");
      return portalApi.addResult(sid, { ...f, marks_obtained: got, maximum_marks: max });
    },
    f.result_status === "published" ? "Result published" : "Result saved as draft", () => setF(blank),
  );
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <FormCard icon={Award} title="Add result" saving={saving} onSubmit={run} cta="Save result"
      note="Only results with status “published” are visible to the student and parents.">
      <Field label="Exam name"><input className={inputCls} value={f.exam_name} onChange={set("exam_name")} /></Field>
      <Field label="Subject"><input className={inputCls} value={f.subject} onChange={set("subject")} /></Field>
      <Field label="Academic year"><input className={inputCls} placeholder="2025-26" value={f.academic_year} onChange={set("academic_year")} /></Field>
      <Field label="Semester"><input className={inputCls} value={f.semester} onChange={set("semester")} /></Field>
      <Field label="Marks obtained"><input type="number" min={0} className={inputCls} value={f.marks_obtained} onChange={set("marks_obtained")} /></Field>
      <Field label="Maximum marks"><input type="number" min={0} className={inputCls} value={f.maximum_marks} onChange={set("maximum_marks")} /></Field>
      <Field label="Grade"><input className={inputCls} value={f.grade} onChange={set("grade")} /></Field>
      <Field label="Status">
        <select className={inputCls} value={f.result_status} onChange={set("result_status")}>
          <option value="published">Published</option><option value="draft">Draft</option>
        </select>
      </Field>
    </FormCard>
  );
}

// ── Certificates ──
function CertificateForm({ sid }: { sid: number }) {
  const blank = { certificate_name: "", certificate_number: "", file_name: "", file_url: "", issued_on: today(), is_published: true };
  const [f, setF] = useState(blank);
  const { saving, run } = useSubmit(
    () => {
      if (!f.certificate_name.trim()) throw new Error("Certificate name is required");
      return portalApi.addCertificate(sid, f);
    },
    "Certificate added", () => setF(blank),
  );
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <FormCard icon={FileBadge} title="Add certificate" saving={saving} onSubmit={run} cta="Save certificate"
      note="Paste a link to the certificate file (PDF/image). Only published certificates are visible to students and parents.">
      <Field label="Certificate name"><input className={inputCls} value={f.certificate_name} onChange={set("certificate_name")} /></Field>
      <Field label="Certificate number"><input className={inputCls} value={f.certificate_number} onChange={set("certificate_number")} /></Field>
      <Field label="File name"><input className={inputCls} value={f.file_name} onChange={set("file_name")} /></Field>
      <Field label="File URL"><input type="url" className={inputCls} placeholder="https://…" value={f.file_url} onChange={set("file_url")} /></Field>
      <Field label="Issued on"><input type="date" className={inputCls} value={f.issued_on} onChange={set("issued_on")} /></Field>
      <label className="flex items-center gap-2 text-sm pt-5">
        <input type="checkbox" checked={f.is_published} onChange={(e) => setF({ ...f, is_published: e.target.checked })} />Publish to portal
      </label>
    </FormCard>
  );
}
