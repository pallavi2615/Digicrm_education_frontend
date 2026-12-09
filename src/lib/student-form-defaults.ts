// src/lib/student-form-defaults.ts
// The "basic" student form every tenant starts with, plus helpers to create/repair it through the student-forms API.
import { studentFormsApi as api, REQUIRED_ACCOUNT_KEYS, type FieldType, type VersionDetail } from "@/lib/student-forms.api";

type SeedField = {
  key: string; label: string; field_type: FieldType; is_required?: boolean; placeholder?: string;
  /** Only keys listed in the backend PROFILE_FIELDS may be mapped. full_name / email / phone need no mapping. */
  maps_to?: string;
};
type SeedSection = { key: string; label: string; description: string; fields: SeedField[] };

export const BASIC_SECTIONS: SeedSection[] = [
  {
    key: "student_details", label: "Student details", description: "Basic details. Name, email and phone create the student login.",
    fields: [
      { key: "full_name", label: "Full name", field_type: "text", is_required: true, placeholder: "Enter full name" },
      { key: "email", label: "Email", field_type: "email", is_required: true, placeholder: "name@example.com" },
      { key: "phone", label: "Phone", field_type: "phone", is_required: true, placeholder: "10-digit mobile number" },
      { key: "city", label: "City", field_type: "text", maps_to: "city" },
      { key: "interested_course", label: "Interested course", field_type: "text", maps_to: "interested_course" },
    ],
  },
  {
    key: "guardian_details", label: "Guardian details", description: "Parent or guardian contact",
    fields: [
      { key: "guardian_name", label: "Guardian name", field_type: "text", maps_to: "guardian_name" },
      { key: "guardian_phone", label: "Guardian phone", field_type: "phone", maps_to: "guardian_phone" },
    ],
  },
];

// The backend rejects null for options / validation / conditional_rules, so always send [] and {}.
const seedField = (section_id: number, f: SeedField, sort_order: number) =>
  api.createField({
    section_id, key: f.key, label: f.label, field_type: f.field_type,
    placeholder: f.placeholder ?? null, help_text: null, is_required: !!f.is_required, sort_order,
    options: [], validation: {}, conditional_rules: {}, maps_to_profile_field: f.maps_to ?? null,
  });

async function seedSection(versionId: number, s: SeedSection, sort_order: number) {
  const { section_id } = await api.createSection(versionId, {
    key: s.key, label: s.label, description: s.description, sort_order, is_active: true,
  });
  for (let i = 0; i < s.fields.length; i++) await seedField(section_id, s.fields[i], i + 1);
}

/** Creates a draft with the basic sections/fields and publishes it. Returns the new version id. */
export async function createBasicForm(tenantId: number | null): Promise<number> {
  const v = await api.createVersion(tenantId);
  for (let i = 0; i < BASIC_SECTIONS.length; i++) await seedSection(v.id, BASIC_SECTIONS[i], i + 1);
  await api.publishVersion(v.id);
  return v.id;
}

const inflight = new Map<string, Promise<number>>();

/**
 * Same as createBasicForm, but concurrent calls for one tenant share a single run.
 * (React dev StrictMode mounts effects twice, and without this two basic forms would be created.)
 */
export function createBasicFormOnce(tenantId: number | null): Promise<number> {
  const key = String(tenantId ?? "own");
  const running = inflight.get(key);
  if (running) return running;
  const p = createBasicForm(tenantId).finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/** Adds any of full_name / email / phone that the version is missing (the backend refuses to publish or register without them). */
export async function addMissingRequiredFields(detail: VersionDetail) {
  const have = new Set(detail.sections.flatMap((s) => s.fields.map((f) => f.key)));
  const basics = BASIC_SECTIONS[0].fields.filter((f) => (REQUIRED_ACCOUNT_KEYS as readonly string[]).includes(f.key) && !have.has(f.key));
  if (!basics.length) return;
  const first = detail.sections[0];
  if (!first) {
    await seedSection(detail.id, { ...BASIC_SECTIONS[0], fields: basics }, 1);
    return;
  }
  let order = (first.fields.at(-1)?.sort_order ?? 0) + 1;
  for (const f of basics) await seedField(first.id, f, order++);
}