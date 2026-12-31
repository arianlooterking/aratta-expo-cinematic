import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

/** Files the app imports that live outside src, such as the workbook reader in scripts. */
function importedFromOutside() {
  const found = new Set();
  const read = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) read(file);
      else if (/\.(tsx?|mjs)$/.test(entry.name))
        for (const [, name] of readFileSync(file, "utf8").matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g)) {
          const target = path.relative(root, path.resolve(dir, name));
          if (!target.startsWith(`src${path.sep}`) && /\.\w+$/.test(target)) found.add(target);
        }
    }
  };
  read(path.join(root, "src"));
  return [...found];
}

test("every host receives the files the app is built from", () => {
  const needed = importedFromOutside();
  assert.ok(needed.some((f) => f.startsWith("scripts/workbook/")), "the workbook reader is found");
  // On 31 December 2026 the Vercel builds failed for an hour: scripts was left out of the upload.
  for (const list of [".vercelignore", ".liaraignore"]) {
    const left = execFileSync("git", ["ls-files", "--cached", "--ignored", `--exclude-from=${list}`], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 }).split("\n");
    const missing = [...needed, ...["package.json", "next.config.ts", "tsconfig.json"]].filter((f) => left.includes(f));
    assert.deepEqual(missing, [], list);
  }
});
