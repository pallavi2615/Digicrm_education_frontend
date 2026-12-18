// src/lib/college-student-services.api.ts
// Data layer for "College Enrollment, Fees & Scholarship" (router prefix /college, mounted at /api/v1).
//
// Enrollment & Batch Management
//   GET    /college/enrollments                          list  (college_id REQUIRED; academic_session_id, program_id, batch_name, student_status, skip, limit<=100) → { total, items }
//   GET    /college/enrollments/{college_student_id}     one enrollment
//   POST   /college/batches                              create batch
//   GET    /college/batches                              list  (college_id REQUIRED; academic_session_id, program_id, is_active)
//   PATCH  /college/batches/{batch_id}                   update batch (batch_code cannot change)
//   POST   /college/batches/{batch_id}/assign-student    { college_student_id }
//   GET    /college/batches/{batch_id}/students          students in a batch
// Fees & Payment Management
//   POST   /college/fee-structures                       create
//   GET    /college/fee-structures                       list  (college_id REQUIRED; program_id, academic_session_id, is_active)
//   PATCH  /college/fee-structures/{id}                  update
//   POST   /college/students/{id}/fees                   assign a fee structure to a student
//   GET    /college/students/{id}/fee-summary            totals + assignments
//   GET    /college/students/{id}/fee-assignments        assignments only
//   POST   /college/students/{id}/fee-payments           record a payment
//   GET    /college/students/{id}/fee-payments           payment history
//   GET    /college/fee-payments/{payment_id}/receipt    receipt
// Scholarship Management
//   POST   /college/scholarships                         create
//   GET    /college/scholarships                         list  (college_id REQUIRED; is_active)
//   PATCH  /college/scholarships/{id}                    update
//   POST   /college/students/{id}/scholarships           apply a scholarship for a student
//   GET    /college/students/{id}/scholarships           a student's applications
//   PATCH  /college/student-scholarships/{id}/decision   approve / reject
import { apiFetch } from "@/lib/api";
import type { CollegeStudent } from "@/lib/college-student.api";

const BASE = "/api/v1/college";

const qs = (p: Record<string, unknown>) => {
  const q = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && q.set(k, String(v)));
  const s = q.toString();
  return s ? `?${s}` : "";
};
const send = <T,>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`${BASE}${path}`, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });

