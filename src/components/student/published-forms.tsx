// src/components/student/published-forms.tsx
// "Register Student" tab. The backend has a single live form per tenant (no versions),
// so this simply renders the registration form.
import { DynamicStudentForm } from "@/components/student/dynamic-student-form";

export function PublishedForms({ tenantId }: { tenantId: number | null }) {
  return <DynamicStudentForm key={`l-${tenantId}`} tenantId={tenantId} />;
}
