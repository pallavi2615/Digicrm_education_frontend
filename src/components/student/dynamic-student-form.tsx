// src/components/student/dynamic-student-form.tsx
// Renders the tenant's student form (GET /config) and drives drafts and final submit.
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Save, Send, Copy, Check, AlertTriangle, ShieldCheck, FolderOpen, Info, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  studentFormsApi as api, optionLabel, optionValue,
  STUDENT_TABLE_FIELDS, type FormField, type SubmitResult,
} from "@/lib/student-forms.api";
import { studentApi } from "@/lib/student-api";

const selectCls = "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30";
const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");
// Blank or whitespace-only strings count as empty, same as the backend (it trims before checking required).
const isEmpty = (v: unknown) =>
  v === undefined || v === null || (typeof v === "string" && v.trim() === "") || (Array.isArray(v) && v.length === 0);

type DynamicStudentFormProps = {
  /** Only needed by users without a tenant (super admin). Normal users pass null. */
  tenantId: number | null;
  /** Dialog use: hides the "resume draft by ID" box. */
  embedded?: boolean;
  /** Shows a "Customize form" button when provided. */
  onCustomize?: () => void;
  /** Called right after a student is registered (e.g. to refresh a list). */
  onRegistered?: (r: SubmitResult) => void;
  /** Called when the one-time credentials dialog is closed. */
  onFinished?: () => void;
};

