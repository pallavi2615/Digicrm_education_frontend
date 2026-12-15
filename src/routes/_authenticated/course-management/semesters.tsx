// Semesters page — GET /semesters?course_id&academic_year_id, POST /semesters, DELETE /semesters/{id}
import { useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Plus, Layers } from "lucide-react";
import { toast } from "sonner";
import { StatCard, Modal, Field, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { CMPage, DataTable, RowActions, Filters, useLookups, useRemove, fmtD, optNum, inputCls } from "@/components/course-management/ui";
import { courseApi, type Semester } from "@/lib/course-management.api";

export const Route = defineRoute("/_authenticated/course-management/semesters")({
  head: () => ({ meta: [{ title: "Semesters — DigiCRM" }] }),
  component: SemestersPage,
});

const BLANK = { course_id: "", academic_year_id: "", name: "", semester_number: "", start_date: "", end_date: "" };

function SemestersPage() {
  const { courses, years, courseName, yearName } = useLookups();
  const [course, setCourse] = useState(""); const [year, setYear] = useState("");
  const { data, loading, error, reload } = useLoad(
    () => courseApi.semesters({ course_id: course ? Number(course) : "", academic_year_id: year ? Number(year) : "" }),
    [] as Semester[], [course, year],
  );
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const [f, setF] = useState(BLANK);
  const remove = useRemove(courseApi.deleteSemester, reload, "semester");

  async function save() {
    if (!f.course_id || !f.academic_year_id || !f.name.trim()) return toast.error("Course, academic year and name are required");
    if (f.start_date && f.end_date && f.end_date <= f.start_date) return toast.error("Semester end date must be after start date");
    setBusy(true);
    try {
      await courseApi.createSemester({
        course_id: Number(f.course_id), academic_year_id: Number(f.academic_year_id), name: f.name.trim(),
        semester_number: optNum(f.semester_number), start_date: f.start_date || null, end_date: f.end_date || null,
      });
      toast.success("Semester created"); setOpen(false); setF(BLANK); reload();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <CMPage title="Semesters" subtitle="Terms per course and academic year"
      actions={<button className={btnPrimary} onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Add semester</button>}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Filters courses={courses} years={years} course={course} year={year} setCourse={setCourse} setYear={setYear} />
        <div className="w-48"><StatCard icon={<Layers className="h-5 w-5" />} label="Semesters (this view)" value={data.length} tone="orange" /></div>
      </div>

      <DataTable head={["Semester", "Course", "Academic year", "Start", "End", ""]} empty={!data.length} loading={loading} error={error}>
        {data.map((s) => (
          <tr key={s.id} className="hover:bg-muted/30">
            <td className="px-3 py-3 text-sm font-medium">{s.name}{s.semester_number != null && <span className="text-xs text-muted-foreground"> · #{s.semester_number}</span>}</td>
            <td className="px-3 py-3 text-sm">{courseName(s.course_id)}</td>
            <td className="px-3 py-3 text-sm">{yearName(s.academic_year_id)}</td>
            <td className="px-3 py-3 text-sm">{fmtD(s.start_date)}</td>
            <td className="px-3 py-3 text-sm">{fmtD(s.end_date)}</td>
            <td className="px-3 py-3 text-sm"><RowActions onDelete={() => remove(s.id)} /></td>
          </tr>
        ))}
      </DataTable>

      <Modal open={open} onClose={() => setOpen(false)} title="Add semester"
        footer={<><button className={btnGhost} onClick={() => setOpen(false)}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button></>}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Course *"><select className={inputCls} value={f.course_id} onChange={(e) => setF({ ...f, course_id: e.target.value })}><option value="">Select</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Academic year *"><select className={inputCls} value={f.academic_year_id} onChange={(e) => setF({ ...f, academic_year_id: e.target.value })}><option value="">Select</option>{years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select></Field>
          <Field label="Name *" className="col-span-2"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Semester 1" /></Field>
          <Field label="Semester no."><input type="number" min={1} className={inputCls} value={f.semester_number} onChange={(e) => setF({ ...f, semester_number: e.target.value })} /></Field>
          <span />
          <Field label="Start date"><input type="date" className={inputCls} value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value })} /></Field>
          <Field label="End date"><input type="date" className={inputCls} value={f.end_date} onChange={(e) => setF({ ...f, end_date: e.target.value })} /></Field>
        </div>
      </Modal>
    </CMPage>
  );
}
