// Documents & eligibility verification for one college application (shown inside the application detail dialog).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FileText, Image as ImageIcon, Plus, ExternalLink, UploadCloud, Link2, History, ShieldCheck, Loader2, CheckCircle2, X } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, Pill, Loading, ErrorBox, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { API_URL } from "@/lib/api";
import {
  collegeDocumentApi as api, DOCUMENT_TYPES, VERIFY_ACTIONS, UPLOAD_ACCEPT, UPLOAD_MAX_MB, checkUploadFile, docDisplayName, isFinalDoc, canReupload,
  type ApplicationDocument, type DocumentActivity, type VerifyAction,
} from "@/lib/college-application-document.api";
import type { CollegeApplication } from "@/lib/college-application.api";
import type { StaffUser } from "@/lib/college.api";
import { fmtDate, label, userName } from "@/components/college/application-utils";

const fileHref = (u: string) => (/^https?:\/\//i.test(u) ? u : `${API_URL}${u.startsWith("/") ? "" : "/"}${u}`);

const DOC_TONE: Record<string, string> = {
  pending: "bg-amber-500/15 text-amber-600",
  approved: "bg-emerald-500/15 text-emerald-600",
  rejected: "bg-red-500/15 text-red-600",
  reupload_required: "bg-orange-500/15 text-orange-600",
};
const DocPill = ({ status }: { status: string }) => <Pill tone={DOC_TONE[status] ?? DOC_TONE.pending}>{label(status)}</Pill>;

const extOf = (n: string) => { const m = /\.([a-z0-9]{2,5})(?:\?.*)?$/i.exec(n); return m ? m[1].toLowerCase() : ""; };
const IMG_EXT = ["jpg", "jpeg", "png", "webp", "gif"];

/** Square file-type tile: red for PDFs, blue for images. */
function FileTile({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  const e = extOf(name), img = IMG_EXT.includes(e);
  const box = size === "lg" ? "h-12 w-12" : "h-11 w-11";
  return (
    <div className={`${box} shrink-0 rounded-xl flex flex-col items-center justify-center ${img ? "bg-blue-500/10 text-blue-600" : "bg-red-500/10 text-red-600"}`}>
      {img ? <ImageIcon className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
      <span className="text-[9px] font-bold uppercase leading-none mt-0.5">{e || "file"}</span>
    </div>
  );
}

function MiniStat({ label: l, value, tone }: { label: string; value: ReactNode; tone: "green" | "amber" | "orange" }) {
  const t = { green: "border-emerald-500/20 bg-emerald-500/10 text-emerald-600", amber: "border-amber-500/20 bg-amber-500/10 text-amber-600", orange: "border-orange-500/20 bg-orange-500/10 text-orange-600" }[tone];
  return <div className={`rounded-xl border px-3 py-2 ${t}`}><p className="text-[10px] uppercase tracking-wider font-medium opacity-80">{l}</p><p className="text-lg font-bold leading-tight" style={{ fontFamily: "var(--font-display)" }}>{value}</p></div>;
}

export function DocumentPanel({ application, users }: { application: CollegeApplication; users: StaffUser[] }) {
  const docs = useLoad(() => api.list(application.id), [] as ApplicationDocument[], [application.id]);
  const [adding, setAdding] = useState(false);
  const [verifying, setVerifying] = useState<ApplicationDocument | null>(null);
  const [reuploading, setReuploading] = useState<ApplicationDocument | null>(null);
  const [history, setHistory] = useState<ApplicationDocument | null>(null);

  const count = (st: string) => docs.data.filter((d) => d.status === st).length;
  const approved = count("approved"), pending = count("pending"), reupload = count("reupload_required"), rejected = count("rejected");
  const total = docs.data.length;
  const cleared = total > 0 && approved === total;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" />Documents &amp; eligibility</p>
        <button className={btnPrimary + " !h-8 !px-3"} onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Add document</button>
      </div>

      {total > 0 && (
        <div className="rounded-xl border p-3 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <MiniStat label="Verified" value={`${approved}/${total}`} tone="green" />
            <MiniStat label="Pending" value={pending} tone="amber" />
            <MiniStat label="Needs action" value={reupload + rejected} tone="orange" />
          </div>
          <div className="space-y-1">
            <div className="h-2 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all" style={{ width: `${(approved / total) * 100}%` }} /></div>
            <p className="text-[11px] text-muted-foreground">
              {cleared ? <span className="inline-flex items-center gap-1 text-emerald-600 font-medium"><CheckCircle2 className="h-3.5 w-3.5" />All documents verified</span>
                : [reupload && `${reupload} re-upload requested`, rejected && `${rejected} rejected`].filter(Boolean).join(" · ") || `${Math.round((approved / total) * 100)}% verified`}
            </p>
          </div>
        </div>
      )}

      {docs.loading && !total ? <Loading /> : docs.error ? <ErrorBox message={docs.error} /> : !total ? (
        <div className="rounded-xl border border-dashed p-8 text-center">
          <div className="mx-auto h-11 w-11 rounded-full bg-primary/10 text-primary flex items-center justify-center"><FileText className="h-5 w-5" /></div>
          <p className="mt-3 text-sm font-medium">No documents yet</p>
          <p className="text-xs text-muted-foreground mt-0.5">Upload the applicant's marksheets, ID proof and certificates to start verification.</p>
          <button className={btnPrimary + " mt-4 !h-8 !px-3"} onClick={() => setAdding(true)}><UploadCloud className="h-4 w-4" />Upload first document</button>
        </div>
      ) : (
        <ul className="space-y-2">
          {docs.data.map((d) => (
            <li key={d.id} className="rounded-xl border bg-card p-3 flex flex-wrap items-start gap-3 hover:shadow-sm transition-shadow">
              <FileTile name={d.document_name || d.document_url} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold">{d.document_type}</p><DocPill status={d.status} />
                </div>
                <p className="text-xs text-muted-foreground break-all mt-0.5">{docDisplayName(d)}{d.document_number ? ` · No. ${d.document_number}` : ""}</p>
                {d.remarks && (
                  <p className={"text-xs mt-1.5 rounded-md px-2 py-1 " + (d.status === "rejected" || d.status === "reupload_required" ? "bg-orange-500/10 text-orange-700" : "bg-muted text-muted-foreground")}>
                    {d.remarks}
                  </p>
                )}
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  Added {fmtDate(d.created_at)}{d.uploaded_by ? ` by ${userName(users, d.uploaded_by)}` : ""}
                  {d.verified_at ? ` · Verified ${fmtDate(d.verified_at)}${d.verified_by ? ` by ${userName(users, d.verified_by)}` : ""}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <a href={fileHref(d.document_url)} target="_blank" rel="noreferrer" title="Open file" className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-muted"><ExternalLink className="h-4 w-4" /></a>
                <button title="Verification history" className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-muted" onClick={() => setHistory(d)}><History className="h-4 w-4" /></button>
                {canReupload(d.status) && <button className={btnPrimary + " !h-8 !px-3"} title="Replace this file with a corrected one" onClick={() => setReuploading(d)}><UploadCloud className="h-4 w-4" />Re-upload</button>}
                <button className={btnGhost + " !h-8 !px-3"} disabled={isFinalDoc(d.status)} title={isFinalDoc(d.status) ? (d.status === "rejected" ? "Rejected — re-upload a corrected file to verify again" : "Approved documents are final") : undefined} onClick={() => setVerifying(d)}>Verify</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {adding && <AddDocumentModal applicationId={application.id} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); docs.reload(); }} />}
      {verifying && <VerifyModal doc={verifying} onClose={() => setVerifying(null)} onSaved={() => { setVerifying(null); docs.reload(); }} />}
      {reuploading && <ReuploadModal doc={reuploading} onClose={() => setReuploading(null)} onSaved={() => { setReuploading(null); docs.reload(); }} />}
      {history && <HistoryModal doc={history} users={users} onClose={() => setHistory(null)} />}
    </div>
  );
}

// ───────── add document ─────────
// Upload: POST /college/applications/{id}/documents/upload (multipart, one request).
// Link:   POST /college/applications/documents (JSON, for a file that is already hosted somewhere).
const QUICK_TYPES = ["10th Marksheet", "12th Marksheet", "Aadhaar Card", "Passport-size Photograph", "Transfer Certificate", "Income Certificate"];
const fmtSize = (b: number) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(2)} MB`);

/** Drag-and-drop area. Shows a preview card once a file is chosen. */
function DropZone({ file, onPick }: { file: File | null; onPick: (f: File | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [thumb, setThumb] = useState("");
  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) { setThumb(""); return; }
    const u = URL.createObjectURL(file); setThumb(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const hidden = <input ref={input} type="file" accept={UPLOAD_ACCEPT} className="hidden" onChange={(e) => { onPick(e.target.files?.[0] ?? null); e.target.value = ""; }} />;

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
        {thumb ? <img src={thumb} alt="" className="h-12 w-12 rounded-lg object-cover border" /> : <FileTile name={file.name} size="lg" />}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium truncate">{file.name}</p>
          <p className="text-xs text-muted-foreground">{fmtSize(file.size)} · ready to upload</p>
        </div>
        <button type="button" className={btnGhost + " !h-8 !px-3"} onClick={() => input.current?.click()}>Change</button>
        <button type="button" aria-label="Remove file" className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-muted text-muted-foreground" onClick={() => onPick(null)}><X className="h-4 w-4" /></button>
        {hidden}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => input.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); onPick(e.dataTransfer.files?.[0] ?? null); }}
      className={"w-full rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring " + (drag ? "border-primary bg-primary/10" : "border-border hover:border-primary/50 hover:bg-muted/40")}
    >
      <div className={"mx-auto h-11 w-11 rounded-full flex items-center justify-center transition-colors " + (drag ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary")}><UploadCloud className="h-5 w-5" /></div>
      <p className="mt-3 text-sm font-medium">{drag ? "Drop the file to select it" : <>Drag &amp; drop a file here, or <span className="text-primary underline underline-offset-2">browse</span></>}</p>
      <p className="mt-1 text-xs text-muted-foreground">PDF, JPG or PNG · up to {UPLOAD_MAX_MB} MB</p>
      {hidden}
    </button>
  );
}

function AddDocumentModal({ applicationId, onClose, onSaved }: { applicationId: number; onClose: () => void; onSaved: () => void }) {
  const [mode, setMode] = useState<"upload" | "link">("upload");
  const [type, setType] = useState("");
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [remarks, setRemarks] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  function pick(f: File | null) {
    setErr("");
    if (!f) return setFile(null);
    const problem = checkUploadFile(f);
    if (problem) { setFile(null); return setErr(problem); }
    setFile(f);
  }

  async function save() {
    setErr("");
    const docType = type.trim();
    if (docType.length < 2) return setErr("Document type must contain at least 2 characters");
    if (docType.length > 100) return setErr("Document type cannot exceed 100 characters");
    setBusy(true);
    try {
      if (mode === "upload") {
        if (!file) throw new Error("Choose a file first");
        await api.upload(applicationId, { document_type: docType, file, ...(number.trim() ? { document_number: number.trim() } : {}), ...(remarks.trim() ? { remarks: remarks.trim() } : {}) });
      } else {
        const document_url = url.trim();
        if (!document_url) throw new Error("Paste the file link first");
        const document_name = name.trim() || decodeURIComponent(document_url.split("?")[0].split("/").pop() || "");
        if (document_name.length < 2) throw new Error("Enter a document name");
        await api.create({ college_application_id: applicationId, document_type: docType, document_name, document_url, ...(number.trim() ? { document_number: number.trim() } : {}) });
      }
      toast.success("Document submitted for verification");
      onSaved();
    } catch (e: any) { setErr(e?.message ?? "Could not add document"); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title="Add document" width="max-w-xl"
      footer={<>
        <button className={btnGhost} disabled={busy} onClick={onClose}>Cancel</button>
        <button className={btnPrimary} disabled={busy || (mode === "upload" ? !file : !url.trim()) || type.trim().length < 2} onClick={save}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === "upload" ? <UploadCloud className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
          {busy ? "Submitting…" : mode === "upload" ? "Upload & submit" : "Submit document"}
        </button>
      </>}>
      {err && <ErrorBox message={err} />}

      {/* 1 · what is it */}
      <Field label="Document type *">
        <input className={inputCls} list="college-doc-types" value={type} maxLength={100} onChange={(e) => setType(e.target.value)} placeholder="Choose a quick option below or type your own" autoComplete="off" />
        <datalist id="college-doc-types">{DOCUMENT_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {QUICK_TYPES.map((t) => (
            <button key={t} type="button" onClick={() => setType(t)} className={"rounded-full border px-2.5 py-1 text-xs transition-colors " + (type === t ? "border-primary bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:border-primary/40 hover:text-foreground")}>{t}</button>
          ))}
        </div>
      </Field>

      {/* 2 · how to add it */}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 text-sm">
        {([["upload", "Upload file", UploadCloud], ["link", "Paste link", Link2]] as const).map(([k, text, Icon]) => (
          <button key={k} type="button" onClick={() => { setMode(k); setErr(""); }} className={"inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium transition " + (mode === k ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground")}><Icon className="h-4 w-4" />{text}</button>
        ))}
      </div>

      {mode === "upload" ? <DropZone file={file} onPick={pick} /> : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="File link *" className="sm:col-span-2"><input className={inputCls} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" /></Field>
          <Field label="Document name" className="sm:col-span-2"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Defaults to the file name in the link" /></Field>
        </div>
      )}

      {/* 3 · extra details */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Document number"><input className={inputCls} value={number} onChange={(e) => setNumber(e.target.value)} placeholder="Roll no., ID no. …" /></Field>
        {mode === "upload" && <Field label="Remarks"><input className={inputCls} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional note for the verifier" /></Field>}
      </div>
    </Modal>
  );
}

// ───────── re-upload ─────────
// POST /college/applications/documents/{id}/reupload (multipart) — only for rejected / re-upload-required documents.
// The record goes back to "pending" and the previous verification is cleared.
function ReuploadModal({ doc, onClose, onSaved }: { doc: ApplicationDocument; onClose: () => void; onSaved: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [remarks, setRemarks] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  function pick(f: File | null) {
    setErr("");
    if (!f) return setFile(null);
    const problem = checkUploadFile(f);
    if (problem) { setFile(null); return setErr(problem); }
    setFile(f);
  }
  async function save() {
    setErr("");
    if (!file) return setErr("Choose a file first");
    setBusy(true);
    try {
      await api.reupload(doc.id, { file, ...(remarks.trim() ? { remarks: remarks.trim() } : {}) });
      toast.success("Document re-uploaded — sent for verification again");
      onSaved();
    } catch (e: any) { setErr(e?.message ?? "Could not re-upload the document"); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={`Re-upload · ${doc.document_type}`} width="max-w-xl"
      footer={<>
        <button className={btnGhost} disabled={busy} onClick={onClose}>Cancel</button>
        <button className={btnPrimary} disabled={busy || !file} onClick={save}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}{busy ? "Uploading…" : "Re-upload & submit"}</button>
      </>}>
      {err && <ErrorBox message={err} />}
      <div className="flex items-center gap-2 text-sm"><DocPill status={doc.status} /><span className="text-muted-foreground truncate">{docDisplayName(doc)}</span></div>
      {doc.remarks && <p className="text-xs rounded-md px-2 py-1.5 bg-orange-500/10 text-orange-700"><span className="font-medium">Verifier's note: </span>{doc.remarks}</p>}
      <DropZone file={file} onPick={pick} />
      <Field label="Remarks"><input className={inputCls} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional — what changed in the new file" /></Field>
      <p className="text-xs text-muted-foreground">The old file is replaced and the document returns to “Pending” for verification.</p>
    </Modal>
  );
}

// ───────── verify ─────────
function VerifyModal({ doc, onClose, onSaved }: { doc: ApplicationDocument; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState<VerifyAction>("approved");
  const [remarks, setRemarks] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const needsRemarks = status !== "approved";

  async function save() {
    setErr("");
    if (needsRemarks && !remarks.trim()) return setErr("Remarks are required for rejection or a re-upload request");
    setBusy(true);
    try {
      await api.verify(doc.id, { status, ...(remarks.trim() ? { remarks: remarks.trim() } : {}) });
      toast.success(status === "approved" ? "Document approved" : status === "rejected" ? "Document rejected" : "Re-upload requested");
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={`Verify · ${doc.document_type}`}
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save</button></>}>
      {err && <ErrorBox message={err} />}
      <div className="flex items-center justify-between gap-2 text-sm">
        <div className="min-w-0"><p className="truncate">{doc.document_name}</p><div className="mt-1"><DocPill status={doc.status} /></div></div>
        <a href={fileHref(doc.document_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline shrink-0">Open file<ExternalLink className="h-3.5 w-3.5" /></a>
      </div>
      <Field label="Decision *">
        <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as VerifyAction)}>
          {VERIFY_ACTIONS.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
      </Field>
      <Field label={needsRemarks ? "Remarks *" : "Remarks"}><textarea rows={3} className={inputCls + " !h-auto py-2"} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder={needsRemarks ? "Tell the applicant what is wrong or what to upload again" : "Optional"} /></Field>
      {status === "rejected" && <p className="text-xs text-orange-600">A rejected document cannot be verified again, but a corrected file can still be re-uploaded. Choose “Reupload required” to ask for a new copy and keep it open for verification.</p>}
      {status === "approved" && <p className="text-xs text-muted-foreground">Approved documents cannot be verified again.</p>}
    </Modal>
  );
}

// ───────── history ─────────
function HistoryModal({ doc, users, onClose }: { doc: ApplicationDocument; users: StaffUser[]; onClose: () => void }) {
  const h = useLoad(() => api.history(doc.id), [] as DocumentActivity[], [doc.id]);
  return (
    <Modal open onClose={onClose} title={`History · ${doc.document_type}`} footer={<button className={btnGhost} onClick={onClose}>Close</button>}>
      {h.loading ? <Loading /> : h.error ? <ErrorBox message={h.error} /> : !h.data.length ? <p className="text-sm text-muted-foreground">No history yet.</p> : (
        <ol className="relative border-l ml-2 space-y-4">
          {h.data.map((a) => (
            <li key={a.id} className="ml-4">
              <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-primary" />
              <p className="text-sm font-medium">{label(a.action)}{a.new_status && <span className="ml-2 text-xs text-muted-foreground">{a.old_status ? `${label(a.old_status)} → ` : ""}{label(a.new_status)}</span>}</p>
              {a.remarks && <p className="text-sm text-muted-foreground">{a.remarks}</p>}
              <p className="text-xs text-muted-foreground">{fmtDate(a.created_at)}{a.performed_by ? ` · ${userName(users, a.performed_by)}` : ""}</p>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}