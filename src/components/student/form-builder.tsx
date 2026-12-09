// src/components/student/form-builder.tsx
// Builder for the Student Master Registration form (one flat form per tenant).
// Full Name / Email / Phone are created by the backend and locked in the UI. Admins add, edit, reorder and remove custom
// fields locally, then "Save form" sends the whole list (defaults included) in one PUT /student-forms/form.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Pencil, Trash2, Save, AlertTriangle, Link2, Asterisk, Lock, ArrowUp, ArrowDown, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  studentFormsApi as api, FIELD_TYPES, OPTION_TYPES, PROFILE_FIELDS, STUDENT_TABLE_FIELDS, RESERVED_FIELD_KEYS, isCoreField, isStudentTableField,
  makeKey, parseOptions, stringifyOptions,
  type FormField, type FieldType,
} from "@/lib/student-forms.api";

const selectCls = "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30";
const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");
const KEY_RE = /^[a-z][a-z0-9_]*$/;

export function StudentFormBuilder({ onDirtyChange }: { onDirtyChange?: (dirty: boolean) => void }) {
  const [fields, setFields] = useState<FormField[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [dlg, setDlg] = useState<{ field: FormField | null } | null>(null);

  const markDirty = useCallback((v: boolean) => { setDirty(v); onDirtyChange?.(v); }, [onDirtyChange]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const r = await api.getForm();
      setFields(r.fields); markDirty(false);
    } catch (e) { setError(errMsg(e)); setFields([]); }
    finally { setLoading(false); }
  }, [markDirty]);
  useEffect(() => { load(); }, [load]);

  const core = useMemo(() => fields.filter((f) => isCoreField(f.name)), [fields]);
  const custom = useMemo(() => fields.filter((f) => !isCoreField(f.name)), [fields]);

  const change = (next: FormField[]) => { setFields(next); markDirty(true); };

  const upsert = (f: FormField) => {
    const exists = fields.some((x) => x.id === f.id);
    change(exists ? fields.map((x) => (x.id === f.id ? f : x)) : [...fields, f]);
  };
  const remove = (f: FormField) => {
    if (!confirm(`Remove field "${f.label}"?\n\nIt is disabled when you click Save form. Existing submissions keep their data.`)) return;
    change(fields.filter((x) => x.id !== f.id));
  };
  const move = (f: FormField, dir: -1 | 1) => {
    const list = [...custom];
    const i = list.findIndex((x) => x.id === f.id), j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    change([...core, ...list]);
  };

  async function save() {
    setSaving(true);
    try {
      // The backend requires Full Name / Email / Phone in every save (422 otherwise), so send the whole list, defaults first.
      const r = await api.saveForm([...core, ...custom].map((f) => ({
        id: f.id > 0 ? f.id : undefined,   // negative id = not saved yet
        name: f.name, label: f.label, type: f.type, required: f.required,
        options: f.options, placeholder: f.placeholder || null,
      })));
      setFields(r.fields); markDirty(false);
      toast.success(r.message || "Form saved successfully");
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  }

  if (loading) return <Card className="p-12 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></Card>;

  if (error) {
    return (
      <Card className="p-8 text-center space-y-2">
        <AlertTriangle className="h-8 w-8 mx-auto text-amber-500" />
        <p className="font-medium">Couldn’t load the form</p>
        <p className="text-sm text-muted-foreground">{error}</p>
        {/Tenant access required/i.test(error) && (
          <p className="text-sm text-muted-foreground">The form builder edits the form of the tenant you are logged in to. Log in as a tenant admin to edit it.</p>
        )}
        <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-4 w-4 mr-1" />Retry</Button>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h3 className="font-semibold">Registration form</h3>
          <p className="text-xs text-muted-foreground">
            {fields.length} field(s){dirty ? " · unsaved changes" : ""}. Full Name, Email and Phone are always present and create the student login.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setDlg({ field: null })} disabled={saving}><Plus className="h-4 w-4 mr-1" />Add field</Button>
        {dirty && <Button variant="ghost" size="sm" onClick={load} disabled={saving}>Discard</Button>}
        <Button size="sm" onClick={save} disabled={saving || !dirty}>
          {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}Save form
        </Button>
      </Card>

      <Card className="overflow-hidden">
        <ul className="divide-y">
          {core.map((f) => <FieldRow key={f.id} f={f} locked />)}
          {custom.map((f, i) => (
            <FieldRow key={f.id} f={f}
              onEdit={() => setDlg({ field: f })} onDelete={() => remove(f)}
              onUp={i > 0 ? () => move(f, -1) : undefined} onDown={i < custom.length - 1 ? () => move(f, 1) : undefined} />
          ))}
        </ul>
        {custom.length === 0 && <p className="p-4 text-sm text-muted-foreground border-t">No custom fields yet. Use “Add field” to collect more details.</p>}
      </Card>

      {dlg && (
        <FieldDialog
          field={dlg.field} all={fields}
          onClose={() => setDlg(null)}
          onSave={(f) => { upsert(f); setDlg(null); }}
        />
      )}
    </div>
  );
}

