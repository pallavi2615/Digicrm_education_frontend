// Dialogs for seat matrices: create / edit and allocate / release.
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, ErrorBox, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import {
  collegeSeatApi as api, SEAT_CATEGORIES, SEAT_GENDERS, SEAT_QUOTAS,
  type Option, type SeatAction, type SeatMatrix,
} from "@/lib/college-seat.api";

const isInt = (v: string) => v.trim() !== "" && Number.isInteger(Number(v)) && Number(v) >= 0;

/** Dropdown when the lookup worked, plain ID input otherwise. */
function IdPicker({ label, value, onChange, options, disabled }: { label: string; value: string; onChange: (v: string) => void; options: Option[]; disabled?: boolean }) {
  return (
    <Field label={label}>
      {options.length ? (
        <select className={inputCls} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
          <option value="">Select</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      ) : (
        <input className={inputCls} inputMode="numeric" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} placeholder="ID" />
      )}
    </Field>
  );
}

/** Free text with suggestions (the backend accepts any string). */
function Combo({ label, value, onChange, list, id }: { label: string; value: string; onChange: (v: string) => void; list: string[]; id: string }) {
  return (
    <Field label={label}>
      <input className={inputCls} list={id} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" />
      <datalist id={id}>{list.map((x) => <option key={x} value={x} />)}</datalist>
    </Field>
  );
}

