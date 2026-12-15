// Staff access dialog (admin / super admin): POST/DELETE /college/profile/{id}/users
import { useState } from "react";
import { Loader2, UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Modal, Field, ErrorBox, inputCls, btnPrimary, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { collegeApi, collegeLookups, type College, type StaffUser } from "@/lib/college.api";

export function StaffModal({ college, onClose }: { college: College; onClose: () => void }) {
  const users = useLoad(() => collegeLookups.users(), [] as StaffUser[]);
  const [userId, setUserId] = useState("");
  const [busy, setBusy] = useState<"assign" | "remove" | null>(null);

  async function run(kind: "assign" | "remove") {
    if (!userId) return toast.error("Select a user first");
    setBusy(kind);
    try {
      const res = kind === "assign"
        ? await collegeApi.assignUser(college.id, Number(userId))
        : await collegeApi.removeUser(college.id, Number(userId));
      toast.success(res.message);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  }

  return (
    <Modal open onClose={onClose} title={`Staff access — ${college.institution_name}`}
      footer={<button className={btnGhost} onClick={onClose}>Close</button>}>
      <p className="text-sm text-muted-foreground">Admins see every college in their tenant. Other staff see only the colleges assigned to them.</p>
      {users.error && <ErrorBox message={users.error} />}
      <Field label="Staff user">
        <select className={inputCls} value={userId} onChange={(e) => setUserId(e.target.value)}>
          <option value="">{users.loading ? "Loading users…" : "Select a user"}</option>
          {users.data.map((u) => <option key={u.id} value={u.id}>{u.full_name || u.email}{u.role ? ` — ${u.role}` : ""}</option>)}
        </select>
      </Field>
      <div className="flex gap-2">
        <button className={btnPrimary} disabled={!!busy} onClick={() => run("assign")}>
          {busy === "assign" ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}Assign
        </button>
        <button className={btnGhost} disabled={!!busy} onClick={() => run("remove")}>
          {busy === "remove" ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserMinus className="h-4 w-4" />}Remove
        </button>
      </div>
    </Modal>
  );
}
