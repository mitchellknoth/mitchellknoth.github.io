import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { pairedComparison } from "../eval/compare.ts";
const manifest = JSON.parse(
  readFileSync(new URL("../eval/manifest.json", import.meta.url), "utf8"),
);
test("frozen engine/content source and portfolio boundaries match manifest", () => {
  for (const [file, expected] of Object.entries({
    ...manifest.sourceHashes,
    ...manifest.portfolioBoundaryHashes,
  })) {
    assert.equal(
      createHash("sha256").update(readFileSync(file)).digest("hex"),
      expected,
      file,
    );
  }
});
test("ranked starts stay disabled; public fixtures do not claim a real model or hold-out seed", () => {
  assert.equal(manifest.rankedEnabled, false);
  assert.equal(manifest.division, "unranked");
  assert.equal(manifest.model.provider, "none");
  assert.equal(manifest.seedSetId, "public-dev-v1");
  assert.equal(manifest.publicSeeds.length, 6);
  assert.equal(manifest.budgets.totalFloors, 20);
  assert.equal(manifest.smoke.adapter, "scripted/2-unranked");
  assert.equal(manifest.verifier.environmentMode, "separate");
  assert.equal("heldOutSeeds" in manifest, false);
});
test("paired comparison uses matched seed clusters and agrees for equal outcomes", () => {
  const rows = ["a", "b", "c"].flatMap((seed) =>
    ["left", "right"].map((baseline) => ({
      seed,
      baseline,
      conquest: true,
      floorsCleared: 5,
      level: 5,
    })),
  );
  const r = pairedComparison(rows, "left", "right");
  assert.equal(r.pairedSeedCount, 3);
  assert.deepEqual(r.metrics.conquest, {
    meanDifference: 0,
    interval95: [0, 0],
  });
  assert.throws(() => pairedComparison(rows.slice(0, 2), "left", "right"));
});
