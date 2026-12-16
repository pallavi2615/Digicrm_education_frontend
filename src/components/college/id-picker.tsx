// Pickers for the "Add / edit application" form.
import { useEffect, useState } from "react";
import { Field, inputCls } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { applicationDropdowns, type StudentApplicationOption } from "@/lib/college-application.api";
import type { Option } from "@/lib/college-lookups";

/** Dropdown of options. Keeps the current value selectable even if it is no longer in the list (e.g. a program that was deactivated). */
export function IdPicker({ label, value, onChange, options, loading, optional = true, emptyHint }: {
  label: string; value: string; onChange: (v: string) => void; options: Option[]; loading?: boolean; optional?: boolean; emptyHint?: string;
}) {
  const missingCurrent = value && !options.some((o) => String(o.id) === value);
  return (
    <Field label={label}>
      {loading ? (
        <select className={inputCls} disabled><option>Loading…</option></select>
      ) : !options.length && !value ? (
        <select className={inputCls} disabled><option>{emptyHint ?? "Nothing available"}</option></select>
      ) : (
        <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">{optional ? "None" : "Select"}</option>
          {missingCurrent && <option value={value}>#{value} (no longer available)</option>}
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      )}
    </Field>
  );
}

/**
 * Search the student applications that are NOT yet in this college's queue
 * (GET /college/dropdowns/student-applications) and pick one. Value is the student application id.
 */
export function StudentApplicationPicker({ collegeId, value, onChange }: { collegeId: number; value: string; onChange: (v: string) => void }) {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [pickedLabel, setPickedLabel] = useState("");
  useEffect(() => { const t = setTimeout(() => setSearch(input.trim()), 300); return () => clearTimeout(t); }, [input]);
  const res = useLoad(() => applicationDropdowns.studentApplications(collegeId, { search: search || undefined, limit: 100 }), [] as StudentApplicationOption[], [collegeId, search]);
  const apps = res.data;

  return (
    <Field label="Student application *">
      <div className="space-y-2">
        <input className={inputCls} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Search by application number, student name, course or branch…" />
        <select className={inputCls} value={value} onChange={(e) => { const a = apps.find((x) => String(x.id) === e.target.value); setPickedLabel(a ? a.label : ""); onChange(e.target.value); }}>
          <option value="">{res.loading ? "Loading…" : apps.length ? `Select an application (${apps.length}${apps.length === 100 ? "+" : ""} available)` : search ? "No match" : "No student applications available"}</option>
          {value && !apps.some((a) => String(a.id) === value) && <option value={value}>{pickedLabel || `Application #${value}`}</option>}
          {apps.map((a) => (
            <option key={a.id} value={a.id}>{a.label}{a.course ? ` · ${a.course}` : ""}{a.branch ? ` (${a.branch})` : ""}</option>
          ))}
        </select>
        {res.error && <span className="block text-xs text-red-600">{res.error}</span>}
        {!res.loading && !res.error && !apps.length && !search && <span className="block text-[11px] text-muted-foreground">Applications already added to this college are hidden.</span>}
      </div>
    </Field>
  );
}
