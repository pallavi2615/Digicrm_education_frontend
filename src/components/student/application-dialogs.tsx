// src/components/student/application-dialogs.tsx
// Shared by the Applications page and the student profile page.
//   ApplicationDialog -> GET /applications/{id} (status + documents), PATCH /applications/{id}/status,
//                        POST /applications/{id}/documents, PATCH /documents/{id}/verify, DELETE /documents/{id}
//   EnrollDialog      -> POST /applications/{id}/enroll (only for an ACCEPTED application)
// The dialog tells the agent what to do next ("Next step" box), highlights the recommended button and lets them
// upload a real file (the file goes to DOC_UPLOAD_ENDPOINT, the returned URL is then saved on the application).
import { useState } from "react";
import { FileText, Check, GraduationCap, Trash2, Plus, Upload, Link2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, Loading, Empty, ErrorBox, Notice, PromptModal, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { AppStatusBadge, DocStatusBadge, useLoad } from "@/components/student/ui";
import { apiUpload, API_URL } from "@/lib/api";
import { studentApi, APP_FLOW, APP_STATUS_LABEL, BATCHES, BRANCHES, fmtMoney, type Application, type AppStatus, type Doc } from "@/lib/student-api";

/** Generic file-upload endpoint of your backend. It must accept multipart field "file" and answer { url, name }.
 *  (This is the one the lead schedules already use. Point it at a student-specific upload endpoint if you add one.) */
export const DOC_UPLOAD_ENDPOINT = "/api/v1/lead-schedules/upload";
const MAX_MB = 5;
const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp";
const EXTRA_DOC_TYPES = ["Transfer Certificate", "Character Certificate", "Income Certificate", "Caste Certificate", "Migration Certificate", "Medical Certificate"];

const fileHref = (u: string) => (/^https?:\/\//i.test(u) ? u : `${API_URL}${u.startsWith("/") ? "" : "/"}${u}`);
const fmtSize = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Plain-words label of a status move, depending on where the application is now. */
export function moveLabel(from: AppStatus, to: AppStatus): string {
  if (from === "rejected" && to === "submitted") return "Reopen";
  if (to === "docs_pending") return from === "under_review" ? "Need more documents" : "Ask for documents";
  if (to === "under_review") return from === "offer_sent" ? "Withdraw offer" : "Start review";
  if (to === "submitted") return "Back to Submitted";
  if (to === "offer_sent") return "Send offer";
  if (to === "accepted") return "Mark accepted";
  if (to === "rejected") return "Reject";
  return APP_STATUS_LABEL[to];
}
/** The move we recommend from each status (shown as the highlighted button). */
export const RECOMMENDED_MOVE: Partial<Record<AppStatus, AppStatus>> = {
  submitted: "under_review", docs_pending: "under_review", under_review: "offer_sent", offer_sent: "accepted",
};
/** One line telling the agent what to do with an application (used in the table and in the dialog). */
export function nextStepHint(a: { status: AppStatus; docs_uploaded: number; docs_total: number }): string {
  const missing = Math.max(0, a.docs_total - a.docs_uploaded);
  switch (a.status) {
    case "submitted":
    case "docs_pending": return missing ? `Collect ${missing} more document${missing > 1 ? "s" : ""}` : "All documents in. Start the review";
    case "under_review": return "Verify each document, then send the offer";
    case "offer_sent": return "Waiting for the student’s reply";
    case "accepted": return "Enroll the student (batch and fee)";
    case "rejected": return "Closed. Reopen if the student comes back";
  }
}

function useAction() {
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string, after?: () => void) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); after?.(); }
    catch (e: any) { toast.error(e?.message ?? "Something went wrong"); }
    finally { setBusy(false); }
  };
  return { busy, run };
}