/** The backend returns Decimal columns as numbers or strings depending on serializer — always read them through this. */
export const num = (v: unknown) => { const n = Number(v ?? 0); return Number.isFinite(n) ? n : 0; };
export const inr = (v: unknown) => `₹${num(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ───────── enums ─────────
export const FEE_FREQUENCIES = ["one_time", "semester", "yearly", "monthly"] as const;
export type FeeFrequency = (typeof FEE_FREQUENCIES)[number];
export const PAYMENT_MODES = ["cash", "upi", "card", "bank", "cheque"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];
export const SCHOLARSHIP_TYPES = ["percentage", "fixed"] as const;
export type ScholarshipType = (typeof SCHOLARSHIP_TYPES)[number];

// ───────── models ─────────
export type EnrollmentList = { total: number; items: CollegeStudent[] };

export type Batch = {
  id: number; tenant_id: number; college_id: number;
  program_id?: number | null; academic_session_id?: number | null;
  batch_code: string; batch_name: string; section?: string | null;
  start_date?: string | null; end_date?: string | null;
  capacity: number; remarks?: string | null; is_active: boolean;
  created_at?: string | null; updated_at?: string | null;
};
export type BatchCreate = {
  college_id: number; program_id?: number | null; academic_session_id?: number | null;
  batch_code: string; batch_name: string; section?: string | null;
  start_date?: string | null; end_date?: string | null; capacity?: number; remarks?: string | null;
};
export type BatchUpdate = Partial<Omit<BatchCreate, "college_id" | "batch_code">> & { is_active?: boolean };
export type BatchAssignResult = { message: string; college_student_id: number; old_batch?: string | null; batch_id: number; batch_name: string };

export type FeeStructure = {
  id: number; tenant_id: number; college_id: number;
  program_id?: number | null; academic_session_id?: number | null;
  fee_code: string; fee_name: string; fee_type: string;
  amount: number | string; frequency: FeeFrequency | string;
  due_date?: string | null; description?: string | null; is_mandatory: boolean; is_active: boolean;
};
export type FeeStructureCreate = {
  college_id: number; program_id?: number | null; academic_session_id?: number | null;
  fee_code: string; fee_name: string; fee_type?: string; amount: number;
  frequency?: FeeFrequency; due_date?: string | null; description?: string | null; is_mandatory?: boolean;
};
export type FeeStructureUpdate = Partial<Omit<FeeStructureCreate, "college_id" | "fee_code" | "program_id" | "academic_session_id">> & { is_active?: boolean };

export type AssignFee = { fee_structure_id: number; amount?: number; discount_amount?: number; due_date?: string | null; remarks?: string | null };
export type StudentFee = {
  id: number; college_student_id: number; fee_structure_id: number;
  amount: number | string; discount_amount?: number | string | null;
  due_date?: string | null; remarks?: string | null; status?: string | null; created_at?: string | null;
};
export type FeeSummary = {
  college_student_id: number; student_profile_id: number; currency: string;
  total_fee: number | string; discount_amount: number | string; approved_scholarship: number | string;
  net_fee: number | string; total_paid: number | string; balance: number | string;
  fee_assignments: StudentFee[];
};
export type FeePaymentCreate = { amount: number; mode?: PaymentMode; reference?: string | null; paid_on?: string | null; note?: string | null };
export type FeePayment = {
  id: number; receipt_number: string; amount: number | string; mode?: string | null; reference?: string | null;
  paid_on?: string | null; note?: string | null; received_by?: number | null; created_at?: string | null;
};
export type FeePaymentResult = { message: string; payment: FeePayment; balance_after_payment: number | string };
export type FeeReceipt = {
  receipt_number: string; payment_id: number; college_student_id: number; student_profile_id: number;
  amount: number | string; mode?: string | null; reference?: string | null; paid_on?: string | null;
  note?: string | null; received_by?: number | null; created_at?: string | null;
};

export type Scholarship = {
  id: number; tenant_id: number; college_id: number;
  scholarship_code: string; scholarship_name: string; scholarship_type: ScholarshipType | string;
  value: number | string; max_amount?: number | string | null;
  eligibility_criteria?: string | null; description?: string | null; is_active: boolean;
};
export type ScholarshipCreate = {
  college_id: number; scholarship_code: string; scholarship_name: string; scholarship_type?: ScholarshipType;
  value: number; max_amount?: number | null; eligibility_criteria?: string | null; description?: string | null;
};
export type ScholarshipUpdate = Partial<Omit<ScholarshipCreate, "college_id" | "scholarship_code">> & { is_active?: boolean };

export type StudentScholarship = {
  id: number; college_student_id: number; scholarship_id: number;
  requested_amount?: number | string | null; approved_amount?: number | string | null;
  application_note?: string | null; status: "pending" | "approved" | "rejected" | string;
  decision_note?: string | null; decided_by?: number | null; decided_at?: string | null; created_at?: string | null;
};
export type StudentScholarshipApply = { scholarship_id: number; requested_amount?: number; application_note?: string | null };
export type ScholarshipDecision = { status: "approved" | "rejected"; approved_amount?: number; decision_note?: string | null };

// ───────── api ─────────
export const enrollmentApi = {
  list: (f: { college_id: number; academic_session_id?: number | ""; program_id?: number | ""; batch_name?: string; student_status?: string; skip?: number; limit?: number }) =>
    send<EnrollmentList>("GET", `/enrollments${qs(f)}`),
  get: (id: number) => send<CollegeStudent>("GET", `/enrollments/${id}`),
};

export const batchApi = {
  list: (f: { college_id: number; academic_session_id?: number | ""; program_id?: number | ""; is_active?: boolean | "" }) => send<Batch[]>("GET", `/batches${qs(f)}`),
  create: (b: BatchCreate) => send<Batch>("POST", "/batches", b),
  update: (id: number, b: BatchUpdate) => send<Batch>("PATCH", `/batches/${id}`, b),
  assignStudent: (id: number, college_student_id: number) => send<BatchAssignResult>("POST", `/batches/${id}/assign-student`, { college_student_id }),
  students: (id: number) => send<CollegeStudent[]>("GET", `/batches/${id}/students`),
};

export const feeApi = {
  listStructures: (f: { college_id: number; program_id?: number | ""; academic_session_id?: number | ""; is_active?: boolean | "" }) => send<FeeStructure[]>("GET", `/fee-structures${qs(f)}`),
  createStructure: (b: FeeStructureCreate) => send<FeeStructure>("POST", "/fee-structures", b),
  updateStructure: (id: number, b: FeeStructureUpdate) => send<FeeStructure>("PATCH", `/fee-structures/${id}`, b),
  assign: (studentId: number, b: AssignFee) => send<StudentFee>("POST", `/students/${studentId}/fees`, b),
  summary: (studentId: number) => send<FeeSummary>("GET", `/students/${studentId}/fee-summary`),
  assignments: (studentId: number) => send<StudentFee[]>("GET", `/students/${studentId}/fee-assignments`),
  pay: (studentId: number, b: FeePaymentCreate) => send<FeePaymentResult>("POST", `/students/${studentId}/fee-payments`, b),
  payments: (studentId: number) => send<FeePayment[]>("GET", `/students/${studentId}/fee-payments`),
  receipt: (paymentId: number) => send<FeeReceipt>("GET", `/fee-payments/${paymentId}/receipt`),
};

export const scholarshipApi = {
  list: (f: { college_id: number; is_active?: boolean | "" }) => send<Scholarship[]>("GET", `/scholarships${qs(f)}`),
  create: (b: ScholarshipCreate) => send<Scholarship>("POST", "/scholarships", b),
  update: (id: number, b: ScholarshipUpdate) => send<Scholarship>("PATCH", `/scholarships/${id}`, b),
  apply: (studentId: number, b: StudentScholarshipApply) => send<StudentScholarship>("POST", `/students/${studentId}/scholarships`, b),
  forStudent: (studentId: number) => send<StudentScholarship[]>("GET", `/students/${studentId}/scholarships`),
  decide: (id: number, b: ScholarshipDecision) => send<StudentScholarship>("PATCH", `/student-scholarships/${id}/decision`, b),
};
