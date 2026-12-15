// Add college — POST /college/profile
import { defineRoute, Link, useNavigate } from "@/lib/router-compat";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/fintech/ui";
import { CollegeProfileForm } from "@/components/college/profile-form";

export const Route = defineRoute("/_authenticated/college/new")({
  head: () => ({ meta: [{ title: "Add College — DigiCRM" }] }),
  component: NewCollegePage,
});

function NewCollegePage() {
  const nav = useNavigate();
  // The list page passes the selected tenant for super admin: /college/new?tenant_id=3
  const tenantId = new URLSearchParams(window.location.search).get("tenant_id") ?? "";
  return (
    <div className="p-6 space-y-5 max-w-4xl">
      <Link to="/college/all-colleges" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />All colleges</Link>
      <PageHeader title="Add College" subtitle="Create a college profile. You can publish it once the details are complete." />
      <CollegeProfileForm
        college={null}
        defaultTenantId={tenantId}
        onCancel={() => nav("/college/all-colleges")}
        onSaved={(c) => nav(`/college/${c.id}`)}
      />
    </div>
  );
}
