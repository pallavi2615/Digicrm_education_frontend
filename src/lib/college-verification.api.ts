// college-verification.api.ts

export type VerificationDecision = "verified" | "rejected" | "re_upload";
export type EligibilityStatus = "eligible" | "conditional" | "ineligible";

export interface DocumentVerificationItem {
  id: number;
  college_application_id: number;
  document_type: string;
  document_label?: string;
  verification_status: "pending" | "verified" | "rejected" | "re_upload" | string;
  reviewer_id?: number | null;
  reviewer_name?: string | null;
  remarks?: string | null;
  verified_at?: string | null;
  created_at?: string;
}

export interface EligibilityAssessmentPayload {
  eligibility_status: EligibilityStatus;
  entrance_score_verified: boolean;
  remarks: string;
}

export interface ExternalVerificationResponse {
  college_application_id: number;
  verification_id: number;
  provider: string;
  status: string;
}

const DEFAULT_API_BASE = "/api/v1";

function buildHeaders(token?: string): HeadersInit {
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed with status ${res.status}`;
    try {
      const errBody = await res.json();
      detail = errBody?.detail || errBody?.message || detail;
    } catch {
      // ignore JSON parse failure
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export async function fetchApplicationVerifications(
  collegeApplicationId: number,
  params?: {
    verification_status?: string;
    document_type?: string;
    reviewer_id?: number;
  },
  options?: { baseUrl?: string; token?: string }
): Promise<DocumentVerificationItem[]> {
  const baseUrl = options?.baseUrl ?? DEFAULT_API_BASE;
  const searchParams = new URLSearchParams();
  if (params?.verification_status) {
    searchParams.set("verification_status", params.verification_status);
  }
  if (params?.document_type) {
    searchParams.set("document_type", params.document_type);
  }
  if (params?.reviewer_id) {
    searchParams.set("reviewer_id", String(params.reviewer_id));
  }

  const query = searchParams.toString();
  const url = `${baseUrl}/college/applications/${collegeApplicationId}/verifications${
    query ? `?${query}` : ""
  }`;

  const res = await fetch(url, {
    method: "GET",
    headers: buildHeaders(options?.token),
    credentials: "include",
  });
  return handleResponse<DocumentVerificationItem[]>(res);
}

export async function assignDocumentReviewer(
  collegeApplicationId: number,
  verificationId: number,
  reviewerId: number,
  remarks?: string,
  options?: { baseUrl?: string; token?: string }
): Promise<{
  college_application_id: number;
  verification_id: number;
  reviewer_id: number;
  status: string;
}> {
  const baseUrl = options?.baseUrl ?? DEFAULT_API_BASE;
  const searchParams = new URLSearchParams({
    reviewer_id: String(reviewerId),
  });
  if (remarks && remarks.trim()) {
    searchParams.set("remarks", remarks.trim());
  }

  const res = await fetch(
    `${baseUrl}/college/applications/${collegeApplicationId}/verifications/${verificationId}/assign?${searchParams.toString()}`,
    {
      method: "PATCH",
      headers: buildHeaders(options?.token),
      credentials: "include",
    }
  );
  return handleResponse(res);
}

export async function decideDocumentVerification(
  collegeApplicationId: number,
  verificationId: number,
  decision: VerificationDecision,
  remarks: string,
  options?: { baseUrl?: string; token?: string }
): Promise<{
  college_application_id: number;
  verification_id: number;
  decision: VerificationDecision;
  remarks: string;
}> {
  const trimmedRemarks = remarks.trim();
  if (!trimmedRemarks) {
    throw new Error("Remarks are required for a verification decision.");
  }

  const baseUrl = options?.baseUrl ?? DEFAULT_API_BASE;
  const searchParams = new URLSearchParams({
    decision,
    remarks: trimmedRemarks,
  });

  const res = await fetch(
    `${baseUrl}/college/applications/${collegeApplicationId}/verifications/${verificationId}/decision?${searchParams.toString()}`,
    {
      method: "PATCH",
      headers: buildHeaders(options?.token),
      credentials: "include",
    }
  );
  return handleResponse(res);
}

export async function assessApplicationEligibility(
  collegeApplicationId: number,
  payload: EligibilityAssessmentPayload,
  options?: { baseUrl?: string; token?: string }
): Promise<{
  college_application_id: number;
  eligibility_status: EligibilityStatus;
  entrance_score_verified: boolean;
  remarks: string;
}> {
  const trimmedRemarks = payload.remarks.trim();
  if (!trimmedRemarks) {
    throw new Error("Remarks are required for eligibility assessment.");
  }

  const baseUrl = options?.baseUrl ?? DEFAULT_API_BASE;
  const searchParams = new URLSearchParams({
    eligibility_status: payload.eligibility_status,
    entrance_score_verified: String(payload.entrance_score_verified),
    remarks: trimmedRemarks,
  });

  const res = await fetch(
    `${baseUrl}/college/applications/${collegeApplicationId}/eligibility?${searchParams.toString()}`,
    {
      method: "PATCH",
      headers: buildHeaders(options?.token),
      credentials: "include",
    }
  );
  return handleResponse(res);
}

export async function runExternalVerificationCheck(
  collegeApplicationId: number,
  verificationId: number,
  provider = "default_verification_api",
  options?: { baseUrl?: string; token?: string }
): Promise<ExternalVerificationResponse> {
  const baseUrl = options?.baseUrl ?? DEFAULT_API_BASE;
  const searchParams = new URLSearchParams({ provider });

  const res = await fetch(
    `${baseUrl}/college/applications/${collegeApplicationId}/verifications/${verificationId}/external-check?${searchParams.toString()}`,
    {
      method: "POST",
      headers: buildHeaders(options?.token),
      credentials: "include",
    }
  );
  return handleResponse<ExternalVerificationResponse>(res);
}