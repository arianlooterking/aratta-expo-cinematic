import assert from "node:assert/strict";
import test from "node:test";
import { phoneTabs } from "../src/lib/portal/phone-tabs.ts";

const tabs = (role, departments, finance = false) => phoneTabs({ role, departments }, { finance }).join(" ");

test("the phone bar follows the person's work", () => {
  assert.equal(tabs("owner", []), "home map chat sales tasks");
  assert.equal(tabs("member", ["sales"]), "home map chat sales tasks");
  assert.equal(tabs("member", ["operations"]), "home map chat handover tasks");
  assert.equal(tabs("member", ["logistics"]), "home map chat handover tasks");
  assert.equal(tabs("member", ["finance"], true), "home sales chat accounting tasks");
});

test("a mixed or unknown job keeps the general bar, and accounting needs access", () => {
  assert.equal(tabs("member", []), "home map chat sales tasks");
  assert.equal(tabs("member", ["operations", "sales"]), "home map chat sales tasks");
  assert.equal(tabs("manager", ["logistics"]), "home map chat sales tasks");
  assert.equal(tabs("member", ["finance"], false), "home map chat sales tasks");
});
