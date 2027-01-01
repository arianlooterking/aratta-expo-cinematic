import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { test } from "node:test";

import { deviceKind, insideAnotherApp } from "../src/lib/install-prompt.ts";
import { staffWebAppMetadata } from "../src/lib/native/web-app.ts";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; K";

test("a page inside another app is told to move to the browser, a browser never is", () => {
  assert.equal(insideAnotherApp(`${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`), false);
  assert.equal(insideAnotherApp(`${IPHONE} CriOS/140.0 Mobile/15E148 Safari/604.1`), false);
  assert.equal(insideAnotherApp(`${ANDROID}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Mobile Safari/537.36`), false);
  assert.equal(insideAnotherApp("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36"), false);
  assert.equal(insideAnotherApp(`${IPHONE} Mobile/15E148`), true, "an embedded page on an iPhone doesn't name Safari");
  assert.equal(insideAnotherApp(`${IPHONE} Mobile/15E148 Instagram 380.0`), true);
  assert.equal(insideAnotherApp(`${ANDROID}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0 Mobile Safari/537.36`), true);
  assert.equal(insideAnotherApp(`${ANDROID}) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36 Telegram-Android/11.4`), true);
});

test("the steps fit the device in hand", () => {
  assert.equal(deviceKind(`${IPHONE} Safari/604.1`, 5), "iphone");
  assert.equal(deviceKind("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5), "iphone", "an iPad says it is a Mac");
  assert.equal(deviceKind("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0), "computer");
  assert.equal(deviceKind(ANDROID, 5), "android");
});

test("every iPhone screen has its opening picture", async () => {
  const images = staffWebAppMetadata("fa").appleWebApp.startupImage;
  assert.ok(images.length >= 11);
  for (const i of images) await assert.doesNotReject(access(new URL(`../public${i.url}`, import.meta.url)), i.url);
});
