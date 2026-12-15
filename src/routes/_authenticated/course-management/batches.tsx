// Batches page (read-only) — GET /batches?course_id&branch_id (reuses EduBatch)
import { useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Users } from "lucide-react";
import { StatCard } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { CMPage, DataTable, Filters, useLookups } from "@/components/course-management/ui";
import { courseApi, type Batch } from "@/lib/course-management.api";

export const Route = defineRoute("/_authenticated/course-management/batches")({
  head: () => ({ meta: [{ title: "Batches — DigiCRM" }] }),
  component: BatchesPage,
});

function BatchesPage() {
  const { courses, courseName } = useLookups();
  const [course, setCourse] = useState("");
  const { data, loading, error } = useLoad(() => courseApi.batches({ course_id: course ? Number(course) : "" }), [] as Batch[], [course]);

  return (
    <CMPage title="Batches" subtitle="Batches per course — managed in Education setup, shown here read-only">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Filters courses={courses} course={course} setCourse={setCourse} />
        <div className="w-48"><StatCard icon={<Users className="h-5 w-5" />} label="Batches (this view)" value={data.length} tone="blue" /></div>
      </div>

      <DataTable head={["Batch", "Course", "Branch", "Timing"]} empty={!data.length} loading={loading} error={error}>
        {data.map((b) => (
          <tr key={b.id} className="hover:bg-muted/30">
            <td className="px-3 py-3 text-sm font-medium">{b.name ?? `Batch #${b.id}`}</td>
            <td className="px-3 py-3 text-sm">{courseName(b.course_id)}</td>
            <td className="px-3 py-3 text-sm">{b.branch_id ? `#${b.branch_id}` : "—"}</td>
            <td className="px-3 py-3 text-sm">{b.timing || "—"}</td>
          </tr>
        ))}
      </DataTable>
    </CMPage>
  );
}
