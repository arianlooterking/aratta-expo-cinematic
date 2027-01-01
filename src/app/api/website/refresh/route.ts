import { revalidateTag } from "next/cache";
import { getStaffSession, hasRole } from "@/lib/platform/session";

export const dynamic = "force-dynamic";

/**
 * Shows a colleague's change on the public website at once instead of within
 * ten minutes. It only drops cached copies; the pages read the database again.
 */
export async function POST() {
  const session = await getStaffSession();
  if (session.state === "unconfigured") return Response.json({ ok: true, demo: true });
  if (session.state !== "active" || !(hasRole(session.staff, "member") || session.staff.website_editor)) return Response.json({ ok: false }, { status: 403 });
  revalidateTag("website-news", { expire: 0 });
  revalidateTag("website-content", { expire: 0 });
  revalidateTag("website-exhibitions", { expire: 0 });
  return Response.json({ ok: true });
}
