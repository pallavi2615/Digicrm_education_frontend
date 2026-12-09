// src/components/student/form-customizer.tsx
// Edit the tenant's student registration form from inside the "Add student" dialog.
// It is the same builder used on the settings page (GET/PUT /student-forms/form), plus a Done button.
import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudentFormBuilder } from "@/components/student/form-builder";

export function FormCustomizer({ onDone }: { tenantId?: number | null; onDone: () => void }) {
  const [dirty, setDirty] = useState(false);
  const done = () => {
    if (dirty && !confirm("You have unsaved changes. Leave without saving?")) return;
    onDone();
  };
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">Add, edit, reorder or remove inputs, then click Save form. Changes apply to student registration immediately.</p>
      <StudentFormBuilder onDirtyChange={setDirty} />
      <div className="flex justify-end">
        <Button size="sm" onClick={done}><Check className="h-4 w-4 mr-1" />Done</Button>
      </div>
    </div>
  );
}
