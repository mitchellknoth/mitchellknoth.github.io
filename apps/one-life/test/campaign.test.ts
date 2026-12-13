import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  createState,
  step,
  generateFloor,
  observe,
  stable,
  BOSSES,
  ITEMS,
} from "../src/engine.ts";
import {
  runTrial,
  verifyReplay,
  scriptedAdapter,
  publicReplay,
} from "../src/runner.ts";
import { fakeProvider } from "../src/fake-provider.ts";
const config = {
  totalFloors: 20 as const,
  difficulty: "story" as const,
  maxActions: 900,
};
for (const totalFloors of [5, 10, 15, 20] as const)
  test(`region release gate: ${totalFloors} floors complete in one deterministic life`, async () => {
    const r = await runTrial("lantern-01", undefined, {
      ...config,
      totalFloors,
    });
    const v = verifyReplay(r, r.seed, r.config);
    assert.equal(r.outcome, "success");
    assert.equal(v.summary.reward, 1);
    assert.deepEqual(
      v.state.clearedBosses,
      Array.from({ length: totalFloors / 5 }, (_, i) => (i + 1) * 5),
    );
    assert.equal(v.state.floorsCleared, totalFloors);
    assert.deepEqual(
      v.state.townVisits,
      totalFloors === 20
        ? [5, 10, 15]
        : Array.from({ length: totalFloors / 5 }, (_, i) => (i + 1) * 5),
    );
    assert.equal(
      r.events.filter((e) => e.action.type === "continue").length,
      totalFloors / 5 - 1,
    );
    assert.equal(
      r.events.filter((e) => e.action.type === "return").length,
      totalFloors === 20 ? 3 : totalFloors / 5,
    );
    const clone = await runTrial(
      r.seed,
      scriptedAdapter(r.events.map((e) => e.action)),
      r.config,
    );
    assert.deepEqual(clone.events, r.events);
    for (const event of r.events.filter((e) => e.action.type === "continue")) {
      assert.equal(event.post.floor, event.pre.floor + 1);
      assert.equal(event.post.bossDefeated, false);
      assert.equal(observe(event.post).knownRooms.length, 1);
      assert.throws(() => step(event.post, { type: "return" }));
    }
  });
