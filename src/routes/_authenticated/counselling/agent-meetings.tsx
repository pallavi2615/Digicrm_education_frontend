// Book a counselling meeting — /counselling/agent-meetings   (agent portal)
// Backend: GET /counselling/agent/colleges/{id}/counsellors, POST /counselling/agent/meetings?college_id=,
//          PATCH /counselling/meetings/{id}, GET /counselling/students/{id}/documents
// The backend has no "list meetings of an agent" endpoint, so meetings booked in this session are listed below the form.
import { useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { CalendarPlus, FileText, Loader2, Search, Ban, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Card, Modal, Field, Notice, Loading, Empty, ErrorBox, inputCls, btnPrimary, btnGhost, th, td } from "@/components/fintech/ui";
import { Avatar, SessionStatusBadge, useLoad, useDebounced } from "@/components/student/ui";
import { CollegePicker, useCollegePicker } from "@/components/counselling/college-picker";
import { StudentDocumentsModal } from "@/components/counselling/student-documents-modal";
import { counsellingApi, fmtDateTime, fromLocalInput, MEETING_MODES, type Counsellor, type Meeting } from "@/lib/counselling.api";
import { studentApi, type Student } from "@/lib/student-api";
import type { SessionStatus } from "@/lib/student-api";

export const Route = defineRoute("/_authenticated/counselling/agent-meetings")({
  head: () => ({ meta: [{ title: "Book Counselling — DigiCRM" }] }),
  component: AgentMeetingsPage,
});

function AgentMeetingsPage() {
  const pick = useCollegePicker();
  const counsellors = useLoad(() => (pick.ready ? counsellingApi.agentCounsellors(pick.id) : Promise.resolve([] as Counsellor[])), [] as Counsellor[], [pick.id, pick.ready]);
  const [booking, setBooking] = useState(false);
  const [booked, setBooked] = useState<Meeting[]>([]);
  const [docsFor, setDocsFor] = useState<{ id: number; name: string } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function cancel(m: Meeting) {
    if (!window.confirm(`Cancel the meeting with ${m.student_name}?`)) return;
    setBusyId(m.id);
    try {
      const r = await counsellingApi.updateMeeting(m.id, { status: "cancelled" });
      setBooked((p) => p.map((x) => (x.id === m.id ? r : x)));
      toast.success("Meeting cancelled");
    } catch (e: any) { toast.error(e.message); } finally { setBusyId(null); }
  }

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="Book counselling" subtitle="Pick a college, choose a counsellor and schedule a meeting for a student"
        actions={<><CollegePicker p={pick} /><button className={btnPrimary} disabled={!pick.ready} onClick={() => setBooking(true)}><CalendarPlus className="h-4 w-4" /> Schedule meeting</button></>} />

      {!pick.ready ? <Notice tone="info">{pick.needsTenant ? "Select a tenant, then a college." : "Select a college."}</Notice> : (
        <>
          <Card>
            <div className="px-4 py-3 border-b"><p className="text-sm font-semibold">Counsellors of this college</p></div>
            {counsellors.error && <div className="p-4"><ErrorBox message={counsellors.error} /></div>}
            {counsellors.loading ? <Loading /> : !counsellors.data.length && !counsellors.error ? <Empty text="No active counsellors for this college yet" /> : (
              <ul className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
                {counsellors.data.map((c) => (
                  <li key={c.user_id} className="rounded-xl border p-3 flex items-center gap-3">
                    <Avatar name={c.full_name} />
                    <div className="min-w-0"><p className="text-sm font-medium truncate">{c.full_name}</p><p className="text-xs text-muted-foreground truncate">{c.email}{c.phone ? ` · ${c.phone}` : ""}</p></div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <div className="px-4 py-3 border-b"><p className="text-sm font-semibold">Booked in this session</p></div>
            {!booked.length ? <Empty text="Meetings you schedule now will appear here" /> : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted/40"><tr><th className={th}>Student</th><th className={th}>Counsellor</th><th className={th}>When</th><th className={th}>Mode</th><th className={th}>Status</th><th className={th}>Action</th></tr></thead>
                  <tbody>
                    {booked.map((m) => (
                      <tr key={m.id} className="border-t">
                        <td className={td}><p className="font-medium">{m.student_name}</p><p className="text-xs text-muted-foreground">{m.phone}</p></td>
                        <td className={td}>{m.counsellor || "—"}</td>
                        <td className={td}>{fmtDateTime(m.scheduled_at)}</td>
                        <td className={td}>{m.mode}</td>
                        <td className={td}><SessionStatusBadge status={m.status as SessionStatus} /></td>
                        <td className={td}>
                          <div className="flex gap-1.5">
                            {m.student_profile_id && <button className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => setDocsFor({ id: m.student_profile_id!, name: m.student_name })}><FileText className="h-3.5 w-3.5" /> Documents</button>}
                            {m.status === "scheduled" && <button className={btnGhost + " !h-8 !px-2.5 text-xs text-red-600"} disabled={busyId === m.id} onClick={() => cancel(m)}><Ban className="h-3.5 w-3.5" /> Cancel</button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {booking && <ScheduleModal collegeId={pick.id} counsellors={counsellors.data} onClose={() => setBooking(false)} onBooked={(m) => { setBooked((p) => [m, ...p]); setBooking(false); }} onDocs={(s) => setDocsFor(s)} />}
      {docsFor && <StudentDocumentsModal studentId={docsFor.id} studentName={docsFor.name} collegeId={pick.id} onClose={() => setDocsFor(null)} />}
    </div>
  );
}

function ScheduleModal({ collegeId, counsellors, onClose, onBooked, onDocs }: {
  collegeId: number; counsellors: Counsellor[]; onClose: () => void; onBooked: (m: Meeting) => void; onDocs: (s: { id: number; name: string }) => void;
}) {
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [student, setStudent] = useState<Student | null>(null);
  const [manualId, setManualId] = useState("");
  const [counsellorId, setCounsellorId] = useState("");
  const [when, setWhen] = useState("");
  const [mode, setMode] = useState<string>("In person");
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const found = useLoad(
    () => (!student ? studentApi.listStudents({ search: search.trim() || undefined, limit: 20 }) : Promise.resolve({ students: [] as Student[], total: 0 })),
    { students: [] as Student[], total: 0 }, [search, student?.id],
  );
  const studentId = student?.id ?? (Number(manualId) > 0 ? Number(manualId) : 0);

  async function save() {
    setErr("");
    if (!studentId) return setErr("Select the student (or enter the student profile ID)");
    if (!counsellorId) return setErr("Select a counsellor");
    if (!when) return setErr("Choose the date and time");
    if (new Date(when).getTime() <= Date.now()) return setErr("The meeting time must be in the future");
    setBusy(true);
    try {
      const m = await counsellingApi.schedule(collegeId, {
        student_profile_id: studentId, counsellor_user_id: Number(counsellorId), scheduled_at: fromLocalInput(when), mode,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      toast.success("Counselling meeting scheduled");
      onBooked(m);
    } catch (e: any) { setErr(e?.message ?? "Could not schedule the meeting"); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title="Schedule counselling meeting" width="max-w-xl"
      footer={<><button className={btnGhost} disabled={busy} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarPlus className="h-4 w-4" />}Schedule</button></>}>
      {err && <ErrorBox message={err} />}

      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">Student *</span>
        {student ? (
          <div className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3">
            <Avatar name={student.name} />
            <div className="min-w-0 flex-1"><p className="text-sm font-medium leading-tight">{student.name}</p><p className="text-xs text-muted-foreground truncate">{student.student_number} · {student.phone}</p></div>
            <button type="button" className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => onDocs({ id: student.id, name: student.name })}><FileText className="h-3.5 w-3.5" /> Documents</button>
            <button type="button" className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => setStudent(null)}><X className="h-3.5 w-3.5" /> Change</button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input className={inputCls + " !pl-9"} autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, phone or email" />
            </div>
            <div className="max-h-44 overflow-y-auto rounded-lg border divide-y">
              {found.loading && !found.data.students.length && <p className="p-3 text-xs text-muted-foreground">Loading students…</p>}
              {found.error && <p className="p-3 text-xs text-muted-foreground">Student search is not available for your account. Enter the student profile ID below.</p>}
              {!found.loading && !found.error && !found.data.students.length && <p className="p-3 text-xs text-muted-foreground">No student found.</p>}
              {found.data.students.map((s) => (
                <button key={s.id} type="button" onClick={() => setStudent(s)} className="w-full text-left px-3 py-2 hover:bg-muted/50 flex items-center gap-3">
                  <Avatar name={s.name} size="h-7 w-7" />
                  <span className="min-w-0 flex-1"><span className="block text-sm leading-tight truncate">{s.name}</span><span className="block text-xs text-muted-foreground truncate">{s.phone}{s.email ? ` · ${s.email}` : ""}</span></span>
                </button>
              ))}
            </div>
            <Field label="…or student profile ID"><input className={inputCls} type="number" min={1} value={manualId} onChange={(e) => setManualId(e.target.value)} placeholder="e.g. 12" /></Field>
          </div>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Counsellor *" className="sm:col-span-2">
          <select className={inputCls} value={counsellorId} onChange={(e) => setCounsellorId(e.target.value)}>
            <option value="">Select a counsellor</option>
            {counsellors.map((c) => <option key={c.user_id} value={c.user_id}>{c.full_name} ({c.email})</option>)}
          </select>
          {!counsellors.length && <p className="text-xs text-orange-600 mt-1">This college has no active counsellors yet.</p>}
        </Field>
        <Field label="Date & time *"><input className={inputCls} type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
        <Field label="Mode"><select className={inputCls} value={mode} onChange={(e) => setMode(e.target.value)}>{MEETING_MODES.map((m) => <option key={m}>{m}</option>)}</select></Field>
        <Field label="Notes" className="sm:col-span-2"><textarea rows={2} className={inputCls + " !h-auto py-2"} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional — what the student wants to discuss" /></Field>
      </div>
    </Modal>
  );
}
