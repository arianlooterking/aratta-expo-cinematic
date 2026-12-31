// "npm run build". On Liara (ARATTA_HOST=liara in the app's settings) it builds
// only the Next site, with the public settings in deploy/liara.env, and puts the
// pages and pictures next to the small server Next writes. Everywhere else it
// builds the Next site and the Sites worker, as before.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";

// Pictures of earlier designs that no page shows. Liara sends the finished site from Germany to
// Iran within 15 minutes, build included, so they stay behind.
const unused = ["public/hero", "public/brand", "public/concepts"];
const onLiara = process.env.ARATTA_HOST === "liara";
const env = { ...process.env };

if (onLiara) {
  // What the owner sets in Liara's settings wins over the file.
  for (const [name, value] of Object.entries(parseEnv(readFileSync("deploy/liara.env", "utf8")))) {
    if (!env[name]) env[name] = value;
  }
  env.NEXT_PUBLIC_APP_VERSION ||= buildName();
}
console.log(onLiara ? `Building for Liara, version ${env.NEXT_PUBLIC_APP_VERSION}` : "Building the Next site and the Sites worker");

run("next", ["build", "--webpack"]);
if (onLiara) {
  const server = ".next/standalone";
  if (existsSync(server)) {
    cpSync("public", `${server}/public`, { recursive: true, filter: (from) => !unused.some((dir) => join(from) === join(dir)) });
    cpSync(".next/static", `${server}/.next/static`, { recursive: true });
  }
  // On Liara's own machine (its copy of the source has no .git) nothing is kept for a next build,
  // and the pictures are packed once: Liara adds this "public" folder to the server's own copy.
  if (existsSync(server) && !existsSync(".git")) {
    for (const dir of ["public", ".next/cache"]) rmSync(dir, { recursive: true, force: true });
    mkdirSync("public");
    writeFileSync("public/.keep", "");
  }
} else {
  if (!existsSync("node_modules/vinext")) {
    console.error('The tools are missing. Run "npm ci --include=dev" first (see .npmrc).');
    process.exit(1);
  }
  run("vinext", ["build"]);
}

function run(command, args) {
  const { status } = spawnSync(command, args, { stdio: "inherit", env, shell: process.platform === "win32" });
  if (status !== 0) process.exit(status ?? 1);
}

/** The commit when the source still knows it, else the time of the build. */
function buildName() {
  try {
    return execFileSync("git", ["rev-parse", "--short=12", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return new Date().toISOString().replace(/\D/g, "").slice(0, 12);
  }
}