// ───────── Field row ─────────
function FieldRow({ f, locked, onEdit, onDelete, onUp, onDown }: {
  f: FormField; locked?: boolean; onEdit?: () => void; onDelete?: () => void; onUp?: () => void; onDown?: () => void;
}) {
  const mapped = (PROFILE_FIELDS as readonly string[]).includes(f.name) || isStudentTableField(f.name);
  return (
    <li className="px-4 py-3 flex items-center gap-3 hover:bg-muted/20">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium flex items-center gap-1.5">
          {f.label}{f.required && <Asterisk className="h-3 w-3 text-destructive" />}
          {locked && <Badge variant="secondary" className="gap-1 font-normal"><Lock className="h-3 w-3" />Default</Badge>}
        </p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs text-muted-foreground">
          <code className="font-mono">{f.name}</code>
          <Badge variant="outline" className="font-normal">{f.type}</Badge>
          {mapped && <span className="inline-flex items-center gap-1"><Link2 className="h-3 w-3" />saved to student profile</span>}
          {f.options.length > 0 && <span>{f.options.length} option(s)</span>}
        </div>
      </div>
      {!locked && (
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" className="h-8 w-8" disabled={!onUp} onClick={onUp}><ArrowUp className="h-3.5 w-3.5" /></Button>
          <Button size="icon" variant="ghost" className="h-8 w-8" disabled={!onDown} onClick={onDown}><ArrowDown className="h-3.5 w-3.5" /></Button>
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={onEdit}><Pencil className="h-3.5 w-3.5" /></Button>
          <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={onDelete}><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      )}
    </li>
  );
}

// ───────── Field dialog ─────────
function FieldDialog({ field, all, onClose, onSave }: {
  field: FormField | null; all: FormField[]; onClose: () => void; onSave: (f: FormField) => void;
}) {
  const [f, setF] = useState({
    label: field?.label ?? "",
    name: field?.name ?? "",
    type: (field?.type ?? "text") as FieldType,
    placeholder: field?.placeholder ?? "",
    required: field?.required ?? false,
    optionsText: stringifyOptions(field?.options),
  });
  const [err, setErr] = useState("");
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const needsOptions = OPTION_TYPES.includes(f.type);
  const saved = !!field && field.id > 0; // already stored in the backend

  function submit() {
    const label = f.label.trim();
    if (!label) return setErr("Label is required");
    const name = f.name.trim() ? f.name.trim() : makeKey(label);
    if (!name || !KEY_RE.test(name)) return setErr("Key must be lowercase letters, numbers and underscores, starting with a letter");
    if (isCoreField(name)) return setErr("Full Name, Email and Phone already exist and cannot be added again");
    if ((RESERVED_FIELD_KEYS as readonly string[]).includes(name)) return setErr(`"${name}" is a reserved key: the backend removes it from every form. Use a different key.`);
    if (all.some((x) => x.name === name && x.id !== field?.id)) return setErr(`Another field already uses the key "${name}"`);
    const options = needsOptions ? parseOptions(f.optionsText) : [];
    if (needsOptions && !options.length) return setErr("Add at least one option (one per line)");

    onSave({
      id: field?.id ?? -Date.now(), // negative = new, replaced by the real id after Save form
      name, label, type: f.type, required: f.required, options, placeholder: f.placeholder.trim() || label,
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{field ? "Edit field" : "Add field"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          {err && <p className="text-sm text-destructive rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2">{err}</p>}

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Label</Label><Input value={f.label} onChange={(e) => set("label", e.target.value)} placeholder="Guardian name" /></div>
            <div className="space-y-1">
              <Label>Key</Label>
              <Input list="profile-keys" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={makeKey(f.label) || "guardian_name"} />
              <datalist id="profile-keys">{[...STUDENT_TABLE_FIELDS, ...PROFILE_FIELDS].filter((k) => !(RESERVED_FIELD_KEYS as readonly string[]).includes(k)).map((k) => <option key={k} value={k} />)}</datalist>
              <p className="text-xs text-muted-foreground">Leave empty to generate from the label.{saved && " Changing the key of a saved field can break saved drafts."}</p>
            </div>
            <div className="space-y-1">
              <Label>Type</Label>
              <select className={selectCls} value={f.type} onChange={(e) => set("type", e.target.value as FieldType)}>
                {FIELD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="space-y-1"><Label>Placeholder</Label><Input value={f.placeholder} onChange={(e) => set("placeholder", e.target.value)} /></div>
          </div>

          <label className="flex items-center gap-3 rounded-lg border p-3 cursor-pointer">
            <Switch checked={f.required} onCheckedChange={(v) => set("required", v)} />
            <span><span className="text-sm font-medium">Required</span><span className="block text-xs text-muted-foreground">Enforced on final submit only. Drafts may leave it empty.</span></span>
          </label>

          {needsOptions && (
            <div className="space-y-1">
              <Label>Options</Label>
              <Textarea rows={5} value={f.optionsText} onChange={(e) => set("optionsText", e.target.value)} className="font-mono text-sm"
                placeholder={"One per line.\nUse value|Label to show different text, e.g.\nmale|Male"} />
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            A key that matches a student profile field (for example <code>city</code>, <code>guardian_name</code>) is saved to the student profile on registration.
            Use the key <code>course</code> for the Course column and <code>fee_total</code> for the Fee column of the students table
            (also <code>branch</code>, <code>counsellor</code>, <code>source</code>, <code>notes</code>).
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit}>{field ? "Update field" : "Add field"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}