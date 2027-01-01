import "server-only";
import { cache } from "react";
import { isUnreachable, withinPatience } from "@/lib/supabase/patience";
import { createServerSupabase } from "@/lib/supabase/server";
import { googlePhotoUrl } from "@/lib/portal/avatar";
import type { Tables } from "./database.types";

export type StaffMember = Tables<"staff_members">;
export type AccessRequest = Tables<"access_requests">;

export type StaffSession =
  /** Supabase env vars are missing: the portal runs as a local demo. */
  | { state: "unconfigured" }
  | { state: "signed-out" }
  /** The database is not answering, so nobody can say who this is right now. */
  | { state: "unreachable" }
  /** Signed in, but not active staff: someone asking for access, or suspended. */
  | {
      state: "pending";
      email: string | null;
      status: StaffMember["status"] | null;
      /** Their access request, if they have filed one. */
      request: AccessRequest | null;
      /** The name Google or Apple gave, to start the profile step with. */
      suggestedName: string | null;
      /** The picture of their Google account, offered as a profile picture. */
      googlePhoto: string | null;
    }
  | {
      state: "active";
      staff: StaffMember;
      email: string | null;
      /** Still on the starting password an admin handed out: choose your own first. */
      mustChangePassword: boolean;
      /** The picture of their Google account, offered on the first visit. */
      googlePhoto: string | null;
    };

/**
 * Resolves who is looking at a staff page. Cached per request so layouts and
 * pages can both call it without extra round trips.
 */
export const getStaffSession = cache(async (): Promise<StaffSession> => {
  const supabase = await createServerSupabase();
  if (!supabase) return { state: "unconfigured" };

  const { data, error } = await withinPatience(supabase.auth.getUser()).catch((reason: unknown) => ({ data: { user: null }, error: reason }));
  if (isUnreachable(error)) return { state: "unreachable" };
  const { user } = data;
  if (!user) return { state: "signed-out" };

  const { data: staff, error: staffError } = await supabase
    .from("staff_members")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  if (isUnreachable(staffError)) return { state: "unreachable" };

  if (!staff || staff.status !== "active") {
    const { data: request } = await supabase.from("access_requests").select("*").eq("user_id", user.id).maybeSingle();
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const name = [meta.full_name, meta.name].find((v): v is string => typeof v === "string" && v.trim() !== "");
    return {
      state: "pending",
      email: user.email ?? null,
      status: staff?.status ?? null,
      request: request ?? null,
      suggestedName: name?.trim() ?? null,
      googlePhoto: googlePhotoUrl(meta),
    };
  }
  return {
    state: "active",
    staff,
    email: user.email ?? null,
    mustChangePassword: Boolean(user.app_metadata?.must_change_password),
    googlePhoto: googlePhotoUrl(user.user_metadata),
  };
});

export const roleRank: Record<StaffMember["role"], number> = {
  owner: 5,
  admin: 4,
  manager: 3,
  member: 2,
  viewer: 1,
};

export function hasRole(staff: Pick<StaffMember, "role">, minimum: StaffMember["role"]) {
  return roleRank[staff.role] >= roleRank[minimum];
}

export { safeNextPath } from "./redirects";
