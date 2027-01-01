// Aratta: daily backup copy of the portal's data, made for Cloudflare's Free plan
// (10 ms of computing and 50 outside requests per run). So the answers of the
// database go into the store as they are, unread, and the work is split over
// five short runs a night.
//
// Settings of this Worker:
//   Schedule    30-38/2 23 * * *      23:30, :32, :34, :36 and :38 UTC
//   KV binding  BACKUPS
//   Variable    SUPABASE_URL          https://<project>.supabase.co
//   Secret      SUPABASE_SECRET_KEY   a secret key made only for this backup
//
// Keys in KV:  daily/2027-01-01/companies/1, /2 ...   1000 rows each, a JSON list
//              daily/2027-01-01/_run2 ...             counts and problems of a run
//              tables, latest
// Kept 14 days, the copies of the first day of a month 400 days.

const PAGE = 1000;
const DAY = 86400;
const LONG = "audit_log"; // the history of changes, the one long table

const worker = {
  async scheduled(event, env, ctx) {
    const now = new Date(event.scheduledTime);
    const run = Math.floor((now.getUTCMinutes() % 10) / 2);
    ctx.waitUntil(run === 0 ? listTables(env) : copy(env, now.toISOString().slice(0, 10), run));
  },
  // Nothing can be read or started from the internet.
  async fetch() {
    return new Response("Not found", { status: 404 });
  },
};
export default worker;

// Run 0: note the names of all tables, so that new ones are found by themselves.
// A list without an id is a view, worked out from the tables. It is noted, not copied.
async function listTables(env) {
  const response = await ask(env, "/rest/v1/");
  const all = Object.entries((await response.json()).definitions || {}).sort();
  const names = all.filter(([, table]) => table.properties?.id).map(([name]) => name);
  const skipped = all.filter(([, table]) => !table.properties?.id).map(([name]) => name);
  if (names.length) await env.BACKUPS.put("tables", JSON.stringify(names));
  await env.BACKUPS.put("latest/0", JSON.stringify({ tables: names.length, skipped, finished: new Date().toISOString() }));
  console.log(`Backup: ${names.length} tables listed, ${skipped.length} views left out`);
}

// Runs 1 to 3: a third of the tables each. Run 4: the history and the user list.
async function copy(env, day, run) {
  const ttl = day.endsWith("-01") ? 400 * DAY : 14 * DAY;
  const names = (await env.BACKUPS.get("tables", "json")) || [];
  const mine = run === 4 ? [LONG] : names.filter((name, i) => name !== LONG && i % 3 === run - 1);
  const result = { day, run, rows: {}, problems: names.length ? [] : ["the list of tables is missing"] };
  for (const name of mine) {
    try {
      result.rows[name] = await copyTable(env, day, name, ttl);
    } catch (error) {
      result.problems.push(`${name}: ${error.message}`);
    }
  }
  if (run === 4) {
    try {
      const users = await ask(env, "/auth/v1/admin/users?page=1&per_page=1000");
      await env.BACKUPS.put(`daily/${day}/_users/1`, users.body, { expirationTtl: ttl });
    } catch (error) {
      result.problems.push(`_users: ${error.message}`);
    }
  }
  result.finished = new Date().toISOString();
  await env.BACKUPS.put(`daily/${day}/_run${run}`, JSON.stringify(result), { expirationTtl: ttl });
  await env.BACKUPS.put(`latest/${run}`, JSON.stringify(result));
  // The log keeps counts only, never any row.
  console.log(`Backup ${day} run ${run}: ${Object.keys(result.rows).length} tables, ${result.problems.length} problems`);
}

async function copyTable(env, day, name, ttl) {
  for (let page = 1, offset = 0; ; page++, offset += PAGE) {
    const path = `/rest/v1/${encodeURIComponent(name)}?select=*&order=id.asc&limit=${PAGE}&offset=${offset}`;
    const response = await ask(env, path, { prefer: "count=exact" });
    const total = Number((response.headers.get("content-range") || "").split("/")[1]);
    if (!Number.isInteger(total)) throw new Error("the database did not say how many rows there are");
    await env.BACKUPS.put(`daily/${day}/${name}/${page}`, response.body, {
      expirationTtl: ttl,
      metadata: { from: offset, total },
    });
    if (offset + PAGE >= total) return total;
  }
}

async function ask(env, path, headers = {}) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(env.SUPABASE_URL + path, {
      headers: { ...headers, apikey: env.SUPABASE_SECRET_KEY },
    });
    if (response.ok) return response;
    await response.body?.cancel();
    if (response.status < 500 || attempt === 2) throw new Error(`HTTP ${response.status}`);
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
}
