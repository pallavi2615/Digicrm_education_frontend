// src/components/course-management/ui.tsx
// Shared bits for the Course & Program pages (tab-style nav, table, filters, lookups).
import { ReactNode } from "react";
import { Link, useRouterState } from "@/lib/router-compat";
import { BookOpen, CalendarRange, Layers, Armchair, Users, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PageHeader, Loading, Empty, ErrorBox, inputCls, th } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { courseApi, type Course, type AcademicYear } from "@/lib/course-management.api";

export { inputCls };
export const num = (v: string) => (v === "" ? 0 : Number(v));
export const optNum = (v: string) => (v === "" ? null : Number(v));
export const fmtD = (d?: string | null) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");

const NAV = [
  { to: "/course-management", label: "Courses", icon: BookOpen },
  { to: "/course-management/academic-years", label: "Academic Years", icon: CalendarRange },
  { to: "/course-management/semesters", label: "Semesters", icon: Layers },
  { to: "/course-management/seats", label: "Seats", icon: Armchair },
  { to: "/course-management/batches", label: "Batches", icon: Users },
];

export function CourseNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="flex gap-1 overflow-x-auto border-b">
      {NAV.map((t) => {
        const active = pathname === t.to || (t.to !== "/course-management" && pathname.startsWith(t.to + "/"));
        return (
          <Link key={t.to} to={t.to}
            className={cn("flex items-center gap-2 px-3 py-2.5 text-sm border-b-2 -mb-px whitespace-nowrap transition-colors",
              active ? "border-primary text-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}>
            <t.icon className="h-4 w-4" />{t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function CMPage({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="p-6 space-y-5">
      <PageHeader title={title} subtitle={subtitle} actions={actions} />
      <CourseNav />
      {children}
    </div>
  );
}

export function DataTable({ head, children, empty, loading, error }: { head: string[]; children: ReactNode; empty: boolean; loading: boolean; error: string }) {
  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (empty) return <Empty text="No records yet" />;
  return (
    <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
      <table className="w-full">
        <thead className="border-b bg-muted/40"><tr>{head.map((h, i) => <th key={i} className={th}>{h}</th>)}</tr></thead>
        <tbody className="divide-y">{children}</tbody>
      </table>
    </div>
  );
}

export function RowActions({ onEdit, onDelete }: { onEdit?: () => void; onDelete: () => void }) {
  return (
    <div className="flex justify-end gap-1">
      {onEdit && <button onClick={onEdit} className="p-1.5 rounded-md hover:bg-muted" title="Edit"><Pencil className="h-4 w-4" /></button>}
      <button onClick={onDelete} className="p-1.5 rounded-md hover:bg-red-500/10 text-red-600" title="Delete"><Trash2 className="h-4 w-4" /></button>
    </div>
  );
}

/** Returns a delete handler with confirm + toast. */
export function useRemove(fn: (id: number) => Promise<unknown>, reload: () => void, label: string) {
  return async (id: number) => {
    if (!window.confirm(`Delete this ${label}?`)) return;
    try { await fn(id); toast.success(`${label[0].toUpperCase() + label.slice(1)} deleted`); reload(); }
    catch (e: any) { toast.error(e.message); }
  };
}

/** Courses + academic years for dropdowns and id → name lookups. */
export function useLookups() {
  const courses = useLoad(() => courseApi.courses(), [] as Course[]);
  const years = useLoad(() => courseApi.years(), [] as AcademicYear[]);
  const courseName = (id?: number | null) => courses.data.find((c) => c.id === id)?.name ?? (id ? `#${id}` : "—");
  const yearName = (id?: number | null) => years.data.find((y) => y.id === id)?.name ?? (id ? `#${id}` : "—");
  return { courses: courses.data, years: years.data, courseName, yearName, reloadCourses: courses.reload, reloadYears: years.reload };
}

export function Filters({ courses, years, course, year, setCourse, setYear }: {
  courses: Course[]; years?: AcademicYear[]; course: string; year?: string; setCourse: (v: string) => void; setYear?: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <select className={inputCls + " !w-auto"} value={course} onChange={(e) => setCourse(e.target.value)}>
        <option value="">All courses</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      {years && setYear && (
        <select className={inputCls + " !w-auto"} value={year} onChange={(e) => setYear(e.target.value)}>
          <option value="">All academic years</option>{years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
        </select>
      )}
    </div>
  );
}
