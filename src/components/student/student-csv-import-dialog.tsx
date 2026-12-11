// src/components/student/student-csv-import-dialog.tsx
// Bulk student import — POST /api/v1/student-import/students/csv
// Backend behaviour mirrored in the UI:
//   • all 15 columns must be present in the header (matched exactly after trimming) — checked here BEFORE upload,
//     because the backend's "missing columns" error does not reach the toast with the column names
//   • rows are processed independently: bad rows are skipped and reported with their row number (header = row 1)
//   • an email that already exists in this tenant is UPDATED (course/city/state + enquiry history), never duplicated
//   • new students are created as leads with a random password and must_change_password = true
import { useState } from "react";
import { Upload, Download, FileText, Loader2, CheckCircle2, AlertCircle, X } from "lucide-react";
import { toast } from "sonner";
import { Modal, ErrorBox, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { studentApi, STUDENT_CSV_COLUMNS, STUDENT_CSV_TEMPLATE, type CsvImportResult } from "@/lib/student-api";

/** Split one CSV line, honouring double quotes. */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted; }
    else if (c === "," && !quoted) { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}

async function readHeaders(file: File): Promise<string[]> {
  const text = (await file.slice(0, 16 * 1024).text()).replace(/^\uFEFF/, "");
  return splitCsvLine(text.split(/\r?\n/)[0] ?? "").filter(Boolean);
}

export function StudentCsvImportDialog({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<CsvImportResult | null>(null);

  const reset = () => { setFile(null); setMissing([]); setErr(""); setResult(null); };
  const close = () => { if (busy) return; reset(); onClose(); };

  async function pick(f: File | null) {
    setResult(null); setErr(""); setFile(f); setMissing([]);
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".csv")) return setErr("Only .csv files are allowed");
    try {
      const headers = await readHeaders(f);
      setMissing(STUDENT_CSV_COLUMNS.filter((c) => !headers.includes(c)));
    } catch { setErr("Could not read the file"); }
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([STUDENT_CSV_TEMPLATE], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = "students-import-template.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  async function run() {
    if (!file) return;
    setBusy(true); setErr(""); setResult(null);
    try {
      const r = await studentApi.importStudentsCsv(file);
      setResult(r);
      if (r.students_created + r.existing_students_updated > 0) {
        toast.success(`${r.students_created} created, ${r.existing_students_updated} updated${r.skipped ? `, ${r.skipped} skipped` : ""}`);
        onImported();
      } else toast.warning("No rows were imported — check the errors below");
    } catch (e: any) { setErr(e?.message ?? "Import failed"); }
    finally { setBusy(false); }
  }

  const canImport = !!file && missing.length === 0 && !busy && !result;

  return (
    <Modal open={open} onClose={close} title="Import students from CSV" width="max-w-2xl"
      footer={<>
        <button className={btnGhost} onClick={close} disabled={busy}>{result ? "Close" : "Cancel"}</button>
        {result
          ? <button className={btnPrimary} onClick={reset}><Upload className="h-4 w-4" /> Import another file</button>
          : <button className={btnPrimary} onClick={run} disabled={!canImport}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {busy ? "Importing…" : "Import"}</button>}
      </>}>
      <button type="button" className={btnGhost + " w-fit"} onClick={downloadTemplate}><Download className="h-4 w-4" /> Download template</button>

      <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground space-y-1.5">
        <p className="font-medium text-foreground">Required columns (exact names, UTF-8 CSV)</p>
        <p className="leading-relaxed">{STUDENT_CSV_COLUMNS.join(", ")}</p>
        <ul className="list-disc pl-4 space-y-0.5 pt-1">
          <li><b>Name</b> and a valid <b>Email</b> are required in every row; other cells can be empty.</li>
          <li>Emails that already exist in your account are <b>updated</b> (course, city, state and enquiry history) — no duplicates.</li>
          <li>New students are added as <b>leads</b> with a random password and must change it at first login.</li>
        </ul>
      </div>

      {!result && (
        <div className="space-y-2">
          <label className="flex items-center justify-between gap-3 rounded-lg border border-dashed p-4 cursor-pointer hover:bg-muted/40">
            <span className="flex items-center gap-3 min-w-0">
              <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
              <span className="min-w-0">
                <span className="block text-sm font-medium truncate">{file ? file.name : "Choose a CSV file"}</span>
                {file && <span className="block text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</span>}
              </span>
            </span>
            {file && !busy && <button type="button" className="text-muted-foreground hover:text-foreground" onClick={(e) => { e.preventDefault(); pick(null); }}><X className="h-4 w-4" /></button>}
            <input type="file" accept=".csv,text/csv" className="hidden" disabled={busy} onChange={(e) => { pick(e.target.files?.[0] ?? null); e.target.value = ""; }} />
          </label>
          {missing.length > 0 && <ErrorBox message={`Missing columns: ${missing.join(", ")}`} />}
        </div>
      )}

      {err && <ErrorBox message={err} />}

      {result && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">{result.total_rows} row{result.total_rows === 1 ? "" : "s"} processed</p>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg border p-3"><p className="text-xl font-semibold text-emerald-600">{result.students_created}</p><p className="text-xs text-muted-foreground">Created</p></div>
            <div className="rounded-lg border p-3"><p className="text-xl font-semibold text-blue-600">{result.existing_students_updated}</p><p className="text-xs text-muted-foreground">Updated</p></div>
            <div className="rounded-lg border p-3"><p className={"text-xl font-semibold " + (result.skipped ? "text-red-600" : "")}>{result.skipped}</p><p className="text-xs text-muted-foreground">Skipped</p></div>
          </div>
          {result.errors.length === 0
            ? <p className="flex items-center gap-2 text-sm text-emerald-600"><CheckCircle2 className="h-4 w-4" /> All rows imported successfully</p>
            : (
              <div className="rounded-lg border">
                <p className="px-3 py-2 text-sm font-medium flex items-center gap-2 border-b"><AlertCircle className="h-4 w-4 text-red-600" /> Skipped rows</p>
                <div className="max-h-56 overflow-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/40 text-left"><tr><th className="px-3 py-1.5 w-16">Row</th><th className="px-3 py-1.5">Email</th><th className="px-3 py-1.5">Reason</th></tr></thead>
                    <tbody>
                      {result.errors.map((e, i) => (
                        <tr key={i} className="border-t"><td className="px-3 py-1.5">{e.row}</td><td className="px-3 py-1.5">{e.email ?? "—"}</td><td className="px-3 py-1.5 text-red-600">{e.error}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="px-3 py-2 text-xs text-muted-foreground border-t">Row numbers match your file (header is row 1). Fix these rows and import again — rows already imported are safely updated, not duplicated.</p>
              </div>
            )}
        </div>
      )}
    </Modal>
  );
}
