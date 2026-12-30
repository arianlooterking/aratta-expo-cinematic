import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import {
  ACCESS_LIMITS,
  accessRequestMessages,
  accessRequestProblem,
  cleanPhone,
  profileProblem,
  requestStep,
  signUpProblem,
} from "../src/lib/platform/access-requests.ts";
import { providersFromSettings, providersOverridden, signInProviders } from "../src/lib/platform/sign-in.ts";
import { DemoStore } from "../src/lib/portal/demo-store.ts";
import { demoSeed } from "../src/lib/portal/demo-seed.ts";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const MIGRATION = "../supabase/migrations/20261112140000_access_requests.sql";

const good = { email: "sara@example.com", password: "long-enough-1", fullName: "Sara Ahmadi", phone: "0912 345 6789" };

test("Google and Apple buttons follow the Supabase project unless the env var says otherwise", () => {
  assert.deepEqual(providersFromSettings({ external: { google: true, apple: false, email: true } }), ["google"]);
  assert.deepEqual(providersFromSettings({ external: { google: true, apple: true } }), ["google", "apple"]);
  assert.deepEqual(providersFromSettings({ external: { google: "true" } }), [], "only a real true counts");
  assert.deepEqual(providersFromSettings({}), []);
  assert.deepEqual(providersFromSettings(null), []);
  assert.deepEqual(providersFromSettings("oops"), []);
  assert.equal(providersOverridden(undefined), false);
  assert.equal(providersOverridden("  "), false);
  assert.equal(providersOverridden("google"), true);
  assert.equal(providersOverridden("none"), true, "any value overrides");
  assert.deepEqual(signInProviders("none"), [], "and 'none' hides both");
});

test("the provider lookup is cached, times out and never breaks the page", async () => {
  const source = await read("../src/lib/platform/providers.ts");
  assert.match(source, /import "server-only"/);
  assert.match(source, /\/auth\/v1\/settings/);
  assert.match(source, /apikey: key/);
  assert.match(source, /AbortSignal\.timeout/);
  assert.match(source, /FRESH_MS = 5 \* 60_000/);
  assert.match(source, /catch \{[\s\S]*return \[\];/);
  assert.match(source, /providersOverridden\(setting\)\) return signInProviders\(setting\)/);
});

test("the request form follows the database's rules", () => {
  assert.equal(signUpProblem(good), null);
  assert.equal(signUpProblem({ ...good, email: "nope" }), "email");
  assert.equal(signUpProblem({ ...good, email: `${"a".repeat(250)}@x.co` }), "email");
  assert.equal(signUpProblem({ ...good, password: "123456789" }), "password_short");
  assert.equal(signUpProblem({ ...good, password: "x".repeat(10) }), null);
  assert.equal(signUpProblem({ ...good, password: "گ".repeat(40) }), "password_long", "bcrypt reads 72 bytes");
  assert.equal(signUpProblem({ ...good, fullName: "   " }), "name");
  assert.equal(signUpProblem({ ...good, phone: "12" }), "phone");
  assert.equal(profileProblem({ ...good, company: "c".repeat(ACCESS_LIMITS.company + 1) }), "too_long");
  assert.equal(profileProblem({ ...good, note: "n".repeat(ACCESS_LIMITS.note + 1) }), "too_long");
  assert.equal(profileProblem({ ...good, jobTitle: "t".repeat(ACCESS_LIMITS.jobTitle) }), null);
  assert.equal(cleanPhone("۰۹۱۲ ۳۴۵-۶۷۸۹"), "09123456789");
  assert.equal(cleanPhone("+98 (912) 345 6789"), "+989123456789");
});

test("refusals from the database read as plain reasons", () => {
  assert.equal(accessRequestProblem({ message: "access_request:later" }), "later");
  assert.equal(accessRequestProblem({ message: "access_request:closed" }), "closed");
  assert.equal(accessRequestProblem({ message: "access_request:made_up" }), "unknown");
  assert.equal(accessRequestProblem({ message: "access_request:unverified_invite" }), "unverified_invite");
  assert.equal(accessRequestProblem({ message: "access_request:two_sign_ins" }), "two_sign_ins");
  assert.equal(accessRequestProblem({ message: "Only an owner can grant owner access" }), "owner_only");
  assert.equal(accessRequestProblem({ message: "Only admins and owners decide access requests" }), "not_permitted");
  assert.equal(accessRequestProblem({ name: "AuthRetryableFetchError" }), "offline");
  assert.equal(accessRequestProblem(new TypeError("Failed to fetch")), "offline");
  assert.equal(accessRequestProblem(null), "unknown");
  for (const [code, text] of Object.entries(accessRequestMessages)) {
    assert.ok(text.fa && text.en, `${code} has both languages`);
    assert.doesNotMatch(text.fa, /[0-9]/, `${code} uses Persian digits`);
  }
});

test("a signed-in outsider sees the right step", () => {
  assert.equal(requestStep({ request: null, staffStatus: null }), "profile");
  assert.equal(requestStep({ request: { state: "pending" }, staffStatus: null }), "waiting");
  assert.equal(requestStep({ request: { state: "pending" }, staffStatus: null, editing: true }), "profile");
  assert.equal(requestStep({ request: { state: "declined" }, staffStatus: null, editing: true }), "declined", "no edits after a decision");
  assert.equal(requestStep({ request: { state: "approved" }, staffStatus: null }), "inactive");
  assert.equal(requestStep({ request: null, staffStatus: "suspended" }), "inactive");
});

