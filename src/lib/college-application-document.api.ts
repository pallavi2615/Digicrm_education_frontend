// src/lib/college-application-document.api.ts
// "College Document & Eligibility Verification" (router prefix /college, mounted at /api/v1).
//
// Student Management (sm_application_documents) is the single source of truth.
// College Verification is REVIEW ONLY: documents are uploaded / re-uploaded in Student Management
// (see lib/student-api.ts -> uploadDocument) and the college only reads and verifies them.
//
//   GET    /college/applications/{college_application_id}/documents   list (status, document_type, skip, limit<=500). Only uploaded files are returned.
//   GET    /college/applications/documents/{document_id}              one document
//   PATCH  /college/applications/documents/{document_id}/verify       approve / reject / request re-upload
//   GET    /college/applications/documents/{document_id}/history      { document_id, message, history[], current_document }
//
// The old upload / create / reupload endpoints now answer 409 and are intentionally NOT exposed here.
import { apiFetch } from "@/lib/api";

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
/** College-side status. Mapped from Student Management: PENDING/UPLOADED→pending, VERIFIED→approved, REJECTED→rejected, REUPLOAD_REQUIRED→reupload_required. */
export const DOC_STATUSES = ["pending", "approved", "rejected", "reupload_required"] as const;
/** Values accepted by PATCH /verify. */
export const VERIFY_ACTIONS = ["approved", "rejected", "reupload_required"] as const;

export type DocStatus = (typeof DOC_STATUSES)[number];
export type VerifyAction = (typeof VERIFY_ACTIONS)[number];

/** Verified / rejected / re-upload-requested documents may be reviewed again (the backend does not lock them). */
export const needsStudentAction = (s: string) => s === "rejected" || s === "reupload_required";

/** Suggested document types for the list filter. */
export const DOCUMENT_TYPES = [
  "Passport Photo", "ID Proof (Aadhaar)", "10th Marksheet", "12th Marksheet", "Graduation Marksheet",
  "Entrance Exam Scorecard", "Aadhaar Card", "PAN Card", "Passport", "Signature",
  "Transfer Certificate", "Migration Certificate", "Character Certificate", "Gap Certificate",
  "Caste Certificate", "Income Certificate", "Domicile Certificate", "Medical Certificate",
];

/** Nicer label than a raw file name / url. */
export const docDisplayName = (d: { document_name?: string | null; file_name?: string | null; document_type: string }) =>
  d.file_name || d.document_name || d.document_type;

// ── models ──
/** serialize_document() in the backend. */
export type ApplicationDocument = {
  id: number;
  tenant_id: number;
  college_application_id: number;
  /** Student Management application id (StudentApplication.id) */
  application_id: number;
  document_type: string;
  document_name: string;
  document_url: string | null;
  file_name: string | null;
  file_url: string | null;
  document_number?: string | null;
  status: DocStatus | string;
  remarks?: string | null;
  rejection_reason?: string | null;
  uploaded_by?: number | null;
  verified_by?: number | null;
  verified_at?: string | null;
  /** upload time */
  created_at?: string | null;
  updated_at?: string | null;
};

/** Verification history is not stored: the backend returns an empty list plus a message. */
export type DocumentHistory = {
  document_id: number;
  message: string;
  history: unknown[];
  current_document: ApplicationDocument;
};

/** CollegeApplicationDocumentVerify. Remarks are required for "rejected" and "reupload_required". */
export type DocumentVerify = { status: VerifyAction; remarks?: string };

export type DocumentListFilter = { status?: string; document_type?: string; skip?: number; limit?: number };

export const collegeDocumentApi = {
  /** Backend caps limit at 500. Only documents that already have a file are returned. */
  list: (collegeApplicationId: number, f: DocumentListFilter = {}) =>
    send<ApplicationDocument[]>("GET", `/${collegeApplicationId}/documents${qs({ limit: 100, ...f })}`),
  get: (documentId: number) => send<ApplicationDocument>("GET", `/documents/${documentId}`),
  verify: (documentId: number, b: DocumentVerify) => send<ApplicationDocument>("PATCH", `/documents/${documentId}/verify`, b),
  history: (documentId: number) => send<DocumentHistory>("GET", `/documents/${documentId}/history`),
};
