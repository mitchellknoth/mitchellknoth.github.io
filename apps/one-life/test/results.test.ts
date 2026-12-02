import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { stable, observe } from "../src/engine.ts";
import { ingest, type ReviewedManifest } from "../results/ingest.ts";
import {
  aggregate,
  median,
  sortGroups,
  validateResults,
} from "../results/data.ts";
const root = new URL("../results/", import.meta.url),
  manifest: ReviewedManifest = JSON.parse(
    readFileSync(new URL("reviewed-manifest.json", root), "utf8"),
  );
const sha = (b: Uint8Array | string) =>
    createHash("sha256").update(b).digest("hex"),
  read = (p: string) => readFileSync(new URL(p, root));
const hashes = {
  engine: sha(readFileSync(new URL("../src/engine.ts", import.meta.url))),
  runner: sha(readFileSync(new URL("../src/runner.ts", import.meta.url))),
};
const good = () => ingest(structuredClone(manifest), read, hashes);
test("actual baseline receipts re-execute actions and use host monotonic first-decision-to-terminal duration", () => {
  const { results, replays } = good();
  assert.equal(results.rankingEnabled, false);
  assert.deepEqual(results.ranked, []);
  assert.equal(results.runs.length, manifest.entries.length);
  for (const r of results.runs) {
    const entry = manifest.entries.find((e) => e.id === r.id)!,
      clock = JSON.parse(read(entry.clock).toString());
    assert.equal(r.wallMs, clock.elapsedMs);
    assert.equal(r.wallMs, clock.monotonicEndMs - clock.monotonicStartMs);
    assert.equal(r.kind, entry.kind);
    assert.equal(r.controller.modelId, entry.controller.modelId);
    assert.ok(r.highestAdventurerLevel >= (r.kind === "baseline" ? 1 : 0));
  }
  assert.equal(
    aggregate(results.runs.filter((r) => r.kind === "baseline")).length,
    3,
  );
  assert.equal(JSON.stringify(replays).includes('"pre"'), false);
  assert.equal(JSON.stringify(replays).includes('"seed"'), false);
});
test("ingestion rejects forged trace/score, source/hash/config/seed mismatch, synthetic or incomplete/duplicate panels", () => {
  const changes = [
    (m: any) => (m.rankingEnabled = true),
    (m: any) => (m.entries[0].definition.generation = { nested: {} }),
    (m: any) => (m.entries[0].synthetic = true),
    (m: any) => (m.entries[0].kind = "ranked"),
    (m: any) => (m.entries[0].kind = "pilot"),
    (m: any) => (m.entries[0].seed = "secret-holdout"),
    (m: any) => (m.entries[0].definition.config.maxActions = 901),
    (m: any) => (m.entries[0].definition.observation = "forged"),
    (m: any) => (m.entries[0].canonicalSha256 = "0".repeat(64)),
    (m: any) => m.entries.push(m.entries[0]),
    (m: any) => m.entries.shift(),
  ];
  for (const change of changes) {
    const m = structuredClone(manifest);
    change(m);
    assert.throws(() => ingest(m, read, hashes));
  }
  const m = structuredClone(manifest),
    path = m.entries[0].canonical,
    r = JSON.parse(gunzipSync(read(path)).toString());
  r.events[0].post.gold = 999;
  const forged = gzipSync(JSON.stringify(r));
  m.entries[0].canonicalSha256 = sha(forged);
  assert.throws(() =>
    ingest(m, (p) => (p === path ? forged : read(p)), hashes),
  );
  assert.throws(() => ingest(manifest, read, { ...hashes, engine: "wrong" }));
  const c = structuredClone(manifest),
    clockPath = c.entries[0].clock,
    clock = JSON.parse(read(clockPath).toString());
  clock.elapsedMs += 1000;
  const bad = Buffer.from(JSON.stringify(clock));
  c.entries[0].clockSha256 = sha(bad);
  assert.throws(() =>
    ingest(c, (p) => (p === clockPath ? bad : read(p)), hashes),
  );
});
test("public schema fails closed and highest adventurer level includes the engine's fallen recruits", () => {
  const d = good().results;
  for (const change of [
    (v: any) => v.ranked.push({ model: "fake" }),
    (v: any) => (v.runs[0].wallMs = -1),
    (v: any) => (v.runs[0].score = 999),
    (v: any) => (v.runs[0].deepestFloorCleared = 99),
    (v: any) => (v.runs[0].controller.modelId = "Pretend GPT"),
    (v: any) => (v.runs[0].definition.config.maxActions = 10),
  ]) {
    const v = structuredClone(d);
    change(v);
    assert.throws(() => validateResults(v));
  }
  const entry = manifest.entries[0],
    r = JSON.parse(gunzipSync(read(entry.canonical)).toString()),
    final = r.events.at(-1).post;
  assert.equal(
    d.runs[0].highestAdventurerLevel,
    Math.max(
      ...final.roster
        .filter((h: any) => final.recruited.includes(h.id))
        .map((h: any) => h.level),
    ),
  );
});
test("aggregate medians keep controller/config groups separate, sort accessibly and exclude provider faults", () => {
  const d = good().results,
    g = aggregate(d.runs.filter((r) => r.kind === "baseline"));
  assert.equal(g.length, 3);
  assert.equal(median([100, 300, 200, 400]), 250);
  assert.equal(median([]), null);
  assert.equal(sortGroups(g, "name")[0].controller.name, "Heuristic policy");
  const first = d.runs[0],
    fault = structuredClone(first);
  fault.id = "fault";
  fault.outcome = "provider_timeout";
  fault.conquest = false;
  fault.wallMs = 1000;
  const a = aggregate([first, fault])[0];
  assert.equal(a.faults, 1);
  assert.equal(a.completed, 1);
  assert.equal(a.medianMs, first.wallMs);
  const other = structuredClone(first);
  other.id = "other";
  other.definition.config.maxActions = 12;
  assert.equal(aggregate([first, other]).length, 2);
});

test("actual local pilot receipts bind measured usage and observation hashes to accepted model actions", () => {
  const pilots = manifest.entries.filter((e) => e.kind === "pilot"),
    graded = good().results;
  assert.ok(pilots.length >= 2);
  for (const entry of pilots) {
    const r = JSON.parse(gunzipSync(read(entry.canonical)).toString());
    const clock = JSON.parse(read(entry.clock).toString());
    assert.equal(entry.definition.config.maxActions, 12);
    assert.ok(entry.controller.modelId?.startsWith("Qwen/"));
    assert.match(entry.controller.revision!, /^[a-f0-9]{40}$/);
    if (entry.controller.name.includes("1.5B"))
      assert.equal(
        graded.runs.find((x) => x.id === entry.id)!.highestAdventurerLevel,
        0,
      );
    assert.equal(clock.calls.length, r.events.length);
    assert.equal(
      clock.calls.reduce(
        (n: number, c: any) => n + c.inputTokens + c.outputTokens,
        0,
      ),
      r.tokens,
    );
    assert.ok(clock.providerWaitMs <= clock.elapsedMs);
    for (const [i, call] of clock.calls.entries()) {
      assert.equal(
        call.observationSha256,
        sha(stable(observe(r.events[i].pre))),
      );
      assert.equal(call.inputTokens, call.preflightTokens);
      assert.ok(call.inputTokens + 128 <= 8192);
      assert.ok(call.outputTokens <= 128);
      assert.equal(call.stopType, "eos");
    }
  }
});
