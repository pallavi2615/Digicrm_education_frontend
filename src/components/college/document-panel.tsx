// Documents & eligibility verification for one college application (shown inside the application detail dialog).
import { useState, type ReactNode } from "react";
import { FileText, Image as ImageIcon, ExternalLink, History, ShieldCheck, Loader2, CheckCircle2, Info } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, Pill, Loading, ErrorBox, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { API_URL } from "@/lib/api";
import {
  collegeDocumentApi as api, VERIFY_ACTIONS, docDisplayName, needsStudentAction,
  type ApplicationDocument, type DocumentHistory, type VerifyAction,
} from "@/lib/college-application-document.api";
import type { CollegeApplication } from "@/lib/college-application.api";
import type { StaffUser } from "@/lib/college.api";
import { fmtDate, label, userName } from "@/components/college/application-utils";

const fileHref = (u: string | null | undefined) => !u ? "#" : (/^https?:\/\//i.test(u) ? u : `${API_URL}${u.startsWith("/") ? "" : "/"}${u}`);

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
  const [verifying, setVerifying] = useState<ApplicationDocument | null>(null);
  const [history, setHistory] = useState<ApplicationDocument | null>(null);

  const count = (st: string) => docs.data.filter((d) => d.status === st).length;
  const approved = count("approved"), pending = count("pending"), reupload = count("reupload_required"), rejected = count("rejected");
  const total = docs.data.length;
  const cleared = total > 0 && approved === total;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" />Documents &amp; eligibility</p>
        <button className={btnGhost + " !h-8 !px-3"} onClick={docs.reload} disabled={docs.loading}>{docs.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Refresh"}</button>
      </div>

      <p className="flex items-start gap-2 text-xs rounded-lg bg-muted px-3 py-2 text-muted-foreground">
        <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
        Documents are uploaded in Student Management. Here you only review them — approve, reject or ask for a re-upload. The student / agent sees your remarks there.
      </p>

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
          <p className="mt-3 text-sm font-medium">No uploaded documents yet</p>
          <p className="text-xs text-muted-foreground mt-0.5">Documents appear here once they are uploaded for this application in Student Management.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {docs.data.map((d) => (
            <li key={d.id} className="rounded-xl border bg-card p-3 flex flex-wrap items-start gap-3 hover:shadow-sm transition-shadow">
              <FileTile name={d.file_name || d.document_name || d.file_url || ""} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold">{d.document_type}</p><DocPill status={d.status} />
                </div>
                <p className="text-xs text-muted-foreground break-all mt-0.5">{docDisplayName(d)}</p>
                {(d.remarks || d.rejection_reason) && (
                  <p className={"text-xs mt-1.5 rounded-md px-2 py-1 " + (needsStudentAction(d.status) ? "bg-orange-500/10 text-orange-700" : "bg-muted text-muted-foreground")}>
                    {d.remarks || d.rejection_reason}
                  </p>
                )}
                {needsStudentAction(d.status) && <p className="text-[11px] text-orange-600 mt-1">Waiting for a corrected file from Student Management.</p>}
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  Uploaded {fmtDate(d.created_at)}{d.uploaded_by ? ` by ${userName(users, d.uploaded_by)}` : ""}
                  {d.verified_at ? ` · Reviewed ${fmtDate(d.verified_at)}${d.verified_by ? ` by ${userName(users, d.verified_by)}` : ""}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <a href={fileHref(d.file_url || d.document_url)} target="_blank" rel="noreferrer" title="Open file" className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-muted"><ExternalLink className="h-4 w-4" /></a>
                <button title="Verification history" className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-muted" onClick={() => setHistory(d)}><History className="h-4 w-4" /></button>
                <button className={btnGhost + " !h-8 !px-3"} onClick={() => setVerifying(d)}>{d.status === "pending" ? "Verify" : "Review again"}</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {verifying && <VerifyModal doc={verifying} onClose={() => setVerifying(null)} onSaved={() => { setVerifying(null); docs.reload(); }} />}
      {history && <HistoryModal doc={history} onClose={() => setHistory(null)} />}
    </div>
  );
}

// ───────── verify ─────────
// PATCH /college/applications/documents/{id}/verify  { status, remarks }
// The same row is updated in Student Management, so the student / agent sees the result immediately.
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
    } catch (e: any) { setErr(e?.message ?? "Could not save the decision"); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={`Verify · ${doc.document_type}`}
      footer={<><button className={btnGhost} onClick={onClose} disabled={busy}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save</button></>}>
      {err && <ErrorBox message={err} />}
      <div className="flex items-center justify-between gap-2 text-sm">
        <div className="min-w-0"><p className="truncate">{docDisplayName(doc)}</p><div className="mt-1"><DocPill status={doc.status} /></div></div>
        <a href={fileHref(doc.file_url || doc.document_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline shrink-0">Open file<ExternalLink className="h-3.5 w-3.5" /></a>
      </div>
      <Field label="Decision *">
        <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as VerifyAction)}>
          {VERIFY_ACTIONS.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
      </Field>
      <Field label={needsRemarks ? "Remarks *" : "Remarks"}><textarea rows={3} className={inputCls + " !h-auto py-2"} value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={2000} placeholder={needsRemarks ? "Tell the student / agent what is wrong or what to upload again" : "Optional (not saved for approvals)"} /></Field>
      {status === "rejected" && <p className="text-xs text-orange-600">The student / agent will see these remarks and can upload a corrected file in Student Management. The application moves back to “Docs pending”.</p>}
      {status === "reupload_required" && <p className="text-xs text-orange-600">Asks for a new copy of this document. The application moves back to “Docs pending”.</p>}
    </Modal>
  );
}

// ───────── history ─────────
// GET /college/applications/documents/{id}/history — the backend does not keep a verification log;
// it returns { message, history: [], current_document }. Show the current review state instead.
function HistoryModal({ doc, onClose }: { doc: ApplicationDocument; onClose: () => void }) {
  const h = useLoad(() => api.history(doc.id), null as DocumentHistory | null, [doc.id]);
  const cur = h.data?.current_document;
  return (
    <Modal open onClose={onClose} title={`History · ${doc.document_type}`} footer={<button className={btnGhost} onClick={onClose}>Close</button>}>
      {h.loading ? <Loading /> : h.error ? <ErrorBox message={h.error} /> : cur && (
        <div className="space-y-3 text-sm">
          <div className="rounded-xl border p-3 space-y-1.5">
            <div className="flex items-center gap-2"><span className="font-medium">Current status</span><DocPill status={cur.status} /></div>
            {(cur.remarks || cur.rejection_reason) && <p className="text-muted-foreground">{cur.remarks || cur.rejection_reason}</p>}
            <p className="text-xs text-muted-foreground">
              Uploaded {fmtDate(cur.created_at)}{cur.verified_at ? ` · Reviewed ${fmtDate(cur.verified_at)}` : " · Not reviewed yet"}
            </p>
          </div>
          {!h.data!.history.length && <p className="text-xs text-muted-foreground">{h.data!.message}</p>}
        </div>
      )}
    </Modal>
  );
}