export function DynamicStudentForm({ tenantId, embedded, onCustomize, onRegistered, onFinished }: DynamicStudentFormProps) {
  const [fields, setFields] = useState<FormField[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [values, setValues] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [draftId, setDraftId] = useState<number | null>(null);
  const [resumeId, setResumeId] = useState("");
  const [busy, setBusy] = useState<"draft" | "submit" | "resume" | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [copied, setCopied] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setLoading(true); setLoadError("");
    try { setFields((await api.getConfig(tenantId)).fields); }
    catch (e) { setFields([]); setLoadError(errMsg(e)); }
    finally { setLoading(false); }
  }, [tenantId]);
  useEffect(() => { load(); }, [load]);

  const completion = fields.length ? Math.round((fields.filter((f) => !isEmpty(values[f.name])).length / fields.length) * 100) : 100;

  const setValue = (k: string, v: any) => {
    setValues((p) => ({ ...p, [k]: v }));
    setErrors((p) => { if (!p[k]) return p; const n = { ...p }; delete n[k]; return n; });
  };

  // Drop empty values and coerce numbers so the payload matches backend validation
  // (the backend rejects keys that are not part of the form).
  function payload() {
    const out: Record<string, any> = {};
    for (const f of fields) {
      const v = values[f.name];
      if (isEmpty(v)) continue;
      out[f.name] = f.type === "number" ? Number(v) : typeof v === "string" ? v.trim() : v;
    }
    return out;
  }

  function validateClient() {
    const e: Record<string, string> = {};
    for (const f of fields) {
      const v = values[f.name];
      if (f.required && isEmpty(v)) e[f.name] = `${f.label} is required`;
      else if (!isEmpty(v)) {
        if (f.type === "email" && !/^\S+@\S+\.\S+$/.test(String(v))) e[f.name] = "Enter a valid email";
        if (f.type === "number" && Number.isNaN(Number(v))) e[f.name] = "Enter a valid number";
      }
    }
    setErrors(e);
    return e;
  }

  async function saveDraft() {
    setBusy("draft");
    try {
      const data = payload();
      if (draftId) {
        await api.updateDraft(draftId, data);
        toast.success("Draft updated");
      } else {
        const r = await api.createDraft(data, tenantId);
        setDraftId(r.submission_id);
        toast.success(`Draft #${r.submission_id} saved`);
      }
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  }

  async function resume() {
    const id = Number(resumeId);
    if (!id) return;
    setBusy("resume");
    try {
      const d = await api.getDraft(id);
      if (d.status !== "draft") throw new Error("That submission is already submitted");
      setValues(d.form_data ?? {}); setDraftId(d.submission_id); setErrors({}); setResumeId("");
      toast.success(`Draft #${d.submission_id} loaded`);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  }

  // The backend only copies PROFILE_FIELDS to the student, so inputs like Course / Fee stay inside the submission and the
  // students table shows them blank. Copy them onto the student record here (PATCH /students/{id}).
  async function syncStudentColumns(r: SubmitResult, data: Record<string, any>) {
    const patch: Record<string, unknown> = {};
    for (const k of STUDENT_TABLE_FIELDS) {
      const v = data[k];
      if (isEmpty(v)) continue;
      if (k === "fee_total") { const n = Number(v); if (!Number.isNaN(n)) patch.fee_total = n; }
      else patch[k] = String(v);
    }
    // The default form only has "Interested course": use it as the course when there is no separate Course input.
    if (!patch.course && !isEmpty(data.interested_course)) patch.course = String(data.interested_course);
    if (!Object.keys(patch).length) return;
    try {
      const found = await studentApi.listStudents({ search: r.student.student_number, limit: 5 });
      const stu = found.students.find((s) => s.student_number === r.student.student_number) ?? found.students[0];
      if (!stu) throw new Error("student not found");
      await studentApi.updateStudent(stu.id, patch);
    } catch (e) {
      toast.warning(`Student registered, but course/fee could not be saved on the profile: ${errMsg(e)}`);
    }
  }

  async function submit() {
    const e = validateClient();
    if (Object.keys(e).length) { toast.error("Please fix the highlighted fields"); topRef.current?.scrollIntoView({ behavior: "smooth" }); return; }
    setBusy("submit");
    try {
      // Duplicate email / phone is reported by the backend (409) and shown here.
      const data = payload();
      const r = await api.submit(data, tenantId);
      await syncStudentColumns(r, data);
      setResult(r); setValues({}); setErrors({}); setDraftId(null);
      onRegistered?.(r);
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(null); }
  }

  if (loading) {
    return (
      <Card className="p-12 flex justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </Card>
    );
  }

  if (loadError) {
    // Backend 403 text is "Permission required: students.create": say so instead of offering actions that would fail too.
    const missingPerm = /permission required:\s*([\w.:*-]+)/i.exec(loadError)?.[1];
    const needsTenant = /tenant_id is required/i.test(loadError);
    return (
      <Card className="p-8 text-center space-y-2">
        <AlertTriangle className="h-8 w-8 mx-auto text-amber-500" />
        {missingPerm ? (
          <>
            <p className="font-medium">You don’t have access to this form</p>
            <p className="text-sm text-muted-foreground">Your role is missing the permission <code className="font-mono">{missingPerm}</code>. Ask an admin to grant it, then retry.</p>
          </>
        ) : (
          <>
            <p className="font-medium">{needsTenant ? "Choose a tenant first" : "Couldn’t load the form"}</p>
            <p className="text-sm text-muted-foreground">{loadError}</p>
          </>
        )}
        <div className="flex justify-center pt-1"><Button variant="outline" size="sm" onClick={load}>Retry</Button></div>
      </Card>
    );
  }

  return (
    <div className="space-y-5" ref={topRef}>
      <Card className="p-4 flex flex-wrap items-center gap-4">
        <div>
          <p className="text-sm font-medium">Student registration form</p>
          <p className="text-xs text-muted-foreground">{draftId ? `Editing draft #${draftId}` : "New registration"}</p>
        </div>
        <div className="flex-1 min-w-[160px] max-w-xs">
          <div className="flex justify-between text-xs text-muted-foreground mb-1"><span>Completion</span><span>{completion}%</span></div>
          <div className="h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary transition-all" style={{ width: `${completion}%` }} /></div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {onCustomize && (
            <Button variant="outline" size="sm" onClick={onCustomize}><SlidersHorizontal className="h-4 w-4 mr-1" />Customize form</Button>
          )}
          {!embedded && (
            <>
              <Input className="h-8 w-28" inputMode="numeric" placeholder="Draft ID" value={resumeId} onChange={(e) => setResumeId(e.target.value)} />
              <Button variant="outline" size="sm" onClick={resume} disabled={!resumeId || busy !== null}>{busy === "resume" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FolderOpen className="h-4 w-4 mr-1" />}Resume</Button>
            </>
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="p-5 grid gap-4 sm:grid-cols-2">
          {fields.map((f) => (
            <FieldInput key={f.id} f={f} value={values[f.name]} error={errors[f.name]} onChange={(v) => setValue(f.name, v)} />
          ))}
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-2 sticky bottom-0 bg-background/90 backdrop-blur border-t -mx-6 px-6 py-3">
        <p className="text-xs text-muted-foreground flex items-center gap-1.5 mr-auto"><Info className="h-3.5 w-3.5" />Drafts may be incomplete. Required fields are enforced on submit.</p>
        <Button variant="outline" onClick={saveDraft} disabled={busy !== null}>{busy === "draft" ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}{draftId ? "Update draft" : "Save draft"}</Button>
        <Button onClick={submit} disabled={busy !== null}>{busy === "submit" ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Send className="h-4 w-4 mr-1" />}Register student</Button>
      </div>

      {/* One-time credentials */}
      <Dialog open={!!result} onOpenChange={(o) => { if (!o) { setResult(null); onFinished?.(); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-emerald-600" />Student registered</DialogTitle></DialogHeader>
          {result && (
            <div className="space-y-3 text-sm">
              <div className="rounded-lg border divide-y">
                <Row k="Name" v={result.student.full_name} />
                <Row k="Student no." v={result.student.student_number} mono />
                <Row k="Email" v={result.student.email} />
                <Row k="Phone" v={result.student.phone} />
                <Row k="Profile completion" v={`${result.profile_completion}%`} />
              </div>
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 space-y-2">
                <p className="text-xs text-amber-700 font-medium">Temporary password — shown only once</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 rounded bg-background border px-2 py-1.5 font-mono text-sm break-all">{result.temporary_password}</code>
                  <Button size="icon" variant="outline" className="h-8 w-8" onClick={async () => { await navigator.clipboard.writeText(result.temporary_password); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                    {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">The student must change it on first login. Share it securely.</p>
              </div>
            </div>
          )}
          <DialogFooter><Button onClick={() => { setResult(null); onFinished?.(); }}>Done</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const Row = ({ k, v, mono }: { k: string; v: string; mono?: boolean }) => (
  <div className="flex justify-between gap-4 px-3 py-2"><span className="text-muted-foreground">{k}</span><span className={cn("font-medium text-right", mono && "font-mono text-xs")}>{v}</span></div>
);

function FieldInput({ f, value, error, onChange }: {
  f: FormField; value: any; error?: string; onChange: (v: any) => void;
}) {
  const wide = f.type === "textarea" || f.type === "multi_select" || f.type === "radio";
  const opts = f.options ?? [];
  const common = { id: f.name, placeholder: f.placeholder || undefined, className: cn(error && "border-destructive") };

  let control: React.ReactNode;
  switch (f.type) {
    case "textarea":
      control = <Textarea rows={3} value={value ?? ""} onChange={(e) => onChange(e.target.value)} {...common} />; break;
    case "dropdown":
      control = (
        <select className={cn(selectCls, error && "border-destructive")} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">Select…</option>
          {opts.map((o) => <option key={optionValue(o)} value={optionValue(o)}>{optionLabel(o)}</option>)}
        </select>); break;
    case "radio":
      control = (
        <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
          {opts.map((o) => (
            <label key={optionValue(o)} className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="radio" name={f.name} className="accent-[var(--primary)]" checked={value === optionValue(o)} onChange={() => onChange(optionValue(o))} />{optionLabel(o)}
            </label>))}
        </div>); break;
    case "multi_select":
      control = (
        <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
          {opts.map((o) => {
            const v = optionValue(o), arr: string[] = Array.isArray(value) ? value : [];
            return (
              <label key={v} className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" className="accent-[var(--primary)]" checked={arr.includes(v)} onChange={(e) => onChange(e.target.checked ? [...arr, v] : arr.filter((x) => x !== v))} />{optionLabel(o)}
              </label>);
          })}
        </div>); break;
    case "checkbox":
      control = (
        <label className="flex items-center gap-2 text-sm cursor-pointer pt-1">
          <input type="checkbox" className="accent-[var(--primary)] h-4 w-4" checked={value === true} onChange={(e) => onChange(e.target.checked)} />{f.placeholder || "Yes"}
        </label>); break;
    case "file":
      control = <p className="text-xs text-muted-foreground rounded-md border border-dashed px-3 py-2">File upload isn’t supported by the student-forms API yet.</p>; break;
    default: {
      const type = f.type === "phone" ? "tel" : f.type === "email" ? "email" : f.type === "number" ? "number" : f.type === "date" ? "date" : "text";
      control = <Input type={type} value={value ?? ""} onChange={(e) => onChange(e.target.value)} {...common} />;
    }
  }

  return (
    <div className={cn("space-y-1", wide && "sm:col-span-2")}>
      <Label htmlFor={f.name}>{f.label}{f.required && <span className="text-destructive ml-0.5">*</span>}</Label>
      {control}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}