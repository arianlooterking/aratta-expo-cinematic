import { APP_VERSION } from "@/lib/app-version";

// Open pages compare this with the build they came from (UpdateNotice).
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ version: APP_VERSION }, { headers: { "Cache-Control": "no-store" } });
}
