// Agents & Partners — /education/agents-partners   (admin / super admin / college portal)
// Backend: /education/agent-partners/*  (see lib/agent-partner.api.ts)
// Flow: 1 Add partner (status "pending")  →  2 Approve it  →  3 Link the partner with colleges
//       →  4 Add agents (optionally under the partner)  →  5 Link each agent with the colleges it may use.
import { useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Building2, CheckCircle2, Handshake, Link2, Loader2, Pencil, Plus, UserCog, Users } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Card, StatCard, Tabs, Modal, Field, Pill, Notice, Loading, Empty, ErrorBox, inputCls, btnPrimary, btnGhost, th, td } from "@/components/fintech/ui";
import { Avatar, useLoad } from "@/components/student/ui";
import { collegeApi, type College } from "@/lib/college.api";
import { label } from "@/components/college/application-utils";
import {
  agentPartnerApi as api, commissionText, PARTNER_TYPES, PARTNER_STATUSES, AGENT_TYPES, AGENT_STATUSES, COMMISSION_TYPES,
  type Agent, type CollegeLink, type Partner,
} from "@/lib/agent-partner.api";

export const Route = defineRoute("/_authenticated/education/agents-partners")({
  head: () => ({ meta: [{ title: "Agents & Partners — DigiCRM" }] }),
  component: AgentsPartnersPage,
});

const TONE: Record<string, string> = {
  active: "bg-emerald-500/10 text-emerald-600", pending: "bg-amber-500/10 text-amber-600",
  inactive: "bg-muted text-muted-foreground", rejected: "bg-red-500/10 text-red-600", suspended: "bg-red-500/10 text-red-600",
};
const StatusPill = ({ s }: { s: string }) => <Pill tone={TONE[s] ?? "bg-muted text-muted-foreground"}>{label(s)}</Pill>;
const errText = (e: any) => e?.message ?? "Something went wrong";

type Tab = "partners" | "agents";

function AgentsPartnersPage() {
  const [tab, setTab] = useState<Tab>("partners");
  const dash = useLoad(() => api.dashboard(), null as Awaited<ReturnType<typeof api.dashboard>> | null);
  const partners = useLoad(() => api.listPartners(), [] as Partner[]);          // all partners: also feeds the agent forms and the partner filter
  const refreshAll = () => { dash.reload(); partners.reload(); };
  const d = dash.data;

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="Agents & Partners" subtitle="Onboard partners and agents and decide which colleges they can work with" />
      {dash.error && <ErrorBox message={dash.error} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={<Handshake className="h-5 w-5" />} label="Partners" value={d?.partners.total ?? "—"} hint={d ? `${d.partners.active} active · ${d.partners.pending} pending` : undefined} tone="blue" />
        <StatCard icon={<Users className="h-5 w-5" />} label="Agents" value={d?.agents.total ?? "—"} hint={d ? `${d.agents.active} active · ${d.agents.inactive} inactive` : undefined} tone="green" />
        <StatCard icon={<Link2 className="h-5 w-5" />} label="Partner ↔ college links" value={d?.partner_college_links ?? "—"} tone="amber" />
        <StatCard icon={<Link2 className="h-5 w-5" />} label="Agent ↔ college links" value={d?.agent_college_links ?? "—"} tone="orange" />
      </div>
      <Card>
        <div className="px-4 pt-2"><Tabs tabs={[{ key: "partners" as Tab, label: "Partners" }, { key: "agents" as Tab, label: "Agents" }]} value={tab} onChange={setTab} /></div>
        {tab === "partners" ? <PartnersTab partners={partners} onChanged={refreshAll} /> : <AgentsTab partners={partners.data} onChanged={refreshAll} />}
      </Card>
    </div>
  );
}

