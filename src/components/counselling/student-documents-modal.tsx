// Application documents of one student, for the counselling team.  GET /counselling/students/{id}/documents?college_id=
import { ExternalLink, FileText } from "lucide-react";
import { Modal, Loading, Empty, ErrorBox, Notice, btnGhost } from "@/components/fintech/ui";
import { DocStatusBadge, useLoad } from "@/components/student/ui";
import { CollegePicker, useCollegePicker } from "@/components/counselling/college-picker";
import { API_URL } from "@/lib/api";
import { counsellingApi, fmtDateTime, type CounsellingDocument } from "@/lib/counselling.api";
import type { DocStatus } from "@/lib/student-api";

const fileHref = (u: string) => (/^https?:\/\//i.test(u) ? u : `${API_URL}${u.startsWith("/") ? "" : "/"}${u}`);

export function StudentDocumentsModal({ studentId, studentName, collegeId, onClose }: { studentId: number; studentName?: string; collegeId?: number; onClose: () => void }) {
  // The backend needs a college for access checks. When the caller does not know it, let the user pick it.
  const pick = useCollegePicker(collegeId ? String(collegeId) : "");
  const docs = useLoad(
    () => (pick.ready ? counsellingApi.studentDocuments(studentId, pick.id) : Promise.resolve([] as CounsellingDocument[])),
    [] as CounsellingDocument[], [studentId, pick.id, pick.ready],
  );
  return (
    <Modal open onClose={onClose} title={`Documents${studentName ? ` · ${studentName}` : ""}`} width="max-w-2xl" footer={<button className={btnGhost} onClick={onClose}>Close</button>}>
      {!collegeId && <CollegePicker p={pick} />}
      {!pick.ready ? <Notice tone="info">Select a college to see the documents.</Notice>
        : docs.loading ? <Loading /> : docs.error ? <ErrorBox message={docs.error} />
        : !docs.data.length ? <Empty text="No application documents for this student" /> : (
          <ul className="divide-y rounded-lg border">
            {docs.data.map((d) => (
              <li key={d.id} className="p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex items-start gap-2">
                  <FileText className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium flex items-center gap-2">{d.document_type} <DocStatusBadge status={(d.status || "PENDING") as DocStatus} /></p>
                    <p className="text-xs text-muted-foreground truncate">
                      {d.file_url ? <a href={fileHref(d.file_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">{d.file_name || "View file"}<ExternalLink className="h-3 w-3" /></a> : "Not uploaded yet"}
                      {d.uploaded_at ? ` · Uploaded ${fmtDateTime(d.uploaded_at)}` : ""}
                    </p>
                    {d.rejection_reason && <p className="text-xs text-red-600 mt-0.5">{d.rejection_reason}</p>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
    </Modal>
  );
}
