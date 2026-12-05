import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/admin/auth";
import { BUCKET } from "@/lib/admin/files";
import { isUuid } from "@/lib/admin/forms";
import { createClient } from "@/lib/supabase/server";

/**
 * Private file access: an admin is sent to a signed URL that works for 60 seconds.
 * ?inline=1 opens it in the browser (previews); otherwise it downloads under the original name.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ versionId: string }> }) {
  const session = await getAdminSession();
  if (!session || session === "no-access") return new NextResponse("Not allowed", { status: 403 });
  const { versionId } = await params;
  if (!isUuid(versionId)) return new NextResponse("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: v } = await supabase.from("file_versions").select("storage_path, original_name").eq("id", versionId).maybeSingle();
  if (!v) return new NextResponse("Not found", { status: 404 });
  const inline = request.nextUrl.searchParams.get("inline") === "1";
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(v.storage_path, 60, inline ? undefined : { download: v.original_name });
  if (error || !data) return new NextResponse("File unavailable", { status: 502 });
  return NextResponse.redirect(data.signedUrl, { status: 303, headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" } });
}
