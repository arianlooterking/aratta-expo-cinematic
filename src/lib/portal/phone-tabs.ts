import type { Department, StaffRole } from "./types";

export type PhoneTab = "home" | "map" | "handover" | "sales" | "accounting" | "chat" | "tasks";

/**
 * The five places a person reaches from the bottom of the phone. Home, chat and
 * tasks are for everyone; the two in between follow the person's own work.
 * Everything else stays one tap further, under "More".
 */
export function phoneTabs(user: { role: StaffRole; departments: readonly Department[] }, can: { finance: boolean }): PhoneTab[] {
  const leads = user.role === "owner" || user.role === "admin" || user.role === "manager";
  const d = new Set(user.departments);
  const sells = d.has("sales") || d.has("marketing") || d.has("executive");
  let work: [PhoneTab, PhoneTab] = ["map", "sales"];
  if (!leads && !sells) {
    if (d.has("operations") || d.has("logistics")) work = ["map", "handover"];
    else if (d.has("finance") && can.finance) work = ["sales", "accounting"];
  }
  return ["home", work[0], "chat", work[1], "tasks"];
}
