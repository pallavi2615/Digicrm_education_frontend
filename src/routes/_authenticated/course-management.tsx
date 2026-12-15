// Courses page — GET/POST /courses, PATCH/DELETE /courses/{id}
import { useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Plus, BookOpen, IndianRupee } from "lucide-react";
import { toast } from "sonner";
import { StatCard, Modal, Field, Pill, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { CMPage, DataTable, RowActions, useRemove, inputCls } from "@/components/course-management/ui";
import { courseApi, type Course } from "@/lib/course-management.api";

export const Route = defineRoute("/_authenticated/course-management")({
  head: () => ({ meta: [{ title: "Courses — DigiCRM" }] }),
  component: CoursesPage,
});

const EMPTY = { name: "", code: "", fee: "", mode: "Offline", duration_months: "", description: "" };

function CoursesPage() {
  const { data, loading, error, reload } = useLoad(() => courseApi.courses(), [] as Course[]);
  const [editing, setEditing] = useState<Course | "new" | null>(null);
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const remove = useRemove(courseApi.deleteCourse, reload, "course");

  const open = (c: Course | "new") => {
    setF(c === "new" ? EMPTY : { name: c.name, code: c.code ?? "", fee: c.fee?.toString() ?? "", mode: c.mode ?? "Offline", duration_months: c.duration_months?.toString() ?? "", description: c.description ?? "" });
    setEditing(c);
  };
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<any>) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function save() {
    if (!f.name.trim()) return toast.error("Course name is required");
    const body: Partial<Course> = {
      name: f.name.trim(), mode: f.mode,
      ...(f.code.trim() && { code: f.code.trim() }),
      ...(f.fee !== "" && { fee: Number(f.fee) }),
      ...(f.duration_months !== "" && { duration_months: Number(f.duration_months) }),
      ...(f.description.trim() && { description: f.description.trim() }),
    };
    setBusy(true);
    try {
      if (editing === "new") await courseApi.createCourse(body); else if (editing) await courseApi.updateCourse(editing.id, body);
      toast.success(editing === "new" ? "Course created" : "Course updated");
      setEditing(null); reload();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  const avgFee = data.length ? Math.round(data.reduce((a, c) => a + (Number(c.fee) || 0), 0) / data.length) : 0;

  return (
    <CMPage title="Courses" subtitle="Course master — programs you offer"
      actions={<button className={btnPrimary} onClick={() => open("new")}><Plus className="h-4 w-4" />Add course</button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard icon={<BookOpen className="h-5 w-5" />} label="Courses" value={data.length} tone="blue" />
        <StatCard icon={<IndianRupee className="h-5 w-5" />} label="Average fee" value={`₹${avgFee.toLocaleString("en-IN")}`} tone="green" />
      </div>

      <DataTable head={["Course", "Code", "Mode", "Duration", "Fee", ""]} empty={!data.length} loading={loading} error={error}>
        {data.map((c) => (
          <tr key={c.id} className="hover:bg-muted/30">
            <td className="px-3 py-3 text-sm"><p className="font-medium">{c.name}</p>{c.description && <p className="text-xs text-muted-foreground max-w-xs truncate">{c.description}</p>}</td>
            <td className="px-3 py-3 text-sm">{c.code || "—"}</td>
            <td className="px-3 py-3 text-sm">{c.mode ? <Pill tone="bg-blue-500/10 text-blue-600">{c.mode}</Pill> : "—"}</td>
            <td className="px-3 py-3 text-sm">{c.duration_months ? `${c.duration_months} mo` : "—"}</td>
            <td className="px-3 py-3 text-sm">{c.fee != null ? `₹${Number(c.fee).toLocaleString("en-IN")}` : "—"}</td>
            <td className="px-3 py-3 text-sm"><RowActions onEdit={() => open(c)} onDelete={() => remove(c.id)} /></td>
          </tr>
        ))}
      </DataTable>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? "Add course" : "Edit course"}
        footer={<><button className={btnGhost} onClick={() => setEditing(null)}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button></>}>
        <Field label="Course name *"><input className={inputCls} value={f.name} onChange={set("name")} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Code"><input className={inputCls} value={f.code} onChange={set("code")} /></Field>
          <Field label="Mode"><select className={inputCls} value={f.mode} onChange={set("mode")}><option>Offline</option><option>Online</option><option>Hybrid</option></select></Field>
          <Field label="Duration (months)"><input type="number" min={0} className={inputCls} value={f.duration_months} onChange={set("duration_months")} /></Field>
          <Field label="Fee (₹)"><input type="number" min={0} className={inputCls} value={f.fee} onChange={set("fee")} /></Field>
        </div>
        <Field label="Description"><textarea rows={2} className={inputCls + " h-auto py-2"} value={f.description} onChange={set("description")} /></Field>
      </Modal>
    </CMPage>
  );
}
