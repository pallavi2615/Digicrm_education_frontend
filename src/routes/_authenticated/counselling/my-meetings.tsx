// My counselling meetings — /counselling/my-meetings   (counsellor account)
// Backend: GET /counselling/counsellor/meetings?status=, PATCH /counselling/meetings/{id}, GET /counselling/students/{id}/documents
import { useMemo, useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { CalendarCheck, CheckCircle2, Clock, FileText, Loader2, Pencil, Phone } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, StatCard, Card, Tabs, Modal, Field, Loading, Empty, ErrorBox, inputCls, btnPrimary, btnGhost, th, td } from "@/components/fintech/ui";
import { Avatar, SessionStatusBadge, useLoad } from "@/components/student/ui";
import { StudentDocumentsModal } from "@/components/counselling/student-documents-modal";
import { counsellingApi, fmtDateTime, fromLocalInput, toLocalInput, MEETING_MODES, MEETING_STATUSES, type Meeting } from "@/lib/counselling.api";
import type { SessionStatus } from "@/lib/student-api";
import { label } from "@/components/college/application-utils";

export const Route = defineRoute("/_authenticated/counselling/my-meetings")({
  head: () => ({ meta: [{ title: "My Meetings — DigiCRM" }] }),
  component: MyMeetingsPage,
});

type Tab = "all" | (typeof MEETING_STATUSES)[number];

function MyMeetingsPage() {
  const [tab, setTab] = useState<Tab>("scheduled");
  const all = useLoad(() => counsellingApi.myMeetings(), [] as Meeting[]);      // one load; tabs filter locally so the counts stay right
  const [edit, setEdit] = useState<Meeting | null>(null);
  const [docsFor, setDocsFor] = useState<{ id: number; name: string } | null>(null);

  const count = (s: string) => all.data.filter((m) => m.status === s).length;
  const rows = useMemo(() => (tab === "all" ? all.data : all.data.filter((m) => m.status === tab)), [all.data, tab]);
  const tabs = [{ key: "all" as Tab, label: `All (${all.data.length})` }, ...MEETING_STATUSES.map((s) => ({ key: s as Tab, label: `${label(s)} (${count(s)})` }))];
  const today = all.data.filter((m) => m.status === "scheduled" && new Date(m.scheduled_at).toDateString() === new Date().toDateString()).length;

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="My meetings" subtitle="Counselling meetings booked with you" actions={<button className={btnGhost} onClick={all.reload} disabled={all.loading}>{all.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Refresh"}</button>} />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard icon={<Clock className="h-5 w-5" />} label="Scheduled" value={count("scheduled")} tone="blue" />
        <StatCard icon={<CalendarCheck className="h-5 w-5" />} label="Today" value={today} tone="amber" />
        <StatCard icon={<CheckCircle2 className="h-5 w-5" />} label="Completed" value={count("completed")} tone="green" />
      </div>

      <Card>
        <div className="px-4 pt-2 overflow-x-auto"><Tabs tabs={tabs} value={tab} onChange={setTab} /></div>
        {all.error && <div className="p-4"><ErrorBox message={all.error} /></div>}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/40"><tr><th className={th}>Student</th><th className={th}>Course</th><th className={th}>When</th><th className={th}>Mode</th><th className={th}>Status</th><th className={th}>Action</th></tr></thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id} className="border-t hover:bg-muted/40 align-top">
                  <td className={td}>
                    <div className="flex items-center gap-3"><Avatar name={m.student_name} />
                      <div><p className="font-medium leading-tight">{m.student_name}</p><p className="text-xs text-muted-foreground inline-flex items-center gap-1"><Phone className="h-3 w-3" />{m.phone || "—"}</p></div>
                    </div>
                  </td>
                  <td className={td}>{m.course || "—"}</td>
                  <td className={td}>{fmtDateTime(m.scheduled_at)}</td>
                  <td className={td}>{m.mode}</td>
                  <td className={td}><SessionStatusBadge status={m.status as SessionStatus} />{m.outcome && <p className="text-xs text-muted-foreground mt-1 whitespace-normal max-w-[220px]">{m.outcome}</p>}</td>
                  <td className={td}>
                    <div className="flex gap-1.5">
                      <button className={btnPrimary + " !h-8 !px-3 text-xs"} onClick={() => setEdit(m)}><Pencil className="h-3.5 w-3.5" /> Update</button>
                      {m.student_profile_id && <button className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => setDocsFor({ id: m.student_profile_id!, name: m.student_name })}><FileText className="h-3.5 w-3.5" /> Documents</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {all.loading && !all.data.length && <Loading />}
          {!all.loading && !rows.length && !all.error && <Empty text={tab === "all" ? "No meetings booked with you yet" : "No meetings in this status"} />}
        </div>
      </Card>

      {edit && <UpdateModal meeting={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); all.reload(); }} />}
      {docsFor && <StudentDocumentsModal studentId={docsFor.id} studentName={docsFor.name} onClose={() => setDocsFor(null)} />}
    </div>
  );
}

function UpdateModal({ meeting, onClose, onSaved }: { meeting: Meeting; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState<string>(meeting.status);
  const [outcome, setOutcome] = useState(meeting.outcome ?? "");
  const [notes, setNotes] = useState(meeting.notes ?? "");
  const [when, setWhen] = useState(toLocalInput(meeting.scheduled_at));
  const [mode, setMode] = useState(meeting.mode);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setErr("");
    if (status === "completed" && !outcome.trim()) return setErr("Add the outcome to complete a meeting");
    const body: Record<string, string> = {};
    if (status !== meeting.status) body.status = status;
    if (outcome.trim() !== (meeting.outcome ?? "")) body.outcome = outcome.trim();
    if (notes.trim() !== (meeting.notes ?? "")) body.notes = notes.trim();
    if (mode !== meeting.mode) body.mode = mode;
    if (when && fromLocalInput(when) !== new Date(meeting.scheduled_at).toISOString()) body.scheduled_at = fromLocalInput(when);
    if (!Object.keys(body).length) return onClose();
    setBusy(true);
    try { await counsellingApi.updateMeeting(meeting.id, body); toast.success("Meeting updated"); onSaved(); }
    catch (e: any) { setErr(e?.message ?? "Could not update the meeting"); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title={`Update · ${meeting.student_name}`}
      footer={<><button className={btnGhost} disabled={busy} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save</button></>}>
      {err && <ErrorBox message={err} />}
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Status"><select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>{MEETING_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
        <Field label="Mode"><select className={inputCls} value={mode} onChange={(e) => setMode(e.target.value)}>{MEETING_MODES.map((m) => <option key={m}>{m}</option>)}</select></Field>
        <Field label="Date & time (reschedule)" className="sm:col-span-2"><input className={inputCls} type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
        <Field label={status === "completed" ? "Outcome *" : "Outcome"} className="sm:col-span-2"><textarea rows={2} className={inputCls + " !h-auto py-2"} value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="What was decided / next step" /></Field>
        <Field label="Notes" className="sm:col-span-2"><textarea rows={2} className={inputCls + " !h-auto py-2"} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}
