// Academic Years page — GET/POST /academic-years, DELETE /academic-years/{id}
import { useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Plus, CalendarRange, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { StatCard, Modal, Field, Pill, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { CMPage, DataTable, RowActions, useRemove, fmtD, inputCls } from "@/components/course-management/ui";
import { courseApi, type AcademicYear } from "@/lib/course-management.api";

export const Route = defineRoute("/_authenticated/course-management/academic-years")({
  head: () => ({ meta: [{ title: "Academic Years — DigiCRM" }] }),
  component: AcademicYearsPage,
});

const BLANK = { name: "", start_date: "", end_date: "", is_current: false };

function AcademicYearsPage() {
  const { data, loading, error, reload } = useLoad(() => courseApi.years(), [] as AcademicYear[]);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const remove = useRemove(courseApi.deleteYear, reload, "academic year");
  const current = data.find((y) => y.is_current);

  async function save() {
    if (!f.name.trim() || !f.start_date || !f.end_date) return toast.error("Name, start and end date are required");
    if (f.end_date <= f.start_date) return toast.error("End date must be after start date");
    setBusy(true);
    try {
      await courseApi.createYear({ ...f, name: f.name.trim() });
      toast.success("Academic year created");
      setOpen(false); setF(BLANK); reload();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <CMPage title="Academic Years" subtitle="Define academic sessions and mark the current one"
      actions={<button className={btnPrimary} onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Add academic year</button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard icon={<CalendarRange className="h-5 w-5" />} label="Academic years" value={data.length} tone="purple" />
        <StatCard icon={<CheckCircle2 className="h-5 w-5" />} label="Current year" value={current?.name ?? "—"} tone="green" />
      </div>

      <DataTable head={["Academic year", "Start", "End", "Status", ""]} empty={!data.length} loading={loading} error={error}>
        {data.map((y) => (
          <tr key={y.id} className="hover:bg-muted/30">
            <td className="px-3 py-3 text-sm font-medium">{y.name}</td>
            <td className="px-3 py-3 text-sm">{fmtD(y.start_date)}</td>
            <td className="px-3 py-3 text-sm">{fmtD(y.end_date)}</td>
            <td className="px-3 py-3 text-sm">{y.is_current ? <Pill tone="bg-emerald-500/10 text-emerald-600">Current</Pill>
              : y.is_active === false ? <Pill tone="bg-amber-500/10 text-amber-600">Inactive</Pill>
              : <Pill tone="bg-blue-500/10 text-blue-600">Active</Pill>}</td>
            <td className="px-3 py-3 text-sm"><RowActions onDelete={() => remove(y.id)} /></td>
          </tr>
        ))}
      </DataTable>

      <Modal open={open} onClose={() => setOpen(false)} title="Add academic year"
        footer={<><button className={btnGhost} onClick={() => setOpen(false)}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button></>}>
        <Field label="Name * (e.g. 2026-27)"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date *"><input type="date" className={inputCls} value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value })} /></Field>
          <Field label="End date *"><input type="date" className={inputCls} value={f.end_date} onChange={(e) => setF({ ...f, end_date: e.target.value })} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_current} onChange={(e) => setF({ ...f, is_current: e.target.checked })} />Set as current year <span className="text-xs text-muted-foreground">(unsets any other current year)</span></label>
      </Modal>
    </CMPage>
  );
}