// src/components/student/add-student-dialog.tsx
// Add-student popup. It renders the tenant's student registration form (GET /student-forms/config) and registers
// the student with POST /student-forms/submit. All of that lives in DynamicStudentForm; this is the dialog shell.
// "Customize form" switches the dialog to the form builder (GET/PUT /student-forms/form); Done goes back to the
// form, which reloads so new / removed fields show up immediately.
//
// The old version of this file talked to the removed versioned API (/versions, sections, publish), which no longer
// exists on the backend, so every request failed.
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DynamicStudentForm } from "@/components/student/dynamic-student-form";
import { FormCustomizer } from "@/components/student/form-customizer";

export function AddStudentDialog({ open, onClose, onRegistered }: { open: boolean; onClose: () => void; onRegistered?: () => void }) {
  const [customizing, setCustomizing] = useState(false);
  const [formKey, setFormKey] = useState(0); // bump to remount (reload) the form after customizing

  // Always reopen on the registration form.
  useEffect(() => { if (!open) setCustomizing(false); }, [open]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{customizing ? "Customize student form" : "Add student"}</DialogTitle>
        </DialogHeader>
        {open && (customizing ? (
          <FormCustomizer onDone={() => { setCustomizing(false); setFormKey((k) => k + 1); }} />
        ) : (
          <DynamicStudentForm
            key={formKey}
            tenantId={null}
            embedded
            onCustomize={() => setCustomizing(true)}
            onRegistered={() => onRegistered?.()}
            onFinished={onClose}
          />
        ))}
      </DialogContent>
    </Dialog>
  );
}