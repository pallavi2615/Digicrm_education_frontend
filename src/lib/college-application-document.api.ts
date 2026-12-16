// src/lib/college-application-document.api.ts
// "College Document & Eligibility Verification" (router prefix /college, mounted at /api/v1).
//   POST   /college/applications/{application_id}/documents/upload upload a real file (multipart) -> creates the record
//   POST   /college/applications/documents                          submit a document record from an existing link (JSON)
//   GET    /college/applications/{application_id}/documents         list (status, document_type, skip, limit)
//   GET    /college/applications/documents/{document_id}            one document
//   PATCH  /college/applications/documents/{document_id}/verify     approve / reject / request re-upload
//   GET    /college/applications/documents/{document_id}/history    verification history
//   POST   /college/applications/documents/{document_id}/reupload  replace the file of a rejected / re-upload-required document (multipart) -> back to "pending"
import { apiFetch, apiUpload } from "@/lib/api";

const BASE = "/api/v1/college/applications";

const qs = (p: Record<string, unknown>) => {
  const q = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && q.set(k, String(v)));
  const s = q.toString();
  return s ? `?${s}` : "";
};
const send = <T,>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`${BASE}${path}`, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });

// ── enums ──
export const DOC_STATUSES = ["pending", "approved", "rejected", "reupload_required"] as const;
/** Values accepted by PATCH /verify. */
export const VERIFY_ACTIONS = ["approved", "rejected", "reupload_required"] as const;
/** approved / rejected cannot be verified again (backend 400). A rejected / reupload_required document goes back to "pending" after a re-upload and can then be verified again. */
export const FINAL_DOC_STATUSES = ["approved", "rejected"] as const;

export type DocStatus = (typeof DOC_STATUSES)[number];
export type VerifyAction = (typeof VERIFY_ACTIONS)[number];
export const isFinalDoc = (s: string) => (FINAL_DOC_STATUSES as readonly string[]).includes(s);
/** Only rejected / reupload_required documents can be re-uploaded (backend 400 otherwise). */
export const REUPLOAD_STATUSES = ["rejected", "reupload_required"] as const;
export const canReupload = (s: string) => (REUPLOAD_STATUSES as readonly string[]).includes(s);

/** Suggested document types (the field also accepts any typed value). */
export const DOCUMENT_TYPES = [
  "10th Marksheet", "12th Marksheet", "Graduation Marksheet", "Entrance Exam Scorecard",
  "Aadhaar Card", "PAN Card", "Passport", "Passport-size Photograph", "Signature",
  "Transfer Certificate", "Migration Certificate", "Character Certificate", "Gap Certificate",
  "Caste Certificate", "Income Certificate", "Domicile Certificate", "Medical Certificate",
];

// ── upload rules (mirror validate_file() in the backend) ──
export const UPLOAD_MAX_MB = 10;
export const UPLOAD_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"] as const;
export const UPLOAD_ACCEPT = UPLOAD_EXTENSIONS.join(",");
/** Returns an error message, or "" when the file is acceptable. (The server also checks the real file signature.) */
export function checkUploadFile(f: File): string {
  const ext = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
  if (!(UPLOAD_EXTENSIONS as readonly string[]).includes(ext)) return "Only PDF, JPG, JPEG and PNG files are allowed";
  if (f.size === 0) return "The selected file is empty";
  if (f.size > UPLOAD_MAX_MB * 1048576) return `Maximum file size allowed is ${UPLOAD_MAX_MB} MB`;
  return "";
}
/** Uploaded files are stored as "<uuid>.<ext>" (the original name is never kept) — show something readable instead. */
export const isGeneratedName = (n: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.\w+$/i.test(n);
export const docDisplayName = (d: { document_name: string; document_type: string }) =>
  isGeneratedName(d.document_name) ? `${d.document_type}${d.document_name.slice(d.document_name.lastIndexOf("."))}` : d.document_name;

// ── models ──
/** CollegeApplicationDocumentOut */
export type ApplicationDocument = {
  id: number;
  tenant_id: number;
  college_application_id: number;
  document_type: string;
  document_name: string;
  document_url: string;
  document_number?: string | null;
  status: DocStatus | string;
  remarks?: string | null;
  uploaded_by?: number | null;
  verified_by?: number | null;
  verified_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

/** CollegeApplicationDocumentActivityOut */
export type DocumentActivity = {
  id: number;
  tenant_id: number;
  document_id: number;
  action: string;
  old_status?: string | null;
  new_status?: string | null;
  remarks?: string | null;
  performed_by?: number | null;
  created_at?: string | null;
};

/** CollegeApplicationDocumentCreate (type/name 2–100/255 chars, url required). */
export type DocumentCreate = {
  college_application_id: number;
  document_type: string;
  document_name: string;
  document_url: string;
  document_number?: string;
};

/** CollegeApplicationDocumentVerify. Remarks are required for "rejected" and "reupload_required". */
export type DocumentVerify = { status: VerifyAction; remarks?: string };

export type DocumentListFilter = { status?: string; document_type?: string; skip?: number; limit?: number };

export type DocumentUpload = { document_type: string; file: File; document_number?: string; remarks?: string };
export type DocumentReupload = { file: File; remarks?: string };

export const collegeDocumentApi = {
  /** multipart/form-data: document_type (2–100 chars), document_number?, remarks?, file (PDF/JPG/PNG, ≤ 10 MB). */
  upload: (applicationId: number, b: DocumentUpload) => {
    const fd = new FormData();
    fd.append("document_type", b.document_type);
    if (b.document_number) fd.append("document_number", b.document_number);
    if (b.remarks) fd.append("remarks", b.remarks);
    fd.append("file", b.file);
    return apiUpload<ApplicationDocument>(`${BASE}/${applicationId}/documents/upload`, fd);
  },
  /** multipart/form-data: file (PDF/JPG/PNG, ≤ 10 MB), remarks?. Resets the document to "pending" and clears the old verification. */
  reupload: (documentId: number, b: DocumentReupload) => {
    const fd = new FormData();
    fd.append("file", b.file);
    if (b.remarks) fd.append("remarks", b.remarks);
    return apiUpload<ApplicationDocument>(`${BASE}/documents/${documentId}/reupload`, fd);
  },
  create: (b: DocumentCreate) => send<ApplicationDocument>("POST", "/documents", b),
  /** Backend caps limit at 100. */
  list: (applicationId: number, f: DocumentListFilter = {}) =>
    send<ApplicationDocument[]>("GET", `/${applicationId}/documents${qs({ limit: 100, ...f })}`),
  get: (documentId: number) => send<ApplicationDocument>("GET", `/documents/${documentId}`),
  verify: (documentId: number, b: DocumentVerify) => send<ApplicationDocument>("PATCH", `/documents/${documentId}/verify`, b),
  history: (documentId: number) => send<DocumentActivity[]>("GET", `/documents/${documentId}/history`),
};