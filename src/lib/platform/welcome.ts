// The first visit of a colleague who was let in beforehand: they only add
// their name, mobile number and picture. Pure, so it can be tested in Node.

type Newcomer = {
  role: "owner" | "admin" | "manager" | "member" | "viewer";
  display_name: string | null;
  phone: string | null;
};

/**
 * Whether this colleague still has to introduce themselves. Owners and admins
 * are never held back: they may be the only ones who can fix something.
 */
export function needsWelcome(staff: Newcomer) {
  if (staff.role === "owner" || staff.role === "admin") return false;
  return !staff.display_name?.trim() || !staff.phone?.trim();
}