// ═════════════════════════ PARTNERS ═════════════════════════
function PartnersTab({ partners, onChanged }: { partners: ReturnType<typeof useLoad<Partner[]>>; onChanged: () => void }) {
  const [fStatus, setFStatus] = useState("");
  const [fType, setFType] = useState("");
  const [form, setForm] = useState<Partner | "new" | null>(null);
  const [links, setLinks] = useState<Partner | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const rows = partners.data.filter((p) => (!fStatus || p.status === fStatus) && (!fType || p.partner_type === fType));

  async function setStatus(p: Partner, status: "active" | "inactive" | "rejected") {
    setBusy(p.id);
    try { await api.updatePartner(p.id, { status }); toast.success(status === "active" ? "Partner approved" : `Partner marked ${status}`); onChanged(); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(null); }
  }

  return (
    <>
      <div className="p-4 border-b flex flex-wrap items-center gap-2">
        <select className={inputCls + " !w-auto"} value={fStatus} onChange={(e) => setFStatus(e.target.value)}><option value="">All statuses</option>{PARTNER_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
        <select className={inputCls + " !w-auto"} value={fType} onChange={(e) => setFType(e.target.value)}><option value="">All types</option>{PARTNER_TYPES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
        <div className="flex-1" />
        <button className={btnPrimary} onClick={() => setForm("new")}><Plus className="h-4 w-4" /> Add partner</button>
      </div>
      {partners.error && <div className="p-4"><ErrorBox message={partners.error} /></div>}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-muted/40"><tr><th className={th}>Partner</th><th className={th}>Type</th><th className={th}>Contact</th><th className={th}>Commission</th><th className={th}>Contract</th><th className={th}>Status</th><th className={th}>Action</th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-t hover:bg-muted/40 align-top">
                <td className={td}><div className="flex items-center gap-3"><Avatar name={p.partner_name} /><div><p className="font-medium leading-tight">{p.partner_name}</p><p className="text-xs text-muted-foreground font-mono">{p.partner_code}</p></div></div></td>
                <td className={td}>{label(p.partner_type)}</td>
                <td className={td}>{p.contact_person || "—"}<p className="text-xs text-muted-foreground">{[p.email, p.phone].filter(Boolean).join(" · ") || "—"}</p></td>
                <td className={td}>{commissionText(p.commission_type, p.commission_value)}</td>
                <td className={td}>{p.contract_start || p.contract_end ? `${p.contract_start ?? "…"} → ${p.contract_end ?? "…"}` : "—"}</td>
                <td className={td}><StatusPill s={p.status} /></td>
                <td className={td}>
                  <div className="flex flex-wrap gap-1.5">
                    {p.status === "pending" && <>
                      <button className={btnPrimary + " !h-8 !px-3 text-xs"} disabled={busy === p.id} onClick={() => setStatus(p, "active")}><CheckCircle2 className="h-3.5 w-3.5" /> Approve</button>
                      <button className={btnGhost + " !h-8 !px-2.5 text-xs text-red-600"} disabled={busy === p.id} onClick={() => setStatus(p, "rejected")}>Reject</button>
                    </>}
                    {p.status === "active" && <button className={btnGhost + " !h-8 !px-2.5 text-xs"} disabled={busy === p.id} onClick={() => setStatus(p, "inactive")}>Deactivate</button>}
                    {(p.status === "inactive" || p.status === "rejected") && <button className={btnGhost + " !h-8 !px-2.5 text-xs"} disabled={busy === p.id} onClick={() => setStatus(p, "active")}>Activate</button>}
                    <button className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => setLinks(p)}><Building2 className="h-3.5 w-3.5" /> Colleges</button>
                    <button className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => setForm(p)}><Pencil className="h-3.5 w-3.5" /> Edit</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {partners.loading && !partners.data.length && <Loading />}
        {!partners.loading && !rows.length && !partners.error && <Empty text={partners.data.length ? "No partner matches the filters" : "No partners yet. Click “Add partner”"} />}
      </div>
      {form && <PartnerForm partner={form === "new" ? null : form} onClose={() => setForm(null)} onSaved={() => { setForm(null); onChanged(); }} />}
      {links && <CollegeLinksModal kind="partner" id={links.id} name={links.partner_name} onClose={() => { setLinks(null); onChanged(); }} />}
    </>
  );
}

type PForm = { partner_code: string; partner_name: string; partner_type: string; contact_person: string; email: string; phone: string; alternate_phone: string; address: string; city: string; state: string; country: string; commission_type: string; commission_value: string; contract_start: string; contract_end: string; status: string; notes: string };

