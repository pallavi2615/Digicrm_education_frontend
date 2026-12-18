// src/lib/agent-partner.api.ts
// "Agent & Partner Management" (router prefix /education/agent-partners, mounted at /api/v1).
// Allowed roles: super_admin, admin, college_portal. Everything is scoped to the user's tenant.
//
//   POST  /partners                       create partner (starts as "pending")
//   GET   /partners?status=&partner_type= list
//   GET   /partners/{id}                  one partner
//   PATCH /partners/{id}                  update; status "active" = approve
//   POST  /agents                         create agent (also creates the login: role = agent_type)
//   GET   /agents?partner_id=&status=     list
//   GET   /agents/{id}                    one agent
//   PATCH /agents/{id}                    update (status also activates / deactivates the login)
//   PATCH /agents/{id}/partner            { partner_id | null }  assign / remove the partner (partner must be active)
//   POST  /partners/{id}/colleges         { college_id }  give a partner access to a college
//   GET   /partners/{id}/colleges
//   POST  /agents/{id}/colleges           { college_id }  needs the agent's partner linked to that college first
//   GET   /agents/{id}/colleges
//   GET   /dashboard                      counts
import { apiFetch } from "@/lib/api";

const BASE = "/api/v1/education/agent-partners";

const qs = (p: Record<string, unknown>) => {
  const q = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && q.set(k, String(v)));
  const s = q.toString();
  return s ? `?${s}` : "";
};
const send = <T,>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`${BASE}${path}`, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });

// ── enums ──
export const PARTNER_TYPES = ["agency", "consultant", "institution", "individual"] as const;
export const PARTNER_STATUSES = ["pending", "active", "inactive", "rejected"] as const;
export const AGENT_TYPES = ["agent", "sub_agent"] as const;
export const AGENT_STATUSES = ["active", "inactive", "suspended"] as const;
export const COMMISSION_TYPES = ["percentage", "fixed"] as const;
export type PartnerType = (typeof PARTNER_TYPES)[number];
export type PartnerStatus = (typeof PARTNER_STATUSES)[number];
export type AgentType = (typeof AGENT_TYPES)[number];
export type AgentStatus = (typeof AGENT_STATUSES)[number];
export type CommissionType = (typeof COMMISSION_TYPES)[number];

// ── models ──
/** PartnerOut (address / alternate_phone / country are accepted on write but not returned). Decimals may arrive as strings. */
export type Partner = {
  id: number; tenant_id: number; partner_code: string; partner_name: string; partner_type: PartnerType | string;
  contact_person?: string | null; email?: string | null; phone?: string | null; city?: string | null; state?: string | null;
  commission_type: CommissionType | string; commission_value: number | string;
  contract_start?: string | null; contract_end?: string | null; status: PartnerStatus | string; notes?: string | null; created_at?: string | null;
};
/** PartnerCreate */
export type PartnerCreate = {
  partner_code: string; partner_name: string; partner_type?: PartnerType; contact_person?: string; email?: string; phone?: string;
  alternate_phone?: string; address?: string; city?: string; state?: string; country?: string;
  commission_type?: CommissionType; commission_value?: number; contract_start?: string; contract_end?: string; notes?: string;
};
/** PartnerUpdate (all optional; null clears a value) */
export type PartnerUpdate = Partial<Omit<PartnerCreate, "partner_code">> & { status?: PartnerStatus };

/** AgentOut */
export type Agent = {
  id: number; tenant_id: number; user_id: number; partner_id?: number | null; agent_code: string; agent_type: AgentType | string;
  full_name: string; email: string; phone?: string | null; commission_type: CommissionType | string; commission_value: number | string;
  status: AgentStatus | string; city?: string | null; state?: string | null; created_at?: string | null;
};
/** AgentCreate: password 8–128 chars, agent_code 2–50, full_name 2–200 */
export type AgentCreate = {
  agent_code: string; full_name: string; email: string; password: string; phone?: string; partner_id?: number; agent_type?: AgentType;
  commission_type?: CommissionType; commission_value?: number; address?: string; city?: string; state?: string; notes?: string;
};
export type AgentUpdate = {
  partner_id?: number | null; agent_type?: AgentType; commission_type?: CommissionType; commission_value?: number;
  address?: string | null; city?: string | null; state?: string | null; status?: AgentStatus; notes?: string | null;
};
/** Rows of GET /partners/{id}/colleges and /agents/{id}/colleges */
export type CollegeLink = { id: number; college_id: number; college_name: string; status: string };
export type LinkResult = { message: string; id: number };
export type AgentPartnerDashboard = {
  partners: { total: number; active: number; pending: number };
  agents: { total: number; active: number; inactive: number };
  partner_college_links: number; agent_college_links: number;
};

export const agentPartnerApi = {
  dashboard: () => send<AgentPartnerDashboard>("GET", "/dashboard"),

  listPartners: (f: { status?: string; partner_type?: string } = {}) => send<Partner[]>("GET", `/partners${qs(f)}`),
  getPartner: (id: number) => send<Partner>("GET", `/partners/${id}`),
  createPartner: (b: PartnerCreate) => send<Partner>("POST", "/partners", b),
  updatePartner: (id: number, b: PartnerUpdate) => send<Partner>("PATCH", `/partners/${id}`, b),
  partnerColleges: (id: number) => send<CollegeLink[]>("GET", `/partners/${id}/colleges`),
  linkPartnerCollege: (id: number, college_id: number) => send<LinkResult>("POST", `/partners/${id}/colleges`, { college_id }),

  listAgents: (f: { partner_id?: number | ""; status?: string } = {}) => send<Agent[]>("GET", `/agents${qs(f)}`),
  getAgent: (id: number) => send<Agent>("GET", `/agents/${id}`),
  createAgent: (b: AgentCreate) => send<Agent>("POST", "/agents", b),
  updateAgent: (id: number, b: AgentUpdate) => send<Agent>("PATCH", `/agents/${id}`, b),
  assignPartner: (id: number, partner_id: number | null) => send<Agent>("PATCH", `/agents/${id}/partner`, { partner_id }),
  agentColleges: (id: number) => send<CollegeLink[]>("GET", `/agents/${id}/colleges`),
  linkAgentCollege: (id: number, college_id: number) => send<LinkResult>("POST", `/agents/${id}/colleges`, { college_id }),
};

export const commissionText = (type: string, value: number | string) =>
  type === "fixed" ? `₹${Number(value || 0).toLocaleString("en-IN")}` : `${Number(value || 0)}%`;
