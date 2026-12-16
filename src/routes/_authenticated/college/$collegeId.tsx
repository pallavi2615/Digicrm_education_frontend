// College profile — GET/PUT /college/profile/{id}, PATCH /status
import { useState } from "react";
import { defineRoute, Link } from "@/lib/router-compat";
import { ArrowLeft, Globe, EyeOff, Power, Users, Loader2, Pencil, Eye } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Pill, Loading, ErrorBox, btnGhost } from "@/components/fintech/ui";
import { useLoad } from "@/components/student/ui";
import { useAuth } from "@/hooks/use-auth";
import { CollegeProfileForm } from "@/components/college/profile-form";
import { CollegeDetails } from "@/components/college/profile-details";
import { StaffModal } from "@/components/college/staff-modal";
import { collegeApi, type College, type PublicationStatus } from "@/lib/college.api";

export const Route = defineRoute("/_authenticated/college/$collegeId")({
  head: () => ({ meta: [{ title: "College Profile — DigiCRM" }] }),
  component: CollegeProfilePage,
});

const STATUS_TONE: Record<PublicationStatus, string> = {
  draft: "bg-slate-500/15 text-slate-600",
  published: "bg-emerald-500/15 text-emerald-600",
  unpublished: "bg-orange-500/15 text-orange-600",
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function CollegeProfilePage() {
  const { collegeId } = Route.useParams();
  const id = Number(collegeId);
  const { isAdmin } = useAuth();
  // Only a numeric id is a real college. Anything else (e.g. a module URL that has no page yet) must not hit the API.
  const validId = /^\d+$/.test(String(collegeId));
  const { data: college, loading, error, reload } = useLoad(() => (validId ? collegeApi.get(id) : Promise.resolve(null as College | null)), null as College | null, [id, validId]);
  const [busy, setBusy] = useState(false);
  const [staff, setStaff] = useState(false);
  // /college/3?edit=1 opens straight in edit mode
  const [editing, setEditing] = useState(() => new URLSearchParams(window.location.search).get("edit") === "1");

  async function patch(body: { publication_status?: PublicationStatus; is_active?: boolean }, msg: string) {
    setBusy(true);
    try { await collegeApi.setStatus(id, body); toast.success(msg); reload(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  if (!validId) return (
    <div className="p-6 space-y-3">
      <ErrorBox message="This page does not exist yet. Check the module URL in Settings → Modules." />
      <Link to="/college/all-colleges" className={btnGhost}>Back to colleges</Link>
    </div>
  );
  if (loading && !college) return <div className="p-6"><Loading /></div>;
  if (error || !college) return <div className="p-6 space-y-3"><ErrorBox message={error || "College not found"} /><Link to="/college/all-colleges" className={btnGhost}>Back to colleges</Link></div>;

  const published = college.publication_status === "published";
  return (
    <div className="p-6 space-y-5 max-w-4xl">
      <Link to="/college/all-colleges" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />All colleges</Link>
      <PageHeader
        title={college.institution_name}
        subtitle={college.college_code ? `Code: ${college.college_code}` : "College profile"}
        actions={<>
          {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          <Pill tone={STATUS_TONE[college.publication_status] ?? STATUS_TONE.draft}>{cap(college.publication_status)}</Pill>
          <Pill tone={college.is_active ? "bg-emerald-500/15 text-emerald-600" : "bg-red-500/15 text-red-600"}>{college.is_active ? "Active" : "Inactive"}</Pill>
          <button className={btnGhost} disabled={busy} onClick={() => patch({ publication_status: published ? "unpublished" : "published" }, published ? "College unpublished" : "College published")}>
            {published ? <><EyeOff className="h-4 w-4" />Unpublish</> : <><Globe className="h-4 w-4" />Publish</>}
          </button>
          <button className={btnGhost} disabled={busy} onClick={() => patch({ is_active: !college.is_active }, college.is_active ? "College deactivated" : "College activated")}>
            <Power className="h-4 w-4" />{college.is_active ? "Deactivate" : "Activate"}
          </button>
          <button className={btnGhost} onClick={() => setEditing((v) => !v)}>{editing ? <><Eye className="h-4 w-4" />View details</> : <><Pencil className="h-4 w-4" />Edit profile</>}</button>
          {isAdmin && <button className={btnGhost} onClick={() => setStaff(true)}><Users className="h-4 w-4" />Staff access</button>}
        </>}
      />
      {editing ? (
        <CollegeProfileForm
          college={college}
          onCancel={() => setEditing(false)}
          onSaved={() => { reload(); setEditing(false); }}
        />
      ) : (
        <CollegeDetails college={college} />
      )}
      {staff && <StaffModal college={college} onClose={() => setStaff(false)} />}
    </div>
  );
}