function PartnerForm({ partner, onClose, onSaved }: { partner: Partner | null; onClose: () => void; onSaved: () => void }) {
  const edit = !!partner;
  const initial: PForm = {
    partner_code: partner?.partner_code ?? "", partner_name: partner?.partner_name ?? "", partner_type: partner?.partner_type ?? "agency",
    contact_person: partner?.contact_person ?? "", email: partner?.email ?? "", phone: partner?.phone ?? "", alternate_phone: "", address: "",
    city: partner?.city ?? "", state: partner?.state ?? "", country: edit ? "" : "India", commission_type: partner?.commission_type ?? "percentage",
    commission_value: partner ? String(Number(partner.commission_value)) : "0", contract_start: partner?.contract_start ?? "", contract_end: partner?.contract_end ?? "",
    status: partner?.status ?? "pending", notes: partner?.notes ?? "",
  };
  const [f, setF] = useState<PForm>(initial);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof PForm) => (e: React.ChangeEvent<any>) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function save() {
    setErr("");
    const value = Number(f.commission_value);
    if (!edit && f.partner_code.trim().length < 2) return setErr("Partner code must contain at least 2 characters");
    if (f.partner_name.trim().length < 2) return setErr("Partner name must contain at least 2 characters");
    if (f.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) return setErr("Enter a valid email address");
    if (Number.isNaN(value) || value < 0) return setErr("Commission cannot be negative");
    if (f.commission_type === "percentage" && value > 100) return setErr("Commission percentage cannot exceed 100");
    if (f.contract_start && f.contract_end && f.contract_end < f.contract_start) return setErr("Contract end cannot be earlier than the start");
    setBusy(true);
    try {
      if (!edit) {
        const opt = (k: keyof PForm) => (f[k].trim() ? { [k]: f[k].trim() } : {});
        await api.createPartner({
          partner_code: f.partner_code.trim(), partner_name: f.partner_name.trim(), partner_type: f.partner_type as any,
          commission_type: f.commission_type as any, commission_value: value,
          ...opt("contact_person"), ...opt("email"), ...opt("phone"), ...opt("alternate_phone"), ...opt("address"), ...opt("city"), ...opt("state"), ...opt("country"),
          ...opt("contract_start"), ...opt("contract_end"), ...opt("notes"),
        });
        toast.success("Partner created. Approve it to make it active");
      } else {
        // send only what changed; a cleared optional value becomes null
        const body: Record<string, unknown> = {};
        (Object.keys(f) as (keyof PForm)[]).forEach((k) => {
          if (k === "partner_code" || f[k] === initial[k]) return;
          const v = k === "commission_value" ? value : f[k].trim();
          body[k] = v === "" && !["partner_name", "partner_type", "commission_type", "status"].includes(k) ? null : v;
        });
        if (!Object.keys(body).length) return onClose();
        await api.updatePartner(partner!.id, body);
        toast.success("Partner updated");
      }
      onSaved();
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title={edit ? `Edit partner · ${partner!.partner_name}` : "Add partner"} width="max-w-2xl"
      footer={<><button className={btnGhost} disabled={busy} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{edit ? "Save" : "Create"}</button></>}>
      {err && <ErrorBox message={err} />}
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label={edit ? "Partner code" : "Partner code *"}><input className={inputCls} disabled={edit} maxLength={50} value={f.partner_code} onChange={set("partner_code")} /></Field>
        <Field label="Partner name *"><input className={inputCls} maxLength={255} value={f.partner_name} onChange={set("partner_name")} /></Field>
        <Field label="Type"><select className={inputCls} value={f.partner_type} onChange={set("partner_type")}>{PARTNER_TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></Field>
        <Field label="Contact person"><input className={inputCls} value={f.contact_person} onChange={set("contact_person")} /></Field>
        <Field label="Email"><input className={inputCls} type="email" value={f.email} onChange={set("email")} /></Field>
        <Field label="Phone"><input className={inputCls} value={f.phone} onChange={set("phone")} /></Field>
        <Field label="Alternate phone"><input className={inputCls} value={f.alternate_phone} onChange={set("alternate_phone")} /></Field>
        <Field label="Address"><input className={inputCls} value={f.address} onChange={set("address")} placeholder={edit ? "Leave blank to keep" : ""} /></Field>
        <Field label="City"><input className={inputCls} value={f.city} onChange={set("city")} /></Field>
        <Field label="State"><input className={inputCls} value={f.state} onChange={set("state")} /></Field>
        <Field label="Country"><input className={inputCls} value={f.country} onChange={set("country")} placeholder={edit ? "Leave blank to keep" : ""} /></Field>
        <Field label="Commission type"><select className={inputCls} value={f.commission_type} onChange={set("commission_type")}>{COMMISSION_TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></Field>
        <Field label={f.commission_type === "percentage" ? "Commission (%)" : "Commission (₹)"}><input className={inputCls} type="number" min={0} step="0.01" value={f.commission_value} onChange={set("commission_value")} /></Field>
        {edit && <Field label="Status"><select className={inputCls} value={f.status} onChange={set("status")}>{PARTNER_STATUSES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></Field>}
        <Field label="Contract start"><input className={inputCls} type="date" value={f.contract_start} onChange={set("contract_start")} /></Field>
        <Field label="Contract end"><input className={inputCls} type="date" value={f.contract_end} onChange={set("contract_end")} /></Field>
        <Field label="Notes" className="sm:col-span-2"><textarea rows={2} className={inputCls + " !h-auto py-2"} value={f.notes} onChange={set("notes")} /></Field>
      </div>
    </Modal>
  );
}

// ═════════════════════════ AGENTS ═════════════════════════
function AgentsTab({ partners, onChanged }: { partners: Partner[]; onChanged: () => void }) {
  const [fPartner, setFPartner] = useState("");
  const [fStatus, setFStatus] = useState("");
  const agents = useLoad(() => api.listAgents({ partner_id: fPartner ? Number(fPartner) : "", status: fStatus }), [] as Agent[], [fPartner, fStatus]);
  const [form, setForm] = useState<Agent | "new" | null>(null);
  const [links, setLinks] = useState<Agent | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const partnerName = (id?: number | null) => (id ? partners.find((p) => p.id === id)?.partner_name ?? `Partner #${id}` : "—");
  const activePartners = partners.filter((p) => p.status === "active");
  const refresh = () => { agents.reload(); onChanged(); };

  async function assign(a: Agent, v: string) {
    setBusy(a.id);
    try { await api.assignPartner(a.id, v ? Number(v) : null); toast.success(v ? "Partner assigned" : "Partner removed"); refresh(); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(null); }
  }

  return (
    <>
      <div className="p-4 border-b flex flex-wrap items-center gap-2">
        <select className={inputCls + " !w-auto"} value={fPartner} onChange={(e) => setFPartner(e.target.value)}><option value="">All partners</option>{partners.map((p) => <option key={p.id} value={p.id}>{p.partner_name}</option>)}</select>
        <select className={inputCls + " !w-auto"} value={fStatus} onChange={(e) => setFStatus(e.target.value)}><option value="">All statuses</option>{AGENT_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
        <div className="flex-1" />
        <button className={btnPrimary} onClick={() => setForm("new")}><Plus className="h-4 w-4" /> Add agent</button>
      </div>
      {agents.error && <div className="p-4"><ErrorBox message={agents.error} /></div>}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-muted/40"><tr><th className={th}>Agent</th><th className={th}>Type</th><th className={th}>Partner</th><th className={th}>Commission</th><th className={th}>Location</th><th className={th}>Status</th><th className={th}>Action</th></tr></thead>
          <tbody>
            {agents.data.map((a) => (
              <tr key={a.id} className="border-t hover:bg-muted/40 align-top">
                <td className={td}><div className="flex items-center gap-3"><Avatar name={a.full_name} /><div><p className="font-medium leading-tight">{a.full_name} <span className="text-xs text-muted-foreground font-mono">{a.agent_code}</span></p><p className="text-xs text-muted-foreground">{[a.email, a.phone].filter(Boolean).join(" · ")}</p></div></div></td>
                <td className={td}>{label(a.agent_type)}</td>
                <td className={td}>
                  <select className={inputCls + " !h-8 !w-44 text-xs"} disabled={busy === a.id} value={a.partner_id ?? ""} onChange={(e) => assign(a, e.target.value)} aria-label="Partner">
                    <option value="">No partner</option>
                    {a.partner_id && !activePartners.some((p) => p.id === a.partner_id) && <option value={a.partner_id}>{partnerName(a.partner_id)}</option>}
                    {activePartners.map((p) => <option key={p.id} value={p.id}>{p.partner_name}</option>)}
                  </select>
                </td>
                <td className={td}>{commissionText(a.commission_type, a.commission_value)}</td>
                <td className={td}>{[a.city, a.state].filter(Boolean).join(", ") || "—"}</td>
                <td className={td}><StatusPill s={a.status} /></td>
                <td className={td}>
                  <div className="flex gap-1.5">
                    <button className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => setLinks(a)}><Building2 className="h-3.5 w-3.5" /> Colleges</button>
                    <button className={btnGhost + " !h-8 !px-2.5 text-xs"} onClick={() => setForm(a)}><Pencil className="h-3.5 w-3.5" /> Edit</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {agents.loading && !agents.data.length && <Loading />}
        {!agents.loading && !agents.data.length && !agents.error && <Empty text="No agents found. Click “Add agent”" />}
      </div>
      {form && <AgentForm agent={form === "new" ? null : form} partners={activePartners} onClose={() => setForm(null)} onSaved={() => { setForm(null); refresh(); }} />}
      {links && <CollegeLinksModal kind="agent" id={links.id} name={links.full_name} onClose={() => { setLinks(null); onChanged(); }} />}
    </>
  );
}

type AForm = { agent_code: string; full_name: string; email: string; password: string; phone: string; partner_id: string; agent_type: string; commission_type: string; commission_value: string; address: string; city: string; state: string; status: string; notes: string };

function AgentForm({ agent, partners, onClose, onSaved }: { agent: Agent | null; partners: Partner[]; onClose: () => void; onSaved: () => void }) {
  const edit = !!agent;
  const initial: AForm = {
    agent_code: agent?.agent_code ?? "", full_name: agent?.full_name ?? "", email: agent?.email ?? "", password: "", phone: agent?.phone ?? "",
    partner_id: agent?.partner_id ? String(agent.partner_id) : "", agent_type: agent?.agent_type ?? "agent", commission_type: agent?.commission_type ?? "percentage",
    commission_value: agent ? String(Number(agent.commission_value)) : "0", address: "", city: agent?.city ?? "", state: agent?.state ?? "", status: agent?.status ?? "active", notes: "",
  };
  const [f, setF] = useState<AForm>(initial);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof AForm) => (e: React.ChangeEvent<any>) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function save() {
    setErr("");
    const value = Number(f.commission_value);
    if (!edit) {
      if (f.agent_code.trim().length < 2) return setErr("Agent code must contain at least 2 characters");
      if (f.full_name.trim().length < 2) return setErr("Name must contain at least 2 characters");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) return setErr("Enter a valid email address");
      if (f.password.length < 8) return setErr("Password must contain at least 8 characters");
    }
    if (Number.isNaN(value) || value < 0) return setErr("Commission cannot be negative");
    if (f.commission_type === "percentage" && value > 100) return setErr("Commission percentage cannot exceed 100");
    setBusy(true);
    try {
      if (!edit) {
        const opt = (k: keyof AForm) => (f[k].trim() ? { [k]: f[k].trim() } : {});
        await api.createAgent({
          agent_code: f.agent_code.trim(), full_name: f.full_name.trim(), email: f.email.trim(), password: f.password,
          agent_type: f.agent_type as any, commission_type: f.commission_type as any, commission_value: value,
          ...(f.partner_id ? { partner_id: Number(f.partner_id) } : {}), ...opt("phone"), ...opt("address"), ...opt("city"), ...opt("state"), ...opt("notes"),
        });
        toast.success("Agent created. They can sign in with this email and password");
      } else {
        const body: Record<string, unknown> = {};
        if (f.partner_id !== initial.partner_id) body.partner_id = f.partner_id ? Number(f.partner_id) : null;
        (["agent_type", "commission_type", "status"] as const).forEach((k) => { if (f[k] !== initial[k]) body[k] = f[k]; });
        if (f.commission_value !== initial.commission_value) body.commission_value = value;
        (["address", "city", "state", "notes"] as const).forEach((k) => { if (f[k] !== initial[k]) body[k] = f[k].trim() || null; });
        if (!Object.keys(body).length) return onClose();
        await api.updateAgent(agent!.id, body);
        toast.success("Agent updated");
      }
      onSaved();
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title={edit ? `Edit agent · ${agent!.full_name}` : "Add agent"} width="max-w-2xl"
      footer={<><button className={btnGhost} disabled={busy} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{edit ? "Save" : "Create"}</button></>}>
      {err && <ErrorBox message={err} />}
      {edit && <Notice tone="info">Name, email, phone and password belong to the agent's login and cannot be changed here.</Notice>}
      <div className="grid sm:grid-cols-2 gap-3">
        {!edit && <>
          <Field label="Agent code *"><input className={inputCls} maxLength={50} value={f.agent_code} onChange={set("agent_code")} /></Field>
          <Field label="Full name *"><input className={inputCls} maxLength={200} value={f.full_name} onChange={set("full_name")} /></Field>
          <Field label="Email *"><input className={inputCls} type="email" autoComplete="off" value={f.email} onChange={set("email")} /></Field>
          <Field label="Password * (min 8 characters)"><input className={inputCls} type="password" autoComplete="new-password" maxLength={128} value={f.password} onChange={set("password")} /></Field>
          <Field label="Phone"><input className={inputCls} value={f.phone} onChange={set("phone")} /></Field>
        </>}
        <Field label="Agent type"><select className={inputCls} value={f.agent_type} onChange={set("agent_type")}>{AGENT_TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></Field>
        <Field label="Partner (active only)">
          <select className={inputCls} value={f.partner_id} onChange={set("partner_id")}>
            <option value="">No partner</option>
            {f.partner_id && !partners.some((p) => String(p.id) === f.partner_id) && <option value={f.partner_id}>Partner #{f.partner_id}</option>}
            {partners.map((p) => <option key={p.id} value={p.id}>{p.partner_name}</option>)}
          </select>
        </Field>
        <Field label="Commission type"><select className={inputCls} value={f.commission_type} onChange={set("commission_type")}>{COMMISSION_TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></Field>
        <Field label={f.commission_type === "percentage" ? "Commission (%)" : "Commission (₹)"}><input className={inputCls} type="number" min={0} step="0.01" value={f.commission_value} onChange={set("commission_value")} /></Field>
        <Field label="City"><input className={inputCls} value={f.city} onChange={set("city")} /></Field>
        <Field label="State"><input className={inputCls} value={f.state} onChange={set("state")} /></Field>
        {edit && <Field label="Status"><select className={inputCls} value={f.status} onChange={set("status")}>{AGENT_STATUSES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></Field>}
        <Field label="Address" className={edit ? "" : "sm:col-span-2"}><input className={inputCls} value={f.address} onChange={set("address")} placeholder={edit ? "Leave blank to keep" : ""} /></Field>
        <Field label="Notes" className="sm:col-span-2"><textarea rows={2} className={inputCls + " !h-auto py-2"} value={f.notes} onChange={set("notes")} placeholder={edit ? "Leave blank to keep" : ""} /></Field>
      </div>
      {edit && f.status !== "active" && initial.status === "active" && <Notice tone="warn">Making the agent {f.status} also deactivates their login.</Notice>}
    </Modal>
  );
}

// ═════════════════════════ COLLEGE ACCESS (partner or agent) ═════════════════════════
function CollegeLinksModal({ kind, id, name, onClose }: { kind: "partner" | "agent"; id: number; name: string; onClose: () => void }) {
  const links = useLoad(() => (kind === "partner" ? api.partnerColleges(id) : api.agentColleges(id)), [] as CollegeLink[], [kind, id]);
  const colleges = useLoad(() => collegeApi.list({ tenant_id: "" }), [] as College[]);
  const [collegeId, setCollegeId] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const linked = new Set(links.data.filter((l) => l.status === "active").map((l) => l.college_id));
  const options = colleges.data.filter((c) => !linked.has(c.id));
  const manual = !colleges.loading && (!!colleges.error || !colleges.data.length);

  async function link() {
    setErr("");
    if (!Number(collegeId)) return setErr("Select a college");
    setBusy(true);
    try {
      const r = await (kind === "partner" ? api.linkPartnerCollege(id, Number(collegeId)) : api.linkAgentCollege(id, Number(collegeId)));
      toast.success(r.message); setCollegeId(""); links.reload();
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title={`Colleges · ${name}`} footer={<button className={btnGhost} onClick={onClose}>Close</button>}>
      {kind === "agent" && <Notice tone="info">An agent can only be linked to a college that the agent's partner is already linked with.</Notice>}
      {err && <ErrorBox message={err} />}
      <div className="flex gap-2">
        {manual ? (
          <input className={inputCls} type="number" min={1} placeholder="College ID" value={collegeId} onChange={(e) => setCollegeId(e.target.value)} />
        ) : (
          <select className={inputCls} value={collegeId} onChange={(e) => setCollegeId(e.target.value)}>
            <option value="">{colleges.loading ? "Loading colleges…" : options.length ? "Select a college to link" : "All colleges are linked"}</option>
            {options.map((c) => <option key={c.id} value={c.id}>{c.institution_name}</option>)}
          </select>
        )}
        <button className={btnPrimary} disabled={busy || !collegeId} onClick={link}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCog className="h-4 w-4" />}Link</button>
      </div>
      {links.loading ? <Loading /> : links.error ? <ErrorBox message={links.error} /> : !links.data.length ? <Empty text="No colleges linked yet" /> : (
        <ul className="divide-y rounded-lg border">
          {links.data.map((l) => (
            <li key={l.id} className="p-3 flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-sm"><Building2 className="h-4 w-4 text-muted-foreground" />{l.college_name}</span><StatusPill s={l.status} /></li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
