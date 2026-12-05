"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { Avatar } from "@/components/admin/common";
import { FormError, FormField, formHelpers } from "@/components/admin/form";
import { RATE_TYPES, RECORD_STATUSES, WORK_TYPES } from "@/components/admin/status";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { buttonStyles, Card, Input, Select, Textarea } from "@/components/admin/ui";
import type { FormState } from "@/lib/admin/forms";
import { saveStaff } from "./actions";

export interface StaffFormValues {
  id?: string; full_name: string; email: string; phone: string; skills: string; work_type: string; rate_type: string;
  agreed_rate_paise: string; joined_on: string; status: string; notes: string; avatarUrl?: string | null;
}

const SIZE = 320;

/** Crop to a centred square and shrink to 320 px WebP, so uploads stay small. */
async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(SIZE, side);
  canvas.getContext("2d")!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.86));
  if (!blob) return file;
  return new File([blob], "avatar.webp", { type: blob.type || "image/webp" });
}

export function StaffForm({ initial, skillSuggestions }: { initial: StaffFormValues; skillSuggestions: string[] }) {
  const [state, action] = useActionState<FormState, FormData>(saveStaff, null);
  const { value, error, formKey } = formHelpers(state, { ...initial });
  const [preview, setPreview] = useState<string | null>(initial.avatarUrl ?? null);
  const [removed, setRemoved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const small = await shrink(file);
      const dt = new DataTransfer();
      dt.items.add(small);
      input.files = dt.files;
      setPreview(URL.createObjectURL(small));
    } catch {
      setPreview(URL.createObjectURL(file)); // the server still checks type and size
    }
    setRemoved(false);
  }

  const cancelHref = initial.id ? `/admin/staff/${initial.id}` : "/admin/staff";
  return (
    <form key={formKey} action={action} className="grid gap-6" noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <FormError state={state} />

      <Card className="grid gap-5 p-5 md:grid-cols-2">
        <div className="flex items-center gap-4 md:col-span-2">
          {preview && !removed ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview or signed URL
            <img src={preview} alt="" width={64} height={64} className="size-16 rounded-full object-cover" />
          ) : <Avatar name={value("full_name") || "?"} size={64} />}
          <div className="grid gap-1.5">
            <label htmlFor="avatar" className="text-[13px] font-semibold">Profile image <span className="font-normal text-muted">(optional)</span></label>
            <input ref={fileRef} id="avatar" name="avatar" type="file" accept="image/jpeg,image/png,image/webp" onChange={onPick}
              className="text-sm file:mr-3 file:rounded-full file:border file:border-line file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-semibold" />
            {error("avatar") && <p className="text-[13px] text-danger">{error("avatar")}</p>}
            {initial.avatarUrl && (
              <label className="flex items-center gap-2 text-[13px] text-muted">
                <input type="checkbox" name="remove_avatar" value="yes" checked={removed}
                  onChange={(e) => { setRemoved(e.target.checked); if (e.target.checked && fileRef.current) fileRef.current.value = ""; }} className="size-4" />
                Remove current image
              </label>
            )}
          </div>
        </div>

        <FormField name="full_name" label="Full name" error={error("full_name")}>
          <Input id="full_name" name="full_name" defaultValue={value("full_name")} required maxLength={120} autoComplete="off" />
        </FormField>
        <FormField name="status" label="Status" error={error("status")}>
          <Select id="status" name="status" defaultValue={value("status") || "active"}>
            {RECORD_STATUSES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </FormField>
        <FormField name="email" label="Email" error={error("email")}>
          <Input id="email" name="email" type="email" defaultValue={value("email")} maxLength={254} autoComplete="off" />
        </FormField>
        <FormField name="phone" label="Phone" error={error("phone")}>
          <Input id="phone" name="phone" type="tel" defaultValue={value("phone")} maxLength={40} autoComplete="off" />
        </FormField>
        <FormField name="skills" label="Skills" hint="Separate with commas, e.g. Logo design, Packaging" error={error("skills")} className="md:col-span-2">
          <Input id="skills" name="skills" defaultValue={value("skills")} list="skill-suggestions" autoComplete="off" />
        </FormField>
        <datalist id="skill-suggestions">{skillSuggestions.map((s) => <option key={s} value={s} />)}</datalist>
      </Card>

      <Card className="grid gap-5 p-5 md:grid-cols-2">
        <FormField name="work_type" label="Work type" error={error("work_type")}>
          <Select id="work_type" name="work_type" defaultValue={value("work_type") || "freelance"}>
            {WORK_TYPES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </FormField>
        <FormField name="joined_on" label="Joining date" error={error("joined_on")}>
          <Input id="joined_on" name="joined_on" type="date" defaultValue={value("joined_on")} />
        </FormField>
        <FormField name="rate_type" label="Rate type" error={error("rate_type")}>
          <Select id="rate_type" name="rate_type" defaultValue={value("rate_type")}>
            <option value="">Not set</option>
            {RATE_TYPES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </FormField>
        <FormField name="agreed_rate_paise" label="Agreed rate (₹)" hint="Leave empty for salaried staff." error={error("agreed_rate_paise")}>
          <Input id="agreed_rate_paise" name="agreed_rate_paise" inputMode="decimal" defaultValue={value("agreed_rate_paise")} placeholder="e.g. 25,000" />
        </FormField>
        <FormField name="notes" label="Internal notes" hint="Only admins see these." error={error("notes")} className="md:col-span-2">
          <Textarea id="notes" name="notes" defaultValue={value("notes")} maxLength={5000} />
        </FormField>
      </Card>

      <div className="flex gap-2">
        <SubmitButton pendingLabel="Saving…">{initial.id ? "Save changes" : "Add person"}</SubmitButton>
        <Link href={cancelHref} className={buttonStyles({ variant: "ghost" })}>Cancel</Link>
      </div>
    </form>
  );
}
