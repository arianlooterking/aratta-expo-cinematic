import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";
import { checkKeptOpen, checkUp } from "../scripts/check-site.mjs";

/** A small site on this computer; `answer(request, response)` decides what it says. */
async function withSite(answer, run) {
  const server = http.createServer(answer);
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  try {
    return await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

const quick = { pause: 1, timeout: 200 };
const say = (status) => (_, response) => {
  response.statusCode = status;
  response.end("{}");
};

test("the watch tells a working site, a silent database and a dead site apart", async () => {
  assert.equal((await withSite(say(200), (site) => checkUp(site, quick))).state, "up");
  assert.equal((await withSite(say(503), (site) => checkUp(site, quick))).state, "database-silent");
  assert.equal((await withSite(say(502), (site) => checkUp(site, quick))).state, "down");
  assert.equal((await withSite(() => {}, (site) => checkUp(site, quick))).state, "down");
});

test("one bad moment is not an outage", async () => {
  let asked = 0;
  const result = await withSite(
    (request, response) => say(++asked < 3 ? 502 : 200)(request, response),
    (site) => checkUp(site, quick),
  );
  assert.deepEqual([result.state, result.tries], ["up", 3]);
});

test("a connection that goes silent after its first answers is noticed", async () => {
  assert.equal((await withSite(say(200), (site) => checkKeptOpen(site, quick))).answered, 8);

  const perConnection = new WeakMap();
  const result = await withSite(
    (request, response) => {
      const nth = (perConnection.get(request.socket) ?? 0) + 1;
      perConnection.set(request.socket, nth);
      if (nth < 5) response.end("{}");
    },
    (site) => checkKeptOpen(site, quick),
  );
  assert.equal(result.answered, 4);
});