// ───────── create / edit ─────────
export function SeatMatrixModal({ collegeId, matrix, sessions, programs, defaults, onClose, onSaved }: {
  collegeId: number; matrix: SeatMatrix | null; sessions: Option[]; programs: Option[];
  defaults?: { session?: string; program?: string }; onClose: () => void; onSaved: () => void;
}) {
  const isNew = !matrix;
  const [f, setF] = useState({
    academic_session_id: matrix ? String(matrix.academic_session_id) : defaults?.session ?? "",
    program_id: matrix ? String(matrix.program_id) : defaults?.program ?? "",
    category: matrix?.category ?? "General", quota: matrix?.quota ?? "All India", gender: matrix?.gender ?? "Male",
    total_seats: matrix ? String(matrix.total_seats) : "", reserved_seats: matrix ? String(matrix.reserved_seats) : "0",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  async function save() {
    setErr("");
    if (isNew) {
      if (!f.academic_session_id || !Number(f.academic_session_id)) return setErr("Select the academic session");
      if (!f.program_id || !Number(f.program_id)) return setErr("Select the program");
    }
    if (!f.category.trim() || !f.quota.trim() || !f.gender.trim()) return setErr("Category, quota and gender are required");
    if (!isInt(f.total_seats)) return setErr("Total seats must be a whole number (0 or more)");
    if (!isInt(f.reserved_seats)) return setErr("Reserved seats must be a whole number (0 or more)");
    const total = Number(f.total_seats), reserved = Number(f.reserved_seats), allocated = matrix?.allocated_seats ?? 0;
    if (reserved + allocated > total) return setErr(`Reserved (${reserved}) + allocated (${allocated}) cannot exceed total seats (${total})`);

    setBusy(true);
    try {
      const common = { category: f.category.trim(), quota: f.quota.trim(), gender: f.gender.trim(), total_seats: total, reserved_seats: reserved };
      if (isNew) {
        await api.create({ college_id: collegeId, academic_session_id: Number(f.academic_session_id), program_id: Number(f.program_id), ...common });
        toast.success("Seat matrix created");
      } else {
        await api.update(matrix!.id, common);
        toast.success("Seat matrix updated");
      }
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title={isNew ? "Add seat matrix" : `Edit seat matrix #${matrix!.id}`}
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{isNew ? "Create" : "Save changes"}</button></>}>
      {err && <ErrorBox message={err} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <IdPicker label="Academic session *" value={f.academic_session_id} onChange={set("academic_session_id")} options={sessions} disabled={!isNew} />
        <IdPicker label="Program *" value={f.program_id} onChange={set("program_id")} options={programs} disabled={!isNew} />
      </div>
      {!isNew && <p className="text-xs text-muted-foreground -mt-2">Session and program cannot be changed. Create a new matrix for a different one.</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Combo id="seat-cat" label="Category *" value={f.category} onChange={set("category")} list={SEAT_CATEGORIES} />
        <Combo id="seat-quota" label="Quota *" value={f.quota} onChange={set("quota")} list={SEAT_QUOTAS} />
        <Combo id="seat-gender" label="Gender *" value={f.gender} onChange={set("gender")} list={SEAT_GENDERS} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Total seats *"><input type="number" min={0} className={inputCls} value={f.total_seats} onChange={(e) => set("total_seats")(e.target.value)} /></Field>
        <Field label="Reserved seats"><input type="number" min={0} className={inputCls} value={f.reserved_seats} onChange={(e) => set("reserved_seats")(e.target.value)} /></Field>
        <Field label="Allocated seats"><input className={inputCls} value={matrix?.allocated_seats ?? 0} disabled readOnly /></Field>
      </div>
      <p className="text-xs text-muted-foreground">Available = total − reserved − allocated. Allocated seats change only through Allocate / Release. Each session + program + category + quota + gender combination can exist once.</p>
    </Modal>
  );
}

// ───────── allocate / release ─────────
export function AllocationModal({ matrix, onClose, onSaved }: { matrix: SeatMatrix; onClose: () => void; onSaved: () => void }) {
  const [action, setAction] = useState<SeatAction>("allocate");
  const [seats, setSeats] = useState("1");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const max = action === "allocate" ? matrix.available_seats : matrix.allocated_seats;
  const n = Number(seats);
  const after = action === "allocate" ? matrix.allocated_seats + (n || 0) : matrix.allocated_seats - (n || 0);

  async function save() {
    setErr("");
    if (!Number.isInteger(n) || n <= 0) return setErr("Enter the number of seats (1 or more)");
    if (n > max) return setErr(action === "allocate" ? `Only ${max} seats are available` : `Only ${max} seats are allocated, so you cannot release ${n}`);
    setBusy(true);
    try {
      const res = await api.allocation(matrix.id, action, n);
      toast.success(`${res.message} (${res.seats_processed})`);
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  const stat = (k: string, v: number, tone = "") => <div className="rounded-lg bg-muted/50 p-2.5 text-center"><p className="text-xs text-muted-foreground">{k}</p><p className={"text-lg font-semibold " + tone}>{v}</p></div>;
  return (
    <Modal open onClose={onClose} title={`Seats · ${matrix.category} / ${matrix.quota} / ${matrix.gender}`}
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy || max === 0} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{action === "allocate" ? "Allocate seats" : "Release seats"}</button></>}>
      {err && <ErrorBox message={err} />}
      <div className="grid grid-cols-4 gap-2">
        {stat("Total", matrix.total_seats)}{stat("Reserved", matrix.reserved_seats)}{stat("Allocated", matrix.allocated_seats)}{stat("Available", matrix.available_seats, "text-emerald-600")}
      </div>
      <div className="inline-flex rounded-lg border p-0.5 text-sm">
        {(["allocate", "release"] as const).map((a) => (
          <button key={a} type="button" onClick={() => { setAction(a); setErr(""); }} className={"rounded-md px-4 py-1 capitalize " + (action === a ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>{a}</button>
        ))}
      </div>
      <Field label={`Number of seats * (max ${max})`}>
        <input type="number" min={1} max={max} className={inputCls} value={seats} onChange={(e) => setSeats(e.target.value)} />
      </Field>
      {n > 0 && Number.isInteger(n) && n <= max && <p className="text-xs text-muted-foreground">Allocated will become <b className="text-foreground">{after}</b>, available <b className="text-foreground">{matrix.available_seats + (action === "allocate" ? -n : n)}</b>.</p>}
      {max === 0 && <p className="text-xs text-orange-600">{action === "allocate" ? "No seats are available to allocate." : "No seats are allocated, nothing to release."}</p>}
    </Modal>
  );
}