export function ApplicationDialog({ applicationId, studentName, onClose, onChanged }: {
  applicationId: number; studentName?: string; onClose: () => void; onChanged: () => void;
}) {
  const { data: a, loading, error, reload } = useLoad(() => studentApi.getApplication(applicationId), null as Awaited<ReturnType<typeof studentApi.getApplication>> | null);
  const [rejectApp, setRejectApp] = useState(false);
  const [rejectDoc, setRejectDoc] = useState<Doc | null>(null);
  const [upload, setUpload] = useState<{ type: string; fixed: boolean } | null>(null);
  const [upMode, setUpMode] = useState<"file" | "link">("file");
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const { busy, run } = useAction();
  const both = () => { reload(); onChanged(); };

  const openUpload = (type: string, fixed: boolean) => { setUpload({ type, fixed }); setUpMode("file"); setFile(null); setUrl(""); };
  const closeUpload = () => { setUpload(null); setFile(null); setUrl(""); };
  function chooseFile(f: File | undefined) {
    if (!f) return;
    if (f.size > MAX_MB * 1048576) return toast.error(`File is too large (${fmtSize(f.size)}). Maximum is ${MAX_MB} MB`);
    if (!/\.(pdf|jpe?g|png|webp)$/i.test(f.name)) return toast.error("Only PDF, JPG, PNG or WebP files are allowed");
    setFile(f);
  }

  if (loading && !a) return <Modal open onClose={onClose} title="Application"><Loading /></Modal>;
  if (!a) return <Modal open onClose={onClose} title="Application"><ErrorBox message={error || "Application not found"} /></Modal>;

  const locked = a.status === "accepted" || a.status === "rejected";
  const verified = a.documents.filter((d) => d.status === "VERIFIED").length;
  const unverified = a.documents.length - verified;
  const missing = Math.max(0, a.docs_total - a.docs_uploaded);
  const move = (to: AppStatus) => (to === "rejected" ? setRejectApp(true) : run(() => studentApi.setApplicationStatus(a.id, to), `Moved to ${APP_STATUS_LABEL[to]}`, both));
  const recommended = RECOMMENDED_MOVE[a.status];

  // What the agent should do right now, in plain words
  const guide: { tone: "info" | "success" | "warn"; text: string } =
    a.status === "rejected" ? { tone: "warn", text: "This application is rejected. Click “Reopen” if the student wants to continue." }
    : a.status === "accepted" ? (a.enrollment ? { tone: "success", text: `Done. The student is enrolled (${a.enrollment.enrollment_number}).` } : { tone: "info", text: "The student accepted the offer. Click “Enroll student” to give them a batch and start fee collection." })
    : a.status === "offer_sent" ? { tone: "info", text: "Offer sent. When the student agrees click “Mark accepted”. If they want to change something click “Withdraw offer”." }
    : a.status === "under_review" ? { tone: "info", text: unverified > 0 ? `Open each uploaded document and click “Verify” (${unverified} left). “Send offer” unlocks when all are verified.` : "All documents are verified. Click “Send offer”." }
    : { tone: "info", text: missing > 0 ? `Upload the ${missing} missing document${missing > 1 ? "s" : ""} below (use “Upload file”). Then click “Start review”.` : "All documents are uploaded. Click “Start review”." };

  async function saveUpload() {
    if (!upload) return;
    const type = upload.type.trim();
    if (!type) return toast.error("Enter the document type");
    setSaving(true);
    try {
      let file_url = url.trim();
      let file_name: string | null = null;
      if (upMode === "file") {
        if (!file) throw new Error("Choose a file first");
        const fd = new FormData();
        fd.append("file", file);
        const up = await apiUpload<{ url?: string; name?: string }>(DOC_UPLOAD_ENDPOINT, fd);
        if (!up?.url) throw new Error("Upload failed: the server did not return a file URL");
        file_url = up.url; file_name = up.name || file.name;
      } else {
        if (!file_url) throw new Error("Paste the file link first");
        file_name = decodeURIComponent(file_url.split("?")[0].split("/").pop() || "") || null;
      }
      await studentApi.uploadDocument(a!.id, { document_type: type, file_url, file_name });
      toast.success(`${type} uploaded`);
      closeUpload(); both();
    } catch (e: any) { toast.error(e?.message ?? "Upload failed"); } finally { setSaving(false); }
  }

  return (
    <Modal open onClose={onClose} title={`${a.application_number}${studentName ? ` · ${studentName}` : ""}`} width="max-w-2xl"
      footer={a.status === "accepted" && !a.enrollment ? <button className={btnPrimary} onClick={() => setEnrollOpen(true)}><GraduationCap className="h-4 w-4" /> Enroll student</button> : undefined}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium">{a.course}</p>
          <p className="text-xs text-muted-foreground">{[a.branch, a.counsellor, a.scholarship && `Scholarship: ${a.scholarship}`, a.score_pct != null && `Score ${a.score_pct}%`].filter(Boolean).join(" · ")}</p>
        </div>
        <AppStatusBadge status={a.status} />
      </div>
      {a.rejection_reason && <Notice tone="warn">Rejected: {a.rejection_reason}</Notice>}
      <Notice tone={guide.tone}><b>Next step:</b> {guide.text}</Notice>

      {APP_FLOW[a.status].length > 0 && (
        <div>
          <p className="text-xs text-muted-foreground mb-2">Change status</p>
          <div className="flex flex-wrap gap-2">
            {APP_FLOW[a.status].map((to) => {
              const blocked = to === "offer_sent" && unverified > 0;
              const cls = to === recommended ? btnPrimary : btnGhost + (to === "rejected" ? " !text-red-600" : "");
              return (
                <button key={to} disabled={busy || blocked} className={cls} onClick={() => move(to)}
                  title={blocked ? `Verify all documents first (${unverified} left)` : undefined}>{moveLabel(a.status, to)}</button>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-sm font-semibold">Documents <span className="font-normal text-muted-foreground">· {a.docs_uploaded}/{a.docs_total} uploaded · {verified} verified</span></h4>
          {!locked && <button className={btnGhost + " !h-8"} onClick={() => openUpload("", false)}><Plus className="h-3.5 w-3.5" /> Add another document</button>}
        </div>
        {a.documents.length === 0 ? <Empty text="No documents on this application" /> : (
          <ul className="divide-y rounded-lg border">
            {a.documents.map((d) => (
              <li key={d.id} className="p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium flex items-center gap-2">{d.document_type} <DocStatusBadge status={d.status} /></p>
                    <p className="text-xs text-muted-foreground truncate">
                      {d.file_url
                        ? <a href={fileHref(d.file_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">{d.file_name || "View file"}<ExternalLink className="h-3 w-3" /></a>
                        : "Not uploaded yet"}
                      {d.rejection_reason && <span className="text-red-600"> — {d.rejection_reason}</span>}
                    </p>
                  </div>
                </div>
                {!locked && (
                  <div className="flex gap-1.5 shrink-0">
                    {(!d.file_url || d.status === "REJECTED") && <button className={btnPrimary + " !h-8 !px-3 text-xs"} onClick={() => openUpload(d.document_type, true)}><Upload className="h-3.5 w-3.5" /> {d.status === "REJECTED" ? "Upload again" : "Upload file"}</button>}
                    {d.file_url && d.status === "UPLOADED" && <>
                      <button className={btnGhost + " !h-8 text-emerald-600"} disabled={busy} onClick={() => run(() => studentApi.verifyDocument(d.id, "VERIFIED"), "Document verified", both)} title="The document is correct"><Check className="h-3.5 w-3.5" /> Verify</button>
                      <button className={btnGhost + " !h-8 !text-red-600"} onClick={() => setRejectDoc(d)} title="The document is wrong or unclear: ask the student to upload again">Reject</button>
                    </>}
                    <button className={btnGhost + " !h-8"} title="Delete document" aria-label="Delete document" disabled={busy}
                      onClick={() => { if (window.confirm(`Delete “${d.document_type}”?`)) run(() => studentApi.deleteDocument(d.id), "Document deleted", both); }}><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <PromptModal open={rejectApp} title="Reject application" label="Rejection reason" minLength={3} submitLabel="Reject" onClose={() => setRejectApp(false)}
        onSubmit={async (r) => { await studentApi.setApplicationStatus(a.id, "rejected", r); toast.success("Application rejected"); setRejectApp(false); both(); }} />
      <PromptModal open={!!rejectDoc} title="Reject document" label="Reason (the student will see what to fix)" minLength={3} submitLabel="Reject" hint="The application moves back to “Docs pending” so the student can upload this document again." onClose={() => setRejectDoc(null)}
        onSubmit={async (r) => { await studentApi.verifyDocument(rejectDoc!.id, "REJECTED", r); toast.success("Document rejected"); setRejectDoc(null); both(); }} />

      <Modal open={!!upload} onClose={closeUpload} title={upload?.fixed ? `Upload ${upload.type}` : "Add another document"}
        footer={<><button className={btnGhost} onClick={closeUpload}>Cancel</button>
          <button className={btnPrimary} disabled={saving || !upload?.type.trim() || (upMode === "file" ? !file : !url.trim())} onClick={saveUpload}>{saving ? "Uploading…" : "Upload"}</button></>}>
        {!upload?.fixed && (
          <Field label="Document name *">
            <input className={inputCls} list="extra-doc-types" placeholder="e.g. Transfer Certificate" value={upload?.type ?? ""} onChange={(e) => setUpload((u) => u && { ...u, type: e.target.value })} />
            <datalist id="extra-doc-types">{EXTRA_DOC_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
          </Field>
        )}
        <div className="inline-flex rounded-lg border p-0.5 text-xs">
          {([["file", "Upload file", Upload], ["link", "Paste link", Link2]] as const).map(([k, label, Icon]) => (
            <button key={k} type="button" onClick={() => setUpMode(k)}
              className={"inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors " + (upMode === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
        {upMode === "file" ? (
          <label className="flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed p-6 text-center cursor-pointer hover:bg-muted/30"
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); chooseFile(e.dataTransfer.files?.[0]); }}>
            <Upload className="h-6 w-6 text-muted-foreground" />
            {file ? <><span className="text-sm font-medium break-all">{file.name}</span><span className="text-xs text-muted-foreground">{fmtSize(file.size)} · click to choose a different file</span></>
              : <><span className="text-sm font-medium">Click to choose a file, or drop it here</span><span className="text-xs text-muted-foreground">PDF, JPG, PNG or WebP · up to {MAX_MB} MB</span></>}
            <input type="file" accept={ACCEPT} className="hidden" onChange={(e) => { chooseFile(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        ) : (
          <Field label="File link"><input className={inputCls} placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
        )}
      </Modal>
      {enrollOpen && <EnrollDialog application={a} onClose={() => setEnrollOpen(false)} onDone={() => { setEnrollOpen(false); both(); }} />}
    </Modal>
  );
}

export function EnrollDialog({ application: a, onClose, onDone }: { application: Application; onClose: () => void; onDone: () => void }) {
  const { data: s, loading } = useLoad(() => studentApi.getStudent(a.student_id), null as Awaited<ReturnType<typeof studentApi.getStudent>> | null);
  const [batch, setBatch] = useState<string | null>(null);
  const [branch, setBranch] = useState<string | null>(null);
  const [join, setJoin] = useState("");
  const [fee, setFee] = useState<string | null>(null);
  const { busy, run } = useAction();
  const feeVal = fee ?? String(s?.fee_total || "");
  const paid = s?.fee_paid ?? 0;
  const save = () => {
    if (feeVal !== "" && Number(feeVal) < paid) return toast.error(`Total fee cannot be less than the amount already paid (${fmtMoney(paid)})`);
    run(() => studentApi.enroll(a.id, { batch: (batch ?? s?.batch) || null, branch: (branch ?? a.branch) || null, joining_date: join || null, fee_total: feeVal === "" ? null : Number(feeVal) }), "Student enrolled", onDone);
  };
  return (
    <Modal open onClose={onClose} title={`Enroll ${s?.name ?? ""}`}
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={save} disabled={busy || loading}>{busy ? "Enrolling…" : "Enroll"}</button></>}>
      {loading ? <Loading /> : (
        <>
          <p className="text-sm text-muted-foreground">{a.course} · {a.application_number}</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Batch"><input list="enroll-batches" className={inputCls} value={batch ?? s?.batch ?? ""} onChange={(e) => setBatch(e.target.value)} /><datalist id="enroll-batches">{BATCHES.map((b) => <option key={b} value={b} />)}</datalist></Field>
            <Field label="Branch"><select className={inputCls} value={branch ?? a.branch ?? ""} onChange={(e) => setBranch(e.target.value)}><option value="">—</option>{[...new Set([a.branch, ...BRANCHES].filter(Boolean))].map((b) => <option key={b}>{b}</option>)}</select></Field>
            <Field label="Joining date"><input type="date" className={inputCls} value={join} onChange={(e) => setJoin(e.target.value)} /></Field>
            <Field label="Final fee (after scholarship)"><input type="number" min={0} className={inputCls} value={feeVal} onChange={(e) => setFee(e.target.value)} /></Field>
          </div>
          <p className="text-xs text-muted-foreground">Already paid: {fmtMoney(paid)}. Leave the fee as is to keep the current total. The final fee cannot be lower than the amount paid.</p>
        </>
      )}
    </Modal>
  );
}
