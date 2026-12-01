import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  mkdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { runTrial } from "../src/runner.ts";
test("the actual framework verifier grades conquest/defeat and rejects malformed, forged, duplicate and post-terminal submissions", async () => {
  const dir = mkdtempSync(join(tmpdir(), "one-life-grader-"));
  try {
    const good = await runTrial("lantern-01"),
      actions = good.events.map((e) => e.action),
      scenario = join(dir, "scenario.json");
    writeFileSync(scenario, JSON.stringify({ seed: "lantern-01" }));
    const grade = (data: unknown, raw = false) => {
      const input = join(dir, "actions.json"),
        out = join(dir, "out");
      mkdirSync(out, { recursive: true });
      writeFileSync(input, raw ? String(data) : JSON.stringify(data));
      execFileSync(process.execPath, [
        "--experimental-strip-types",
        resolve("apps/one-life/eval/cli.ts"),
        "grade-actions",
        input,
        scenario,
        out,
      ]);
      return JSON.parse(readFileSync(join(out, "result.json"), "utf8"));
    };
    assert.equal(grade({ actions }).reward, 1);
    const defeat = await runTrial("lantern-01", {
      id: "guard-only",
      decide: (o) => ({
        action:
          o.status === "town"
            ? o.party.length
              ? { type: "enter" }
              : { type: "recruit", actor: "juno" }
            : o.room?.id === "r0"
              ? { type: "move", room: "r1" }
              : { type: "guard", actor: "juno" },
      }),
    });
    assert.equal(
      grade({ actions: defeat.events.map((e) => e.action) }).outcome,
      "party_wipe",
    );
    for (const data of [
      { actions, score: 999 },
      { actions, seed: "forged" },
      { actions: [actions[0], ...actions] },
      { actions: [...actions, { type: "finish" }] },
    ]) {
      const r = grade(data);
      assert.equal(r.reward, 0);
      assert.equal(r.outcome, "invalid_action");
    }
    assert.equal(grade("{", true).outcome, "invalid_action");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("canonical verifier hashes normalized observations, actions and final state; rejects model edits", async () => {
  const { gradeCanonicalReplay } = await import("../eval/trace-grade.ts");
  const r = await runTrial("lantern-01");
  const a = gradeCanonicalReplay(r, "lantern-01", r.config),
    b = gradeCanonicalReplay(structuredClone(r), "lantern-01", r.config);
  assert.deepEqual(a, b);
  assert.equal(a.observationHashes.length, r.events.length + 1);
  assert.equal(a.acceptedActions.length, 124);
  assert.match(a.finalStateSha256, /^[a-f0-9]{64}$/);
  const forged = structuredClone(r);
  forged.events[0].post.gold = 999;
  assert.throws(() => gradeCanonicalReplay(forged, "lantern-01", r.config));
});