test("pages send each person to the right place", async () => {
  const proxy = await read("../src/lib/supabase/proxy.ts");
  assert.match(proxy, /staff\\\/\(\?:sign-in\|join\)/, "the join page opens without a session");
  const layout = await read("../src/app/[lang]/staff/(portal)/layout.tsx");
  assert.match(layout, /session\.state === "pending"\) redirect\(`\/\$\{lang\}\/staff\/request`\)/);
  const request = await read("../src/app/[lang]/staff/request/page.tsx");
  assert.match(request, /session\.state === "active"\) redirect/);
  const panels = await read("../src/components/platform/AccessRequestPanels.tsx");
  assert.match(panels, /rpc\("access_request_sign_up"/);
  assert.match(panels, /rpc\("access_request_save"/);
  assert.match(panels, /action="\/auth\/sign-out"/);
  const buttons = await read("../src/components/platform/ProviderButtons.tsx");
  assert.match(buttons, /new URL\("\/auth\/callback", window\.location\.origin\)/, "returns to the origin it started on");
  assert.match(buttons, /startNativeSignIn/, "the phone app uses the system browser");
});

test("the demo approves and declines requests like the database", async () => {
  const seed = demoSeed();
  const store = new DemoStore(() => seed);
  const [partner, matching] = seed.access_requests;
  const team = seed.teams[0];
  const approved = await store.approveAccessRequest(partner.id, { role: "member", departments: ["operations"], teamIds: [team.id] });
  assert.equal(approved.ok, true);
  const snapshot = (table) => store.getSnapshot(table).rows;
  const rows = () => {
    const unsubscribe = [];
    for (const table of ["staff_members", "teams", "access_requests", "notifications"]) unsubscribe.push(store.subscribe(table, null, () => {}));
    return unsubscribe;
  };
  const stop = rows();
  await new Promise((resolve) => setTimeout(resolve, 5));
  const staff = snapshot("staff_members").find((s) => s.email === "partner@buildco.example");
  assert.equal(staff?.status, "active");
  assert.equal(staff?.role, "member");
  assert.equal(staff?.avatar_url, partner.avatar, "the picture they chose comes along");
  assert.deepEqual(staff?.departments, ["operations"]);
  assert.ok(snapshot("teams").find((t) => t.id === team.id)?.member_ids.includes(staff.id), "joins the chosen team");
  assert.equal(snapshot("access_requests").find((r) => r.id === partner.id)?.state, "approved");
  assert.ok(snapshot("notifications").find((n) => n.entity_id === partner.id)?.read_at, "and it leaves the bell");
  assert.equal((await store.approveAccessRequest(partner.id, { role: "member", departments: [], teamIds: [] })).ok, false, "only once");

  // An unverified request with an invited colleague's email is never put on
  // that colleague's record, before or after a decline.
  const invited = seed.staff_members.find((s) => s.email === matching.email);
  assert.equal(invited?.status, "invited");
  const refused = await store.approveAccessRequest(matching.id, { role: "viewer", departments: [], teamIds: [] });
  assert.equal(refused.ok, false, "an unchecked email is not approved onto an invite");
  assert.equal(accessRequestProblem({ message: refused.error }), "unverified_invite");
  assert.equal((await store.declineAccessRequest(matching.id, "  Not yet ")).ok, true);
  await new Promise((resolve) => setTimeout(resolve, 5));
  const declined = snapshot("access_requests").find((r) => r.id === matching.id);
  assert.equal(declined?.state, "declined");
  assert.equal(declined?.decline_reason, "Not yet");
  assert.equal((await store.declineAccessRequest(matching.id, null)).ok, false, "no second decline");
  assert.equal((await store.approveAccessRequest(matching.id, { role: "viewer", departments: [], teamIds: [] })).ok, false, "still refused after a decline");
  await new Promise((resolve) => setTimeout(resolve, 5));
  const untouched = snapshot("staff_members").find((s) => s.id === invited.id);
  assert.equal(untouched?.status, "invited");
  assert.equal(snapshot("staff_members").filter((s) => s.email === matching.email).length, 1, "no second record");
  for (const unsubscribe of stop) unsubscribe();
});

test("the picture update closes its functions, keeps outside addresses out and tells the admins", async () => {
  const sql = await read("../supabase/migrations/20261230210000_pictures_and_request_alerts.sql");
  const created = [...sql.matchAll(/create or replace function public\.([a-z_]+)\(/g)].map((m) => m[1]);
  assert.equal(created.length, 6);
  const closed = [...sql.matchAll(/revoke execute on function([^;]+)from public, anon, authenticated, service_role;/g)].map((m) => m[1]).join(" ");
  for (const name of created) assert.ok(closed.includes(`public.${name}(`), name);
  assert.doesNotMatch(sql, /to anon/);
  assert.match(sql, /after insert on public\.access_requests/);
  assert.match(sql, /role_rank\('admin'\)/);
});

test("the migration closes every new table and function before granting", async () => {
  const sql = await read(MIGRATION);
  for (const table of ["access_settings", "access_requests", "access_request_signups"]) {
    assert.match(sql, new RegExp(`revoke all on public\\.${table} from public, anon, authenticated, service_role`), table);
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`), table);
  }
  const created = [...sql.matchAll(/create or replace function public\.([a-z_]+)\(/g)].map((m) => m[1]);
  assert.ok(created.length >= 14);
  for (const name of created) {
    assert.match(sql, new RegExp(`revoke execute on function public\\.${name}\\([^)]*\\) from public, anon, authenticated, service_role`), name);
  }
  assert.match(sql, /grant execute on function public\.access_request_sign_up\(text, text, text, text, text, text, text\) to anon;/);
  assert.doesNotMatch(sql, /grant [a-z, ]+ on public\.access_requests to anon/);
  assert.match(sql, /length\(p_password\) < 10/);
  assert.match(sql, />= 20 then/);
  assert.match(sql, />= 200 then/);
  assert.match(sql, /auth_account_put_password\(v_email, p_password, false\)/, "reuses the account function");
});
