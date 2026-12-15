// Seats page — GET /seats?course_id&academic_year_id, POST /seats, DELETE /seats/{id}
import { useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Plus, Armchair, Users, ListOrdered, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { StatCard, Modal, Field, Pill, ErrorBox, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { CMPage, DataTable, RowActions, Filters, useLookups, useRemove, num, optNum, inputCls } from "@/components/course-management/ui";
import { courseApi, type Seat } from "@/lib/course-management.api";

export const Route = defineRoute("/_authenticated/course-management/seats")({
  head: () => ({ meta: [{ title: "Seat Management — DigiCRM" }] }),
  component: SeatsPage,
});

const BLANK = { course_id: "", branch_id: "", academic_year_id: "", intake_capacity: "", reserved_seats: "0", filled_seats: "0", waitlist_count: "0", is_active: true };

function SeatsPage() {
  const { courses, years, courseName, yearName } = useLookups();
  const [course, setCourse] = useState(""); const [year, setYear] = useState("");
  const { data, loading, error, reload } = useLoad(
    () => courseApi.seats({ course_id: course ? Number(course) : "", academic_year_id: year ? Number(year) : "" }),
    [] as Seat[], [course, year],
  );
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const [f, setF] = useState(BLANK);
  const remove = useRemove(courseApi.deleteSeat, reload, "seat plan");

  const over = num(f.reserved_seats) + num(f.filled_seats) > num(f.intake_capacity);
  const sum = (k: "intake_capacity" | "available_seats" | "filled_seats" | "waitlist_count") => data.reduce((a, s) => a + s[k], 0);

  async function save() {
    if (!f.course_id) return toast.error("Select a course");
    if (num(f.intake_capacity) <= 0) return toast.error("Enter the intake capacity");
    if (over) return toast.error("Reserved seats + filled seats cannot exceed intake capacity");
    setBusy(true);
    try {
      await courseApi.createSeat({
        course_id: Number(f.course_id), branch_id: optNum(f.branch_id), academic_year_id: optNum(f.academic_year_id),
        intake_capacity: num(f.intake_capacity), reserved_seats: num(f.reserved_seats), filled_seats: num(f.filled_seats),
        waitlist_count: num(f.waitlist_count), is_active: f.is_active,
      });
      toast.success("Seat plan created"); setOpen(false); setF(BLANK); reload();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  const n = (k: keyof typeof BLANK, label: string) => (
    <Field label={label}><input type="number" min={0} className={inputCls} value={String(f[k])} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
  );

  return (
    <CMPage title="Seat Management" subtitle="Intake capacity, reservations and waitlist per course"
      actions={<button className={btnPrimary} onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Add seat plan</button>}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<Armchair className="h-5 w-5" />} label="Total intake" value={sum("intake_capacity")} hint={`${data.length} seat plans`} tone="orange" />
        <StatCard icon={<Users className="h-5 w-5" />} label="Filled" value={sum("filled_seats")} tone="blue" />
        <StatCard icon={<CheckCircle2 className="h-5 w-5" />} label="Available" value={sum("available_seats")} tone="green" />
        <StatCard icon={<ListOrdered className="h-5 w-5" />} label="Waitlist" value={sum("waitlist_count")} tone="purple" />
      </div>

      <Filters courses={courses} years={years} course={course} year={year} setCourse={setCourse} setYear={setYear} />

      <DataTable head={["Course", "Academic year", "Branch", "Intake", "Reserved", "Filled", "Available", "Waitlist", "Status", ""]} empty={!data.length} loading={loading} error={error}>
        {data.map((s) => (
          <tr key={s.id} className="hover:bg-muted/30">
            <td className="px-3 py-3 text-sm font-medium">{courseName(s.course_id)}</td>
            <td className="px-3 py-3 text-sm">{yearName(s.academic_year_id)}</td>
            <td className="px-3 py-3 text-sm">{s.branch_id ? `#${s.branch_id}` : "All"}</td>
            <td className="px-3 py-3 text-sm">{s.intake_capacity}</td>
            <td className="px-3 py-3 text-sm">{s.reserved_seats}</td>
            <td className="px-3 py-3 text-sm">{s.filled_seats}</td>
            <td className="px-3 py-3 text-sm"><Pill tone={s.available_seats === 0 ? "bg-red-500/10 text-red-600" : "bg-emerald-500/10 text-emerald-600"}>{s.available_seats}</Pill></td>
            <td className="px-3 py-3 text-sm">{s.waitlist_count}</td>
            <td className="px-3 py-3 text-sm">{s.is_active ? <Pill tone="bg-emerald-500/10 text-emerald-600">Active</Pill> : <Pill tone="bg-amber-500/10 text-amber-600">Inactive</Pill>}</td>
            <td className="px-3 py-3 text-sm"><RowActions onDelete={() => remove(s.id)} /></td>
          </tr>
        ))}
      </DataTable>

      <Modal open={open} onClose={() => setOpen(false)} title="Add seat plan"
        footer={<><button className={btnGhost} onClick={() => setOpen(false)}>Cancel</button><button className={btnPrimary} disabled={busy || over} onClick={save}>{busy ? "Saving…" : "Save"}</button></>}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Course *"><select className={inputCls} value={f.course_id} onChange={(e) => setF({ ...f, course_id: e.target.value })}><option value="">Select</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Academic year"><select className={inputCls} value={f.academic_year_id} onChange={(e) => setF({ ...f, academic_year_id: e.target.value })}><option value="">None</option>{years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select></Field>
          <Field label="Branch ID (optional)"><input type="number" min={1} className={inputCls} value={f.branch_id} onChange={(e) => setF({ ...f, branch_id: e.target.value })} /></Field>
          {n("intake_capacity", "Intake capacity *")}
          {n("reserved_seats", "Reserved seats")}
          {n("filled_seats", "Filled seats")}
          {n("waitlist_count", "Waitlist count")}
        </div>
        {over && <ErrorBox message="Reserved seats + filled seats cannot exceed intake capacity" />}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} />Active</label>
      </Modal>
    </CMPage>
  );
}