test("all four bosses have distinct visible target telegraphs; difficulty changes more than health", () => {
  for (const floor of [5, 10, 15, 20]) {
    const room = generateFloor("public", floor).find((r) => r.kind === "boss")!;
    assert.equal(room.enemies[0].name, BOSSES[floor / 5 - 1]);
    assert.match(room.enemies[0].intent, /Guard/);
  }
  const a = generateFloor("public", 10, "story"),
    b = generateFloor("public", 10, "veteran");
  assert.ok(b[1].enemies[0].attack > a[1].enemies[0].attack);
  assert.ok(b[1].enemies[0].hp > a[1].enemies[0].hp);
  assert.match(generateFloor("public", 9)[1].enemies[0].intent, /mana/);
  assert.throws(() => createState("a", { totalFloors: 21 as never }));
});
test("post-boss supplies and material cannot be farmed; upgrades replace gear without stacking", async () => {
  const r = await runTrial("lantern-01", undefined, config);
  const first = r.events.find((e) => e.action.type === "return")!;
  const town = first.post;
  assert.equal(town.stock.steelblade, 2);
  assert.ok(town.townVisits.includes(5));
  assert.throws(() => step(town, { type: "return" }));
  assert.throws(() => step(town, { type: "enter" }));
  const spent = r.events.find((e) => e.action.type === "material")!;
  assert.equal(spent.post.bone, 0);
  assert.throws(() => step(spent.post, spent.action));
  const equip = r.events.find(
    (e) => e.action.type === "equip" && e.action.item === "steelblade",
  )!;
  const before = equip.pre.roster.find((h) => h.id === equip.action.actor)!,
    after = equip.post.roster.find((h) => h.id === equip.action.actor)!;
  assert.equal(after.gear.filter((g) => ITEMS[g]?.slot === "weapon").length, 1);
  assert.equal(
    after.attack - before.attack,
    before.gear.includes("blade") ? 4 : 8,
  );
  // Every killing blow awards once: cleared battle revisits do not regenerate enemies or loot.
  const revisits = r.events.filter(
    (e) =>
      e.action.type === "move" &&
      e.pre.rooms.find((room) => room.id === e.action.room)?.resolved,
  );
  assert.ok(revisits.length > 0);
  for (const e of revisits) {
    assert.equal(e.post.gold, e.pre.gold);
    assert.deepEqual(
      e.post.roster.map((h) => h.xp),
      e.pre.roster.map((h) => h.xp),
    );
  }
});
test("restricted structured adapter completes the campaign through an offline fake provider only", async () => {
  const fake = fakeProvider();
  const r = await runTrial("lantern-01", fake.adapter, config);
  assert.equal(r.outcome, "success");
  assert.equal(r.tokens, 0);
  assert.equal(fake.requests.length, r.events.length);
  for (const req of fake.requests) {
    assert.deepEqual(req.keys, ["observation", "prompt", "schema"]);
    for (const forbidden of [
      "seed",
      "rooms",
      "grader",
      "tools",
      "network",
      "shell",
    ])
      assert.equal(req.observationKeys.includes(forbidden), false);
  }
  for (const mode of ["malformed", "batch", "outage"] as const) {
    const bad = await runTrial(
      "lantern-01",
      fakeProvider(mode).adapter,
      config,
    );
    assert.equal(
      bad.outcome,
      mode === "outage" ? "provider_outage" : "invalid_action",
    );
    assert.equal(bad.events.length, 0);
    assert.equal(verifyReplay(bad, bad.seed, bad.config).state.status, "town");
  }
  assert.equal(JSON.stringify(publicReplay(r)).includes('"seed"'), false);
});
test("archived v1 engine reproduces the original first-region audit; v2 rejects mixed protocols", async () => {
  const old = await import("../src/legacy/runner.ts");
  const r = await old.runTrial("lantern-01");
  const v = old.verifyReplay(r, r.seed);
  assert.equal(v.summary.turns, 124);
  assert.equal(
    createHash("sha256").update(stable(v.state)).digest("hex"),
    "301be45db617e526bec1046e4de2bfe6a84703d0d3a2003b1f247408421167d5",
  );
  assert.throws(() => verifyReplay(r as never, r.seed));
});
test("boss telegraphs resolve against the promised formation targets, with final-boss mana drain", () => {
  for (const floor of [5, 10, 15, 20]) {
    let s = createState("telegraph", { totalFloors: 20, difficulty: "story" });
    for (const actor of ["juno", "vale", "orin", "mira"])
      s = step(s, { type: "recruit", actor });
    s.status = "dungeon";
    s.floor = floor;
    s.rooms = generateFloor(s.seed, floor, s.difficulty);
    s.room = "r5";
    for (const h of s.roster) {
      h.hp = h.maxHp = 500;
      h.mana = h.maxMana = 100;
    }
    const original = structuredClone(s);
    for (const actor of s.active) s = step(s, { type: "guard", actor });
    const targets =
      floor === 10
        ? s.active.slice(-2)
        : floor === 15
          ? s.active
          : s.active.slice(0, 2);
    for (const id of s.active) {
      const before = original.roster.find((h) => h.id === id)!,
        after = s.roster.find((h) => h.id === id)!;
      assert.equal(after.hp < before.hp, targets.includes(id));
      assert.equal(
        before.mana - after.mana,
        floor === 20 && targets.includes(id) ? 2 : 0,
      );
    }
    assert.match(
      s.rooms.find((r) => r.id === "r5")!.enemies[0].intent,
      /Recovers/,
    );
  }
});
