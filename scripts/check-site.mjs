/**
 * Looks at the live site from outside, the way a visitor does.
 *
 *   node scripts/check-site.mjs https://arattaexpo.ir
 *
 * 1. Is it up? /api/health, three tries. No answer, an error, or a silent
 *    database ends with exit code 1, so whoever runs this hears about it.
 * 2. Does a kept-open connection keep answering? Browsers send many requests
 *    over one connection. On 1 January 2027 the route to Liara answered the
 *    first two to four and then went silent, while every single request looked
 *    fine. That is printed as a warning: restarting the site cannot fix it.
 */
import http from "node:http";
import https from "node:https";
import { pathToFileURL } from "node:url";

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** One GET. Never throws: a failure comes back as `{ error }`. */
export function ask(url, { agent, timeout = 20_000 } = {}) {
  const started = Date.now();
  return new Promise((done) => {
    const finish = (result) => done({ ms: Date.now() - started, ...result });
    const request = (url.startsWith("https:") ? https : http).get(
      url,
      { agent, headers: { "User-Agent": "aratta-site-watch" }, signal: AbortSignal.timeout(timeout) },
      (response) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (part) => (body += part));
        response.on("end", () => finish({ status: response.statusCode, body }));
        response.on("error", (error) => finish({ error: error.code ?? error.name }));
      },
    );
    request.on("error", (error) => finish({ error: error.code ?? error.name }));
  });
}

/** `up`, `database-silent` or `down`, after as many tries as it takes. */
export async function checkUp(site, { tries = 3, pause = 20_000, timeout } = {}) {
  let last;
  for (let turn = 0; turn < tries; turn++) {
    if (turn) await wait(pause);
    last = await ask(`${site}/api/health`, { timeout });
    if (last.status === 200) return { state: "up", ms: last.ms, tries: turn + 1 };
  }
  // 503 comes from the site itself, so the site is there and its database is not.
  return { state: last.status === 503 ? "database-silent" : "down", reason: last.error ?? `HTTP ${last.status}`, tries };
}

/** How many of `count` requests in a row one single connection answers. */
export async function checkKeptOpen(site, { count = 8, timeout = 10_000 } = {}) {
  const agent = new (site.startsWith("https:") ? https : http).Agent({ keepAlive: true, maxSockets: 1 });
  try {
    for (let answered = 0; answered < count; answered++) {
      const reply = await ask(`${site}/api/version`, { agent, timeout });
      if (reply.error) return { answered, count, reason: reply.error };
    }
    return { answered: count, count };
  } finally {
    agent.destroy();
  }
}

async function main(site) {
  const up = await checkUp(site);
  if (up.state !== "up") {
    const what = up.state === "down" ? `${site} does not answer` : `${site} answers, but its database is silent`;
    console.log(`::error title=Website::${what} (${up.reason}, ${up.tries} tries)`);
    process.exitCode = 1;
    return;
  }
  console.log(`${site} is up, ${up.ms} ms, try ${up.tries}`);

  const open = await checkKeptOpen(site);
  if (open.answered < open.count) {
    console.log(
      `::warning title=Route::${site} stops answering after ${open.answered} of ${open.count} requests on one connection (${open.reason}). See docs/launch.md.`,
    );
  } else console.log(`One connection answered all ${open.count} requests`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main((process.argv[2] ?? "https://arattaexpo.ir").replace(/\/+$/, ""));
}
