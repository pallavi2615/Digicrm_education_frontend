// Intakes tab (dashboard-style).  /college/intakes (+ /{id}, /{id}/status)
import { useMemo, useState } from "react";
import { Armchair, Bookmark, CheckCircle2, GraduationCap, Loader2, Pencil, Plus, Power, Save, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, Notice, ErrorBox, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { intakeApi, programApi, sessionApi, type AcademicSession, type Intake, type Program } from "@/lib/college.api";
import { Avatar, DataTable, IconAction, KpiCard, PANEL, Pill, SectionTitle, StatusPill, primaryBtn, selectCls, type Col } from "@/components/college/dash-ui";

export function IntakePanel({ collegeId }: { collegeId: number }) {
  const intakes = useLoad(() => intakeApi.list({ college_id: collegeId }), [] as Intake[], [collegeId]);
  const sessions = useLoad(() => sessionApi.list({ college_id: collegeId }), [] as AcademicSession[], [collegeId]);
  const programs = useLoad(() => programApi.list({ college_id: collegeId }), [] as Program[], [collegeId]);
  const sessionName = useMemo(() => new Map(sessions.data.map((s) => [s.id, s.session_name])), [sessions.data]);
  const program = useMemo(() => new Map(programs.data.map((p) => [p.id, p])), [programs.data]);

  const [sessionId, setSessionId] = useState("");
  const [programId, setProgramId] = useState("");
  const [status, setStatus] = useState<"" | "true" | "false">("");
  const [seats, setSeats] = useState<"" | "open" | "full">("");
  const [form, setForm] = useState<{ intake: Intake | null } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const data = intakes.data;
  const kpi = useMemo(() => ({
    capacity: data.reduce((n, i) => n + i.intake_capacity, 0),
    filled: data.reduce((n, i) => n + i.filled_seats, 0),
    reserved: data.reduce((n, i) => n + i.reserved_seats, 0),
    available: data.reduce((n, i) => n + i.available_seats, 0),
  }), [data]);
  const rows = useMemo(() => data.filter((i) =>
    (!sessionId || i.academic_session_id === Number(sessionId)) &&
    (!programId || i.program_id === Number(programId)) &&
    (status === "" || i.is_active === (status === "true")) &&
    (!seats || (seats === "open" ? i.available_seats > 0 : i.available_seats <= 0))), [data, sessionId, programId, status, seats]);

  const canCreate = sessions.data.some((s) => s.is_active) && programs.data.some((p) => p.is_active);

  async function run(i: Intake, fn: () => Promise<unknown>, msg: string) {
    setBusyId(i.id);
    try { await fn(); toast.success(msg); intakes.reload(); } catch (e: any) { toast.error(e.message); } finally { setBusyId(null); }
  }

  const cols: Col<Intake>[] = [
    { key: "program", label: "Program", render: (i) => {
      const p = program.get(i.program_id); const name = p?.program_name ?? `Program #${i.program_id}`;
      return (
        <div className="flex items-center gap-3 min-w-0">
          <Avatar name={name} />
          <div className="min-w-0"><p className="font-medium truncate">{name}</p><p className="text-xs text-muted-foreground">{[p?.program_type, i.intake_code].filter(Boolean).join(" · ") || "—"}</p></div>
        </div>);
    } },
    { key: "session", label: "Session", render: (i) => <Pill tone="blue">{sessionName.get(i.academic_session_id) ?? `#${i.academic_session_id}`}</Pill> },
    { key: "cap", label: "Capacity", render: (i) => <span className="font-medium">{i.intake_capacity}</span> },
    { key: "res", label: "Reserved", render: (i) => i.reserved_seats },
    { key: "fil", label: "Filled", render: (i) => i.filled_seats },
    { key: "avail", label: "Availability", render: (i) => {
      const used = i.intake_capacity ? Math.min(100, Math.round(((i.filled_seats + i.reserved_seats) / i.intake_capacity) * 100)) : 0;
      return (
        <div className="min-w-36">
          <div className="flex items-center gap-2">
            <span className={"font-semibold " + (i.available_seats <= 0 ? "text-red-500" : "")}>{i.available_seats}</span>
            <span className="text-xs text-muted-foreground">seats left</span>
            {i.available_seats <= 0 && <Pill tone="red">Full</Pill>}
          </div>
          <div className="h-1.5 rounded-full bg-muted mt-1.5"><div className={"h-1.5 rounded-full " + (used >= 100 ? "bg-red-500" : used >= 80 ? "bg-amber-500" : "bg-blue-500")} style={{ width: `${used}%` }} /></div>
        </div>);
    } },
    { key: "status", label: "Status", render: (i) => <StatusPill on={i.is_active} /> },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Total Seats" value={kpi.capacity} icon={Armchair} tone="blue" hint={`${data.length} intake${data.length === 1 ? "" : "s"}`} />
        <KpiCard title="Filled" value={kpi.filled} icon={Users} tone="green" hint={kpi.capacity ? `${((kpi.filled / kpi.capacity) * 100).toFixed(1)}% of capacity` : undefined} />
        <KpiCard title="Reserved" value={kpi.reserved} icon={Bookmark} tone="orange" />
        <KpiCard title="Available" value={kpi.available} icon={CheckCircle2} tone="cyan" />
      </div>

      <div className={`${PANEL} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center gap-3">
          <SectionTitle icon={GraduationCap} title="Intakes" subtitle={`(${rows.length})`} tone="purple" />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <select className={selectCls} value={sessionId} onChange={(e) => setSessionId(e.target.value)} aria-label="Session">
              <option value="">All sessions</option>{sessions.data.map((s) => <option key={s.id} value={s.id}>{s.session_name}</option>)}
            </select>
            <select className={selectCls + " max-w-52"} value={programId} onChange={(e) => setProgramId(e.target.value)} aria-label="Program">
              <option value="">All programs</option>{programs.data.map((p) => <option key={p.id} value={p.id}>{p.program_name}</option>)}
            </select>
            <select className={selectCls} value={seats} onChange={(e) => setSeats(e.target.value as any)} aria-label="Seats">
              <option value="">All seats</option><option value="open">Seats available</option><option value="full">Full</option>
            </select>
            <select className={selectCls} value={status} onChange={(e) => setStatus(e.target.value as any)} aria-label="Status">
              <option value="">Active & inactive</option><option value="true">Active</option><option value="false">Inactive</option>
            </select>
            <button className={primaryBtn} disabled={!canCreate || sessions.loading || programs.loading} onClick={() => setForm({ intake: null })}><Plus className="h-4 w-4" />Create Intake</button>
          </div>
        </div>

        {!sessions.loading && !programs.loading && !canCreate && (
          <Notice tone="info">An intake needs an active academic session and an active program. Create them first (Sessions tab, Programs page).</Notice>
        )}

        <DataTable
          rows={rows} cols={cols} loading={intakes.loading} error={intakes.error}
          empty={data.length ? "No intakes match these filters" : "No intakes yet — create the first one"}
          actions={(i) => {
            const busy = busyId === i.id;
            return <>
              {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground self-center" />}
              <IconAction title={i.is_active ? "Deactivate" : "Activate"} disabled={busy} onClick={() => run(i, () => intakeApi.setStatus(i.id, !i.is_active), i.is_active ? "Intake deactivated" : "Intake activated")}>
                <Power className={"h-4 w-4 " + (i.is_active ? "text-red-500" : "text-emerald-500")} />
              </IconAction>
              <IconAction title="Edit" disabled={busy} onClick={() => setForm({ intake: i })}><Pencil className="h-4 w-4" /></IconAction>
              <IconAction title="Delete" disabled={busy} onClick={() => window.confirm("Delete this intake? This cannot be undone.") && run(i, () => intakeApi.remove(i.id), "Intake deleted")}><Trash2 className="h-4 w-4 text-red-500" /></IconAction>
            </>;
          }}
        />
      </div>

      {form && (
        <IntakeFormModal
          collegeId={collegeId} intake={form.intake} sessions={sessions.data} programs={programs.data}
          defaultSession={sessionId} defaultProgram={programId}
          onClose={() => setForm(null)} onSaved={() => { setForm(null); intakes.reload(); }}
        />
      )}
    </div>
  );
}

function IntakeFormModal({ collegeId, intake, sessions, programs, defaultSession, defaultProgram, onSaved, onClose }: {
  collegeId: number; intake: Intake | null; sessions: AcademicSession[]; programs: Program[];
  defaultSession: string; defaultProgram: string; onSaved: () => void; onClose: () => void;
}) {
  const isNew = !intake;
  const [f, setF] = useState({
    academic_session_id: intake ? String(intake.academic_session_id) : defaultSession,
    program_id: intake ? String(intake.program_id) : defaultProgram,
    intake_code: intake?.intake_code ?? "",
    intake_capacity: intake ? String(intake.intake_capacity) : "",
    reserved_seats: intake ? String(intake.reserved_seats) : "0",
    filled_seats: intake ? String(intake.filled_seats) : "0",
    is_active: intake?.is_active ?? true,
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const on = (k: keyof typeof f) => (e: React.ChangeEvent<any>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const cap = Number(f.intake_capacity) || 0, res = Number(f.reserved_seats) || 0, fil = Number(f.filled_seats) || 0;
  const available = cap - res - fil;
  const isInt = (v: string) => v.trim() !== "" && Number.isInteger(Number(v)) && Number(v) >= 0;

  function validate() {
    if (isNew && !f.academic_session_id) return "Select an academic session";
    if (isNew && !f.program_id) return "Select a program";
    if (!isInt(f.intake_capacity)) return "Capacity must be a whole number, 0 or more";
    if (!isInt(f.reserved_seats) || !isInt(f.filled_seats)) return "Reserved and filled seats must be whole numbers, 0 or more";
    if (res + fil > cap) return "Reserved seats + filled seats cannot exceed capacity";
    return "";
  }
  async function save() {
    const problem = validate(); setErr(problem); if (problem) return;
    setBusy(true);
    try {
      const body = { intake_code: f.intake_code.trim() || null, intake_capacity: cap, reserved_seats: res, filled_seats: fil };
      if (isNew) await intakeApi.create({ ...body, college_id: collegeId, academic_session_id: Number(f.academic_session_id), program_id: Number(f.program_id), is_active: f.is_active });
      else await intakeApi.update(intake!.id, body);
      toast.success(isNew ? "Intake created" : "Intake updated");
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  const sName = sessions.find((s) => s.id === intake?.academic_session_id)?.session_name;
  const pName = programs.find((p) => p.id === intake?.program_id)?.program_name;
  return (
    <Modal open onClose={onClose} width="max-w-xl" title={isNew ? "Add intake" : "Edit intake"}
      footer={<>
        <button className={btnGhost} disabled={busy} onClick={onClose}>Cancel</button>
        <button className={btnPrimary} disabled={busy} onClick={save}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{isNew ? "Create intake" : "Save changes"}</button>
      </>}>
      {err && <ErrorBox message={err} />}
      <div className="grid gap-4 sm:grid-cols-2">
        {isNew ? (<>
          <Field label="Academic session *">
            <select className={inputCls} value={f.academic_session_id} onChange={on("academic_session_id")}>
              <option value="">Select a session</option>
              {sessions.filter((s) => s.is_active).map((s) => <option key={s.id} value={s.id}>{s.session_name}</option>)}
            </select>
          </Field>
          <Field label="Program *">
            <select className={inputCls} value={f.program_id} onChange={on("program_id")}>
              <option value="">Select a program</option>
              {programs.filter((p) => p.is_active).map((p) => <option key={p.id} value={p.id}>{p.program_name}{p.program_code ? ` (${p.program_code})` : ""}</option>)}
            </select>
          </Field>
        </>) : (
          <div className="sm:col-span-2 text-sm text-muted-foreground">{sName ?? `Session #${intake!.academic_session_id}`} · {pName ?? `Program #${intake!.program_id}`}</div>
        )}
        <Field label="Intake code" className="sm:col-span-2"><input className={inputCls} maxLength={100} value={f.intake_code} onChange={on("intake_code")} placeholder="Optional, e.g. CSE-2026-A" /></Field>
        <Field label="Capacity *"><input type="number" min={0} step={1} className={inputCls} value={f.intake_capacity} onChange={on("intake_capacity")} /></Field>
        <Field label="Reserved seats"><input type="number" min={0} step={1} className={inputCls} value={f.reserved_seats} onChange={on("reserved_seats")} /></Field>
        <Field label="Filled seats"><input type="number" min={0} step={1} className={inputCls} value={f.filled_seats} onChange={on("filled_seats")} /></Field>
        <div className="flex flex-col justify-end text-sm pb-1">
          <span className="text-xs text-muted-foreground">Available seats</span>
          <span className={"text-lg font-semibold " + (available < 0 ? "text-red-600" : "")}>{available}</span>
        </div>
        {isNew && <label className="sm:col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={f.is_active} onChange={(e) => setF((p) => ({ ...p, is_active: e.target.checked }))} />Active</label>}
      </div>
    </Modal>
  );
}
