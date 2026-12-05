"use client";

import type { FormState } from "@/lib/admin/forms";
import { Alert, cn, Field } from "./ui";

/**
 * Reads a create/edit form's state: after a failed submit, fields show what was typed
 * (React resets a form after its action, to the inputs' defaultValue).
 */
export function formHelpers(state: FormState, saved: Record<string, string | string[] | null | undefined>) {
  const value = (name: string): string => {
    const v = state?.values?.[name] ?? saved[name];
    return Array.isArray(v) ? v.join(", ") : (v ?? "");
  };
  const list = (name: string): string[] => {
    const v = state?.values?.[name] ?? saved[name];
    return Array.isArray(v) ? v : v ? [v] : [];
  };
  const error = (name: string) => state?.fieldErrors?.[name];
  /** Changes after each failed submit: remounting the form makes <select>s show the submitted values too. */
  const formKey = state?.values ? JSON.stringify(state.values) : "initial";
  return { value, list, error, formKey };
}

export function FormError({ state }: { state: FormState }) {
  if (!state?.error) return null;
  return <Alert tone="danger">{state.error}</Alert>;
}

/** Field with id = name and its error wired to aria-describedby. */
export function FormField({ name, label, hint, error, children, className }: { name: string; label: string; hint?: string; error?: string; children: React.ReactNode; className?: string }) {
  return <div className={cn(className)}><Field label={label} hint={hint} error={error} htmlFor={name}>{children}</Field></div>;
}

/** Checkbox list of people (assignees). */
export function PeoplePicker({ name, people, selected, legend, hint }: { name: string; people: { id: string; full_name: string; status?: string; work_type?: string }[]; selected: string[]; legend: string; hint?: string }) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 text-[13px] font-semibold text-ink">{legend}</legend>
      {people.length ? (
        <div className="grid max-h-64 gap-1 overflow-y-auto rounded-lg border border-line bg-white p-2 sm:grid-cols-2">
          {people.map((p) => (
            <label key={p.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-paper">
              <input type="checkbox" name={name} value={p.id} defaultChecked={selected.includes(p.id)} className="size-4 accent-[#161513]" />
              <span className="truncate">{p.full_name}</span>
              {p.status === "inactive" && <span className="text-xs text-stone">(inactive)</span>}
              {p.work_type === "freelance" && <span className="ml-auto text-[11px] text-stone">Freelance</span>}
            </label>
          ))}
        </div>
      ) : <p className="text-sm text-muted">No active staff yet. Add people under Staff &amp; Freelancers first.</p>}
      {hint && <p className="text-[13px] text-muted">{hint}</p>}
    </fieldset>
  );
}
