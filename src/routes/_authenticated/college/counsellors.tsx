// College Counsellors — /college/counsellors   (college portal / admin / super admin)
// Backend: POST/GET /counselling/colleges/{college_id}/counsellors
import { useState } from "react";
import { defineRoute } from "@/lib/router-compat";
import { Plus, UserPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Card, Modal, Field, Pill, Notice, Loading, Empty, ErrorBox, inputCls, btnPrimary, btnGhost, th, td } from "@/components/fintech/ui";
import { Avatar, useLoad } from "@/components/student/ui";
import { CollegePicker, useCollegePicker } from "@/components/counselling/college-picker";
import { counsellingApi, type Counsellor } from "@/lib/counselling.api";

export const Route = defineRoute("/_authenticated/college/counsellors")({
  head: () => ({ meta: [{ title: "Counsellors — DigiCRM" }] }),
  component: CounsellorsPage,
});

function CounsellorsPage() {
  const pick = useCollegePicker();
  const list = useLoad(() => (pick.ready ? counsellingApi.listCounsellors(pick.id) : Promise.resolve([] as Counsellor[])), [] as Counsellor[], [pick.id, pick.ready]);
  const [adding, setAdding] = useState(false);

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="Counsellors" subtitle="Create counsellor logins for a college. Agents book meetings with them."
        actions={<><CollegePicker p={pick} /><button className={btnPrimary} disabled={!pick.ready} onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add counsellor</button></>} />

      {!pick.ready ? <Notice tone="info">{pick.needsTenant ? "Select a tenant, then a college." : "Select a college."}</Notice> : (
        <Card>
          {list.error && <div className="p-4"><ErrorBox message={list.error} /></div>}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/40"><tr><th className={th}>Counsellor</th><th className={th}>Email</th><th className={th}>Phone</th><th className={th}>College</th><th className={th}>Status</th></tr></thead>
              <tbody>
                {list.data.map((c) => (
                  <tr key={c.user_id} className="border-t hover:bg-muted/40">
                    <td className={td}><div className="flex items-center gap-3"><Avatar name={c.full_name} /><span className="font-medium">{c.full_name}</span></div></td>
                    <td className={td}>{c.email}</td>
                    <td className={td}>{c.phone || "—"}</td>
                    <td className={td}>{c.college_name}</td>
                    <td className={td}><Pill tone={c.status === "active" ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}>{c.status}</Pill></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {list.loading && <Loading />}
            {!list.loading && !list.data.length && !list.error && <Empty text="No counsellors yet. Click “Add counsellor”" />}
          </div>
        </Card>
      )}

      {adding && <AddCounsellorModal collegeId={pick.id} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); list.reload(); }} />}
    </div>
  );
}

function AddCounsellorModal({ collegeId, onClose, onSaved }: { collegeId: number; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ full_name: "", email: "", phone: "", password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function save() {
    setErr("");
    const full_name = f.full_name.trim(), email = f.email.trim(), phone = f.phone.trim();
    if (full_name.length < 2) return setErr("Name must contain at least 2 characters");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setErr("Enter a valid email address");
    if (f.password.length < 8) return setErr("Password must contain at least 8 characters");
    setBusy(true);
    try {
      await counsellingApi.createCounsellor(collegeId, { full_name, email, password: f.password, ...(phone ? { phone } : {}) });
      toast.success("Counsellor account created");
      onSaved();
    } catch (e: any) { setErr(e?.message ?? "Could not create the counsellor"); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Add counsellor"
      footer={<><button className={btnGhost} disabled={busy} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}Create</button></>}>
      {err && <ErrorBox message={err} />}
      <Field label="Full name *"><input className={inputCls} maxLength={200} value={f.full_name} onChange={set("full_name")} /></Field>
      <Field label="Email *"><input className={inputCls} type="email" value={f.email} onChange={set("email")} autoComplete="off" /></Field>
      <Field label="Phone"><input className={inputCls} maxLength={30} value={f.phone} onChange={set("phone")} /></Field>
      <Field label="Password * (min 8 characters)"><input className={inputCls} type="password" maxLength={128} value={f.password} onChange={set("password")} autoComplete="new-password" /></Field>
      <p className="text-xs text-muted-foreground">The counsellor signs in with this email and password and sees only the meetings booked with them.</p>
    </Modal>
  );
}
