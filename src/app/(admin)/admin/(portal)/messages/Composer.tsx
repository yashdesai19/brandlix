"use client";

import { useActionState } from "react";
import { FormError, formHelpers } from "@/components/admin/form";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Alert, cn, Select, Textarea } from "@/components/admin/ui";
import type { FormState } from "@/lib/admin/forms";
import { postMessage } from "./actions";

/**
 * Writes to the communication log. `taskId` makes it a task comment; `projectId` ties a note to a
 * project; with `projects` the admin picks a project (or none) and the kind.
 */
export function Composer({ taskId, projectId, projects, placeholder = "Write a note…" }: {
  taskId?: string; projectId?: string; projects?: { id: string; code: string; name: string }[]; placeholder?: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(postMessage, null);
  const posted = state?.values?.posted === "yes" && !state.error;
  const { value, error, formKey } = formHelpers(posted ? null : state, { body: "", kind: "note", project_id: projectId ?? "" });
  const fixedKind = taskId ? "comment" : projects ? null : "note";

  return (
    <form key={posted ? `posted-${formKey}` : formKey} action={action} className="grid gap-3">
      <FormError state={posted ? null : state} />
      {posted && <Alert tone="success">Posted.</Alert>}
      {taskId && <input type="hidden" name="task_id" value={taskId} />}
      {fixedKind && <input type="hidden" name="kind" value={fixedKind} />}
      {!projects && projectId && <input type="hidden" name="project_id" value={projectId} />}
      {projects && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-semibold text-muted">Type
            <Select name="kind" id="kind" defaultValue={value("kind")} className="h-10">
              <option value="note">Internal note</option>
              <option value="announcement">Announcement</option>
            </Select>
          </label>
          <label className="grid gap-1 text-xs font-semibold text-muted">Project
            <Select name="project_id" id="message_project" defaultValue={value("project_id")} className="h-10">
              <option value="">General (no project)</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
            </Select>
          </label>
        </div>
      )}
      <label htmlFor="body" className="sr-only">Message</label>
      <Textarea id="body" name="body" defaultValue={value("body")} maxLength={5000} placeholder={placeholder} className={cn("min-h-24", error("body") && "border-danger")} aria-invalid={!!error("body")} />
      {error("body") && <p className="-mt-1 text-[13px] text-danger">{error("body")}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton size="sm" pendingLabel="Posting…">{taskId ? "Add comment" : "Post"}</SubmitButton>
        {projects && (
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" name="pinned" value="yes" className="size-4" /> Pin (announcements)
          </label>
        )}
      </div>
    </form>
  );
}
