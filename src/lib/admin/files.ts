import "server-only";
import { z } from "zod";
import { isUuid, zText } from "./forms";

export { BUCKET } from "./staff";
export * from "./file-types";
import { fileType, KINDS, MAX_FILE_BYTES, type Kind } from "./file-types";

/** Storage key for one upload: projects/<project>/<asset>/<random>.<ext>. The original name is kept in the row. */
export const assetFolder = (projectId: string, assetId: string) => `projects/${projectId}/${assetId}/`;

const isKind = (v: unknown): v is Kind => KINDS.some((k) => k.value === v);

export const uploadMetaSchema = z.object({
  assetId: z.string().refine((v) => !v || isUuid(v)).transform((v) => v || null),
  projectId: z.string().refine((v) => !v || isUuid(v), "Choose a project.").transform((v) => v || null),
  taskId: z.string().refine((v) => !v || isUuid(v), "Choose a task from the list.").transform((v) => v || null),
  title: z.string().trim().max(200, "Title is limited to 200 characters."),
  kind: z.string().refine(isKind, "Choose a file type.").transform((v) => v as Kind),
  fileName: z.string().trim().min(1, "Choose a file.").max(255, "That file name is too long."),
  fileSize: z.number().int().min(1, "That file is empty.").max(MAX_FILE_BYTES, "That file is larger than 50 MB."),
}).refine((v) => !!fileType(v.fileName), { path: ["fileName"], message: "Use AI, PSD, CDR, PDF, PNG, JPG or ZIP." })
  .refine((v) => v.assetId || v.projectId, { path: ["projectId"], message: "Choose a project." });

export const assetEditSchema = z.object({
  title: zText.required(200, "Title"),
  kind: z.string().refine(isKind, "Choose a file type.").transform((v) => v as Kind),
  task_id: z.string().refine((v) => !v || isUuid(v), "Choose a task from the list.").transform((v) => v || null),
});
