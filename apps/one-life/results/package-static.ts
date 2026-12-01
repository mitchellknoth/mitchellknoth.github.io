import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { validateResults } from "./data.ts";
const app = resolve(import.meta.dirname, ".."),
  dir = resolve(app, "static");
const results = validateResults(
  JSON.parse(readFileSync(resolve(app, "dist/results.json"), "utf8")),
);
copyFileSync(resolve(dir, "index.html"), resolve(dir, "leaderboard.html"));
copyFileSync(resolve(app, "dist/results.json"), resolve(dir, "results.json"));
const files = ["index.html", "leaderboard.html", "results.json"].map((name) => {
  const b = readFileSync(resolve(dir, name));
  return {
    path: `apps/one-life/static/${name}`,
    bytes: b.length,
    sha256: createHash("sha256").update(b).digest("hex"),
  };
});
for (const f of files)
  if (f.bytes > 25 * 1024 * 1024)
    throw new Error("Static asset exceeds 25 MiB");
writeFileSync(
  resolve(app, "generated/static-manifest.json"),
  JSON.stringify(
    {
      schema: "one-life-static-release/1",
      ranked: false,
      runs: results.runs.length,
      files,
    },
    null,
    2,
  ) + "\n",
);
console.log(JSON.stringify(files));
