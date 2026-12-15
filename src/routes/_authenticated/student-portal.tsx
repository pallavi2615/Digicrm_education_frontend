// Student & Parent Portal — student (GET /me) or parent (GET /students → pick a linked child).
// Tabs: Profile · Fees (+receipts) · Attendance · Results · Certificates · Notifications · Support tickets.
import { useMemo, useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { toast } from "sonner";
import {
  GraduationCap, IndianRupee, CalendarCheck, Award, FileBadge, Bell, UserRound,
  Receipt, Printer, ExternalLink, Plus, Send,
} from "lucide-react";
import {
  PageHeader, Card, StatCard, Pill, Loading, Empty, ErrorBox, Notice, Modal, Field, Tabs,
  inputCls, btnPrimary, btnGhost, th, td,
} from "@/components/fintech/ui";
import { useLoad, Avatar, Bar } from "@/components/student/ui";
import {
  portalApi, currentRole, isParentRole, isStudentRole, fmtMoney, fmtDate, fmtDateTime, label,
  type PortalProfile, type PortalPayment, type PortalTicket, type AttendanceStatus, type TicketPriority,
} from "@/lib/student-parent-portal.api";
import { cn } from "@/lib/utils";

export const Route = defineRoute("/_authenticated/student-portal")({
  head: () => ({ meta: [{ title: "Student & Parent Portal — DigiCRM" }] }),
  component: StudentPortalPage,
});

type Tab = "profile" | "fees" | "attendance" | "results" | "certificates" | "notifications" | "support";
const TABS: { key: Tab; label: string }[] = [
  { key: "profile", label: "Profile" },
  { key: "fees", label: "Fees" },
  { key: "attendance", label: "Attendance" },
  { key: "results", label: "Results" },
  { key: "certificates", label: "Certificates" },
  { key: "notifications", label: "Notifications" },
  { key: "support", label: "Support" },
];

function StudentPortalPage() {
  const role = currentRole();
  const isStudent = isStudentRole(role);
  const isParent = isParentRole(role);
  const [tab, setTab] = useState<Tab>("profile");
  const [picked, setPicked] = useState<number | null>(null);

  // Student → own profile.  Parent → list of linked children.
  const mine = useLoad(
    async () => {
      if (isStudent) { const p = await portalApi.me(); return [p]; }
      if (isParent) return (await portalApi.myStudents()).students;
      return [] as PortalProfile[];
    },
    [] as PortalProfile[],
    [role],
  );

  const students = mine.data;
  const active = useMemo(
    () => students.find((s) => s.student_id === picked) ?? students[0] ?? null,
    [students, picked],
  );

  if (!isStudent && !isParent) {
    return (
      <div className="space-y-4">
        <PageHeader title="Student & Parent Portal" />
        <Notice tone="warn">
          This page is for student and parent accounts. Staff can manage portal data (parent links, attendance, results, certificates)
          from <b>Student Portal Admin</b>.
        </Notice>
      </div>
    );
  }
  if (mine.loading) return <Loading />;
  if (mine.error) return <div className="space-y-4"><PageHeader title="Student & Parent Portal" /><ErrorBox message={mine.error} /></div>;

  return (
    <div className="space-y-5">
      <PageHeader
        title={isParent ? "Parent Portal" : "Student Portal"}
        subtitle={isParent ? "Track your child's fees, attendance, results and certificates." : "Your fees, attendance, results and certificates."}
        actions={isParent && students.length > 1 ? (
          <select className={cn(inputCls, "w-56")} value={active?.student_id ?? ""} onChange={(e) => setPicked(Number(e.target.value))}>
            {students.map((s) => <option key={s.student_id} value={s.student_id}>{s.full_name ?? `Student #${s.student_id}`}</option>)}
          </select>
        ) : undefined}
      />

      {!active ? (
        <>
          {isParent
            ? <Notice tone="info">No student is linked to your account yet. Please ask the institution to link your child to your parent account.</Notice>
            : <Empty text="No student profile found" />}
          {/* Notifications and support tickets don't depend on a linked student. */}
          {isParent && <><Tabs tabs={TABS.filter((t) => t.key === "notifications" || t.key === "support")} value={tab === "support" ? "support" : "notifications"} onChange={setTab} />
            {tab === "support" ? <SupportTab /> : <NotificationsTab />}</>}
        </>
      ) : (
        <>
          <Card className="p-4 flex items-center gap-3">
            <Avatar name={active.full_name ?? "S"} size="h-12 w-12" />
            <div className="min-w-0">
              <div className="font-semibold truncate">{active.full_name ?? "—"}</div>
              <div className="text-xs text-muted-foreground truncate">
                {active.student_number ?? "—"} · {active.course_information.course ?? "No course"}
                {active.course_information.batch ? ` · ${active.course_information.batch}` : ""}
              </div>
            </div>
            <div className="ml-auto">{active.student_status && <Pill tone="bg-emerald-500/10 text-emerald-600">{label(active.student_status)}</Pill>}</div>
          </Card>

          <Tabs tabs={TABS} value={tab} onChange={setTab} />

          {tab === "profile" && <ProfileTab p={active} />}
          {tab === "fees" && <FeesTab sid={active.student_id} />}
          {tab === "attendance" && <AttendanceTab sid={active.student_id} />}
          {tab === "results" && <ResultsTab sid={active.student_id} />}
          {tab === "certificates" && <CertificatesTab sid={active.student_id} />}
          {tab === "notifications" && <NotificationsTab />}
          {tab === "support" && <SupportTab />}
        </>
      )}
    </div>
  );
}

// ───────────────────────── Profile ─────────────────────────
function KV({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="space-y-0.5"><div className="text-xs text-muted-foreground">{k}</div><div className="text-sm">{v || "—"}</div></div>;
}
function Section({ title, icon: Icon, children }: { title: string; icon: any; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 font-medium mb-4"><Icon className="h-4 w-4 text-primary" />{title}</div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-4">{children}</div>
    </Card>
  );
}
function ProfileTab({ p }: { p: PortalProfile }) {
  const addr = [p.address, p.city, p.state].filter(Boolean).join(", ");
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title="Personal details" icon={UserRound}>
        <KV k="Full name" v={p.full_name} /><KV k="Student number" v={p.student_number} />
        <KV k="Email" v={p.email} /><KV k="Phone" v={p.phone} />
        <KV k="Date of birth" v={p.date_of_birth ? fmtDate(p.date_of_birth) : null} /><KV k="Gender" v={label(p.gender)} />
        <div className="col-span-2"><KV k="Address" v={addr} /></div>
      </Section>
      <Section title="Guardian" icon={UserRound}>
        <KV k="Name" v={p.guardian_name} /><KV k="Relationship" v={p.guardian_relationship} />
        <KV k="Phone" v={p.guardian_phone} /><KV k="Email" v={p.guardian_email} />
      </Section>
      <Section title="Course information" icon={GraduationCap}>
        <KV k="Course" v={p.course_information.course} /><KV k="Branch" v={p.course_information.branch} />
        <KV k="Batch" v={p.course_information.batch} />
        <KV k="Enrollment no." v={p.enrollment?.enrollment_number} />
        <KV k="Joining date" v={p.enrollment?.joining_date ? fmtDate(p.enrollment.joining_date) : null} />
        <KV k="Enrollment status" v={p.enrollment ? label(p.enrollment.status) : null} />
      </Section>
      <Section title="Admission" icon={FileBadge}>
        {p.admission ? (<>
          <KV k="Application no." v={p.admission.application_number} /><KV k="Status" v={label(p.admission.status)} />
          <KV k="Applied on" v={p.admission.applied_on ? fmtDate(p.admission.applied_on) : null} />
          <KV k="Course" v={p.admission.course} /><KV k="Branch" v={p.admission.branch} />
          <KV k="Scholarship" v={p.admission.scholarship} />
        </>) : <div className="col-span-2 text-sm text-muted-foreground">No admission record.</div>}
      </Section>
    </div>
  );
}

// ───────────────────────── Fees ─────────────────────────
function printReceipt(r: Awaited<ReturnType<typeof portalApi.receipt>>) {
  const w = window.open("", "_blank", "width=720,height=800");
  if (!w) { toast.error("Allow pop-ups to print the receipt"); return; }
  const esc = (s: unknown) => String(s ?? "—").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
  w.document.write(`<html><head><title>Receipt ${esc(r.receipt_number)}</title>
  <style>body{font-family:system-ui,sans-serif;padding:32px;max-width:560px;margin:auto}h1{font-size:20px}
  table{width:100%;border-collapse:collapse;margin-top:16px}td{padding:8px 0;border-bottom:1px solid #eee;font-size:14px}
  td:first-child{color:#666;width:40%}</style></head><body>
  <h1>Fee Receipt</h1><table>
  <tr><td>Receipt number</td><td>${esc(r.receipt_number)}</td></tr>
  <tr><td>Student number</td><td>${esc(r.student_number)}</td></tr>
  <tr><td>Amount</td><td>${esc(fmtMoney(r.amount))}</td></tr>
  <tr><td>Mode</td><td>${esc(r.mode)}</td></tr>
  <tr><td>Reference</td><td>${esc(r.reference)}</td></tr>
  <tr><td>Paid on</td><td>${esc(fmtDate(r.paid_on))}</td></tr>
  <tr><td>Note</td><td>${esc(r.note)}</td></tr></table>
  <script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
}

function FeesTab({ sid }: { sid: number }) {
  const { data, loading, error } = useLoad(() => portalApi.fees(sid), null, [sid]);
  const [busy, setBusy] = useState<number | null>(null);
  const [viewing, setViewing] = useState<Awaited<ReturnType<typeof portalApi.receipt>> | null>(null);

  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!data) return null;
  const pctPaid = data.fee_total ? Math.min(100, Math.round((data.fee_paid / data.fee_total) * 100)) : 0;

  const open = async (x: PortalPayment) => {
    setBusy(x.id);
    try { setViewing(await portalApi.receipt(sid, x.id)); }
    catch (e: any) { toast.error(e.message ?? "Could not load receipt"); }
    finally { setBusy(null); }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Total fee" value={fmtMoney(data.fee_total)} icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard label="Paid" value={fmtMoney(data.fee_paid)} icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard label="Due" value={fmtMoney(data.fee_due)} icon={<IndianRupee className="h-5 w-5" />} />
      </div>
      <Card className="p-4 space-y-2">
        <div className="flex justify-between text-xs text-muted-foreground"><span>Fee paid</span><span>{pctPaid}%</span></div>
        <Bar value={pctPaid} tone={pctPaid >= 100 ? "bg-emerald-500" : pctPaid >= 50 ? "bg-primary" : "bg-amber-500"} />
      </Card>
      <Card className="overflow-x-auto">
        {data.payments.length === 0 ? <Empty text="No payments recorded yet" /> : (
          <table className="w-full">
            <thead><tr className="border-b"><th className={th}>Receipt</th><th className={th}>Date</th><th className={th}>Mode</th><th className={th}>Reference</th><th className={cn(th, "text-right")}>Amount</th><th className={th} /></tr></thead>
            <tbody>
              {data.payments.map((x) => (
                <tr key={x.id} className="border-b last:border-0">
                  <td className={td}>{x.receipt_number}</td>
                  <td className={td}>{fmtDate(x.paid_on)}</td>
                  <td className={td}>{label(x.mode)}</td>
                  <td className={td}>{x.reference || "—"}</td>
                  <td className={cn(td, "text-right font-medium")}>{fmtMoney(x.amount)}</td>
                  <td className={cn(td, "text-right")}>
                    <button className={btnGhost} disabled={busy === x.id} onClick={() => open(x)}><Receipt className="h-4 w-4" />Receipt</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Modal open={!!viewing} onClose={() => setViewing(null)} title="Fee receipt"
        footer={<><button className={btnGhost} onClick={() => setViewing(null)}>Close</button>
          <button className={btnPrimary} onClick={() => viewing && printReceipt(viewing)}><Printer className="h-4 w-4" />Print</button></>}>
        {viewing && (
          <div className="grid grid-cols-2 gap-4">
            <KV k="Receipt number" v={viewing.receipt_number} /><KV k="Student number" v={viewing.student_number} />
            <KV k="Amount" v={fmtMoney(viewing.amount)} /><KV k="Mode" v={label(viewing.mode)} />
            <KV k="Reference" v={viewing.reference} /><KV k="Paid on" v={fmtDate(viewing.paid_on)} />
            <div className="col-span-2"><KV k="Note" v={viewing.note} /></div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ───────────────────────── Attendance ─────────────────────────
const ATT_TONE: Record<AttendanceStatus, string> = {
  present: "bg-emerald-500/10 text-emerald-600", absent: "bg-red-500/10 text-red-600",
  late: "bg-amber-500/10 text-amber-600", leave: "bg-blue-500/10 text-blue-600",
};
function AttendanceTab({ sid }: { sid: number }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { data, loading, error } = useLoad(
    () => portalApi.attendance(sid, { start_date: from, end_date: to }), null, [sid, from, to],
  );
  const s = data?.summary;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From"><input type="date" className={inputCls} value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" className={inputCls} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></Field>
        {(from || to) && <button className={btnGhost} onClick={() => { setFrom(""); setTo(""); }}>Clear</button>}
      </div>
      {error && <ErrorBox message={error} />}
      {loading && !data ? <Loading /> : data && s && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard label="Attendance" value={`${s.attendance_percentage}%`} icon={<CalendarCheck className="h-5 w-5" />} />
            <StatCard label="Present" value={String(s.present)} icon={<CalendarCheck className="h-5 w-5" />} />
            <StatCard label="Late" value={String(s.late)} icon={<CalendarCheck className="h-5 w-5" />} />
            <StatCard label="Absent" value={String(s.absent)} icon={<CalendarCheck className="h-5 w-5" />} />
            <StatCard label="Leave" value={String(s.leave)} icon={<CalendarCheck className="h-5 w-5" />} />
          </div>
          <Card className="overflow-x-auto">
            {data.records.length === 0 ? <Empty text="No attendance marked for this period" /> : (
              <table className="w-full">
                <thead><tr className="border-b"><th className={th}>Date</th><th className={th}>Status</th><th className={th}>Subject</th><th className={th}>Remarks</th></tr></thead>
                <tbody>
                  {data.records.map((r) => (
                    <tr key={r.id} className="border-b last:border-0">
                      <td className={td}>{fmtDate(r.date)}</td>
                      <td className={td}><Pill tone={ATT_TONE[r.status] ?? "bg-muted text-muted-foreground"}>{label(r.status)}</Pill></td>
                      <td className={td}>{r.subject || "—"}</td>
                      <td className={cn(td, "whitespace-normal")}>{r.remarks || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

// ───────────────────────── Results ─────────────────────────
function ResultsTab({ sid }: { sid: number }) {
  const { data, loading, error } = useLoad(() => portalApi.results(sid), { results: [], total: 0 }, [sid]);
  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  return (
    <Card className="overflow-x-auto">
      {data.results.length === 0 ? <Empty text="No published results yet" /> : (
        <table className="w-full">
          <thead><tr className="border-b"><th className={th}>Exam</th><th className={th}>Subject</th><th className={th}>Year / Sem</th><th className={th}>Marks</th><th className={th}>Grade</th><th className={th}>Published</th></tr></thead>
          <tbody>
            {data.results.map((r) => {
              const has = r.marks_obtained !== null && r.maximum_marks;
              const p = has ? Math.round((r.marks_obtained! / r.maximum_marks!) * 100) : null;
              return (
                <tr key={r.id} className="border-b last:border-0">
                  <td className={cn(td, "font-medium")}>{r.exam_name}</td>
                  <td className={td}>{r.subject || "—"}</td>
                  <td className={td}>{[r.academic_year, r.semester].filter(Boolean).join(" · ") || "—"}</td>
                  <td className={td}>{r.marks_obtained ?? "—"}{r.maximum_marks ? ` / ${r.maximum_marks}` : ""}{p !== null && <span className="ml-2 text-xs text-muted-foreground">{p}%</span>}</td>
                  <td className={td}>{r.grade ? <Pill tone="bg-violet-500/10 text-violet-600">{r.grade}</Pill> : "—"}</td>
                  <td className={td}>{fmtDate(r.published_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Card>
  );
}

// ───────────────────────── Certificates ─────────────────────────
function CertificatesTab({ sid }: { sid: number }) {
  const { data, loading, error } = useLoad(() => portalApi.certificates(sid), { certificates: [], total: 0 }, [sid]);
  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!data.certificates.length) return <Card><Empty text="No certificates issued yet" /></Card>;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {data.certificates.map((c) => (
        <Card key={c.id} className="p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-primary/10 text-primary p-2"><Award className="h-5 w-5" /></div>
            <div className="min-w-0">
              <div className="font-medium truncate">{c.certificate_name}</div>
              <div className="text-xs text-muted-foreground">{c.certificate_number || "No number"} · {fmtDate(c.issued_on)}</div>
            </div>
          </div>
          {c.file_url
            ? <a href={c.file_url} target="_blank" rel="noreferrer" className={btnGhost}><ExternalLink className="h-4 w-4" />{c.file_name || "Open certificate"}</a>
            : <div className="text-xs text-muted-foreground">No file attached</div>}
        </Card>
      ))}
    </div>
  );
}

// ───────────────────────── Notifications ─────────────────────────
function NotificationsTab() {
  const [page, setPage] = useState(0);
  const LIMIT = 20;
  const { data, loading, error } = useLoad(
    () => portalApi.notifications({ skip: page * LIMIT, limit: LIMIT }),
    { data: [], total: 0, unread: 0, skip: 0, limit: LIMIT }, [page],
  );
  if (loading && !data.data.length) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  return (
    <div className="space-y-3">
      <div className="text-sm text-muted-foreground">{data.total} notification{data.total === 1 ? "" : "s"} · {data.unread} unread</div>
      <Card>
        {data.data.length === 0 ? <Empty text="You're all caught up" /> : data.data.map((n) => (
          <div key={n.id} className={cn("flex gap-3 px-4 py-3 border-b last:border-0", !n.is_read && "bg-primary/5")}>
            <Bell className={cn("h-4 w-4 mt-1 shrink-0", n.is_read ? "text-muted-foreground" : "text-primary")} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">{n.title}</div>
              {n.message && <div className="text-sm text-muted-foreground">{n.message}</div>}
              <div className="text-xs text-muted-foreground mt-1">{fmtDateTime(n.created_at)}</div>
            </div>
            {n.action_url && <a href={n.action_url} className={btnGhost}>Open</a>}
          </div>
        ))}
      </Card>
      {data.total > LIMIT && (
        <div className="flex justify-end gap-2">
          <button className={btnGhost} disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <button className={btnGhost} disabled={(page + 1) * LIMIT >= data.total} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── Support tickets ─────────────────────────
const PRIORITIES: TicketPriority[] = ["low", "normal", "high", "urgent"];
const CATEGORIES = ["General", "Fees", "Attendance", "Results", "Certificates", "Technical"];

function SupportTab() {
  const { data, loading, error, reload } = useLoad(() => portalApi.tickets(), { tickets: [] as PortalTicket[], total: 0 });
  const [creating, setCreating] = useState(false);
  const [replyTo, setReplyTo] = useState<PortalTicket | null>(null);
  const [form, setForm] = useState({ subject: "", description: "", priority: "normal" as TicketPriority, category: "General" });
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const create = async () => {
    if (!form.subject.trim() || !form.description.trim()) { toast.error("Subject and description are required"); return; }
    setSaving(true);
    try {
      const t = await portalApi.createTicket(form);
      toast.success(`Ticket ${t.ticket_number} created`);
      setCreating(false); setForm({ subject: "", description: "", priority: "normal", category: "General" }); reload();
    } catch (e: any) { toast.error(e.message ?? "Could not create ticket"); }
    finally { setSaving(false); }
  };
  const reply = async () => {
    if (!replyTo || !msg.trim()) return;
    setSaving(true);
    try { await portalApi.replyTicket(replyTo.id, msg.trim()); toast.success("Message sent"); setReplyTo(null); setMsg(""); }
    catch (e: any) { toast.error(e.message ?? "Could not send message"); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-end"><button className={btnPrimary} onClick={() => setCreating(true)}><Plus className="h-4 w-4" />New ticket</button></div>
      {loading && !data.tickets.length ? <Loading /> : error ? <ErrorBox message={error} /> : (
        <Card className="overflow-x-auto">
          {data.tickets.length === 0 ? <Empty text="You haven't raised any support tickets" /> : (
            <table className="w-full">
              <thead><tr className="border-b"><th className={th}>Ticket</th><th className={th}>Subject</th><th className={th}>Status</th><th className={th}>Priority</th><th className={th}>Created</th><th className={th} /></tr></thead>
              <tbody>
                {data.tickets.map((t) => (
                  <tr key={t.id} className="border-b last:border-0">
                    <td className={td}>{t.ticket_number}</td>
                    <td className={cn(td, "whitespace-normal max-w-xs")}>{t.subject}</td>
                    <td className={td}><Pill tone="bg-blue-500/10 text-blue-600">{label(t.status)}</Pill></td>
                    <td className={td}>{label(t.priority)}</td>
                    <td className={td}>{fmtDateTime(t.created_at)}</td>
                    <td className={cn(td, "text-right")}><button className={btnGhost} onClick={() => setReplyTo(t)}><Send className="h-4 w-4" />Reply</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="New support ticket"
        footer={<><button className={btnGhost} onClick={() => setCreating(false)}>Cancel</button>
          <button className={btnPrimary} disabled={saving} onClick={create}>{saving ? "Submitting…" : "Submit"}</button></>}>
        <Field label="Subject"><input className={inputCls} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category"><select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Priority"><select className={inputCls} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as TicketPriority })}>{PRIORITIES.map((p) => <option key={p} value={p}>{label(p)}</option>)}</select></Field>
        </div>
        <Field label="Description"><textarea rows={5} className={cn(inputCls, "h-auto py-2")} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
      </Modal>

      <Modal open={!!replyTo} onClose={() => setReplyTo(null)} title={replyTo ? `Reply · ${replyTo.ticket_number}` : "Reply"}
        footer={<><button className={btnGhost} onClick={() => setReplyTo(null)}>Cancel</button>
          <button className={btnPrimary} disabled={saving || !msg.trim()} onClick={reply}>{saving ? "Sending…" : "Send"}</button></>}>
        <Field label="Message"><textarea rows={4} className={cn(inputCls, "h-auto py-2")} value={msg} onChange={(e) => setMsg(e.target.value)} /></Field>
      </Modal>
    </div>
  );
}
