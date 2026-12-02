import test from "node:test";
import assert from "node:assert/strict";
import {
  createState,
  step,
  observe,
  generateFloor,
  legalActions,
  stable,
  stream,
} from "../src/engine.ts";
import {
  runTrial,
  verifyReplay,
  heuristicAdapter,
  scriptedAdapter,
  randomAdapter,
  structuredAdapter,
  publicReplay,
} from "../src/runner.ts";
const act = (
  s: ReturnType<typeof createState>,
  type: string,
  p: (a: any) => boolean = () => true,
) => step(s, legalActions(s).find((a) => a.type === type && p(a))!);
const dungeon = () => {
  let s = createState("lantern-01");
  s = act(s, "recruit");
  return act(s, "enter");
};
test("six recruits, at most four active, fees, finite stock, equipment and paid rest", () => {
  let s = createState("economics");
  assert.equal(observe(s).recruits.length, 6);
  const start = s.gold;
  for (let i = 0; i < 4; i++) s = act(s, "recruit");
  assert.equal(s.gold, start - 60);
  assert.equal(
    legalActions(s).some((a) => a.type === "recruit"),
    false,
  );
  s = act(s, "buy", (a) => a.item === "blade");
  assert.equal(s.gold, 32);
  s = act(s, "equip");
  assert.equal(s.roster[0].attack, 14);
  assert.equal(s.inventory.blade, 0);
  s = act(s, "buy", (a) => a.item === "blade");
  s = act(s, "equip", (a) => a.actor === "vale");
  assert.equal(s.stock.blade, 0);
  assert.throws(() => step(s, { type: "buy", item: "blade" }));
  const hp = s.roster[0].hp;
  s.roster[0].hp -= 5;
  const gold = s.gold;
  s = act(s, "rest");
  assert.equal(s.gold, gold - 12);
  assert.equal(s.roster[0].hp, hp);
  assert.throws(() => step(s, { type: "buy", item: "mail" }));
});
test("observations omit seed, hidden rooms, loot and state aliases", () => {
  const s = dungeon(),
    o = observe(s),
    json = JSON.stringify(o);
  assert.equal(o.knownRooms.length, 1);
  assert.equal(json.includes("lantern-01"), false);
  assert.equal(json.includes("Needle passage"), false);
  assert.equal(json.includes("loot"), false);
  o.party[0].hp = 999;
  assert.notEqual(s.roster[0].hp, 999);
  assert.equal("seed" in o, false);
});
test("stable floor and loot streams remain separated; floors are distinct", () => {
  assert.deepEqual(generateFloor("a", 3), generateFloor("a", 3));
  assert.notDeepEqual(generateFloor("a", 3), generateFloor("b", 3));
  const f = stream("a", "floor", 1),
    v = f();
  for (let i = 0; i < 20; i++) stream("a", "loot", 1)();
  assert.equal(stream("a", "floor", 1)(), v);
  assert.equal(
    new Set(
      Array.from(
        { length: 5 },
        (_, i) => generateFloor("a", i + 1)[1].enemies[0].name,
      ),
    ).size,
    5,
  );
});
test("one action per turn; invalid, batch and repeated actor leave state intact", () => {
  let s = dungeon();
  s = step(s, { type: "move", room: "r1" });
  const before = stable(s);
  assert.throws(() => step(s, [{ type: "guard", actor: "juno" }]));
  assert.equal(stable(s), before);
  // With four members an actor cannot act twice before the remaining members act.
  s = createState("round");
  for (let i = 0; i < 4; i++) s = act(s, "recruit");
  s = act(s, "enter");
  s = step(s, { type: "move", room: "r1" });
  const turn = s.turn;
  s = step(s, { type: "guard", actor: "juno" });
  assert.equal(s.turn, turn + 1);
  assert.throws(() => step(s, { type: "guard", actor: "juno" }));
});
test("traps, formation, shrine and loot are real one-time effects", () => {
  let s = dungeon();
  const hp = s.roster[0].hp;
  s = step(s, { type: "move", room: "r2" });
  assert.ok(s.roster[0].hp < hp);
  s = step(s, { type: "move", room: "r6" });
  const once = s.roster[0].hp;
  s = step(s, { type: "move", room: "r4" });
  const gold = s.gold;
  s = step(s, { type: "move", room: "r6" });
  s = step(s, { type: "move", room: "r4" });
  assert.equal(s.gold, gold);
  assert.equal(s.inventory.potion, 1);
  assert.ok(s.roster[0].hp >= once);
});
test("full wipe is permanent and no town recruitment revives a dead run", () => {
  let s = dungeon();
  s.roster[0].hp = 1;
  s = step(s, { type: "move", room: "r2" });
  assert.equal(s.status, "dead");
  assert.equal(s.dead[0], "juno");
  assert.deepEqual(legalActions(s), []);
  assert.throws(() => step(s, { type: "recruit", actor: "vale" }));
});
test("hero death persists while surviving party can recruit a replacement in return town", () => {
  let s = createState("replace");
  for (let i = 0; i < 4; i++) s = act(s, "recruit");
  s.status = "returned";
  s.roster[0].hp = 0;
  s.dead = ["juno"];
  s.gold = 100;
  s = act(s, "recruit");
  assert.equal(s.active.length, 4);
  assert.ok(s.active.includes("kest"));
  s = act(s, "rest");
  assert.equal(s.roster[0].hp, 0);
  assert.equal(
    legalActions(s).some((a) => a.type === "recruit" && a.actor === "juno"),
    false,
  );
});
test("known-good region trial beats telegraphed boss, gains XP, returns, rests and crafts", async () => {
  const r = await runTrial("lantern-01");
  const v = verifyReplay(r, "lantern-01");
  assert.equal(v.summary.conquest, true);
  assert.equal(v.state.floor, 5);
  assert.equal(v.state.materialChoice, "crafted");
  assert.ok(v.summary.level > 1);
  for (const type of ["rest", "return", "material", "finish"])
    assert.ok(r.events.some((e) => e.action.type === type));
  assert.ok(
    r.events.some(
      (e) =>
        e.action.type === "guard" &&
        e.pre.rooms.some((room) => room.enemies.some((enemy) => enemy.boss)),
    ),
  );
  const replayed = await runTrial(
    "lantern-01",
    scriptedAdapter(r.events.map((e) => e.action)),
  );
  assert.deepEqual(replayed.events, r.events);
  const p = JSON.stringify(publicReplay(r));
  assert.equal(p.includes("lantern-01"), false);
  assert.equal(p.includes('"pre"'), false);
});
test("sell and craft require the actual boss material and deduct real costs", () => {
  let s = createState("material");
  s = act(s, "recruit");
  s.status = "returned";
  s.gold = 20;
  s.bone = 1;
  const sold = step(s, { type: "material", choice: "sell" });
  assert.equal(sold.gold, 70);
  assert.equal(sold.bone, 0);
  assert.throws(() => step(sold, { type: "material", choice: "sell" }));
  const crafted = step(s, { type: "material", choice: "craft", actor: "juno" });
  assert.equal(crafted.gold, 10);
  assert.equal(crafted.roster[0].armor, 7);
});
test("loss, malformed/invalid, budget and provider outage remain different outcomes", async () => {
  const invalid = await runTrial("a", {
    id: "bad",
    decide: () => ({ action: { type: "win" } }),
  });
  assert.equal(invalid.outcome, "invalid_action");
  assert.equal(invalid.events.length, 0);
  assert.equal(verifyReplay(invalid, "a").state.status, "town");
  const malformed = await runTrial(
    "a",
    structuredAdapter("bad-json", async () => "{"),
  );
  assert.equal(malformed.outcome, "invalid_action");
  const outage = await runTrial("a", {
    id: "offline",
    decide() {
      throw new Error("unavailable");
    },
  });
  assert.equal(outage.outcome, "provider_outage");
  assert.equal(verifyReplay(outage, "a").summary.reward, 0);
  const timeout = await runTrial(
    "a",
    { id: "timeout", decide: () => new Promise(() => {}) },
    { timeoutMs: 5 },
  );
  assert.equal(timeout.outcome, "provider_timeout");
  const budget = await runTrial("a", heuristicAdapter, { maxActions: 1 });
  assert.equal(budget.outcome, "budget_exhausted");
  assert.equal(verifyReplay(budget, "a", budget.config).state.status, "town");
});
test("trusted verifier rejects forged score/state, seed, config, duplicate and post-terminal actions", async () => {
  const good = await runTrial("lantern-01");
  for (const change of [
    (r: any) => (r.score = 999),
    (r: any) => (r.events[2].post.gold = 999),
    (r: any) => (r.seed = "forged"),
    (r: any) => (r.config.maxActions = 999),
    (r: any) => r.events.splice(2, 0, r.events[1]),
    (r: any) => r.events.push(r.events.at(-1)),
    (r: any) => (r.outcome = "party_wipe"),
  ]) {
    const r = structuredClone(good);
    change(r);
    assert.throws(() => verifyReplay(r, "lantern-01"));
  }
  const empty = structuredClone(good);
  empty.events = [];
  assert.throws(() => verifyReplay(empty, "lantern-01"));
});
test("random legal calibration stays within engine rules and cannot claim fabricated conquest", async () => {
  const r = await runTrial("lantern-02", randomAdapter(42));
  const result = verifyReplay(r, "lantern-02");
  assert.ok(
    ["party_wipe", "budget_exhausted", "success"].includes(
      result.summary.outcome,
    ),
  );
});
test("a full observation-only defeat trial terminates as irreversible party wipe", async () => {
  const r = await runTrial("lantern-01", {
    id: "guard-only-defeat/1-unranked",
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
  assert.equal(r.outcome, "party_wipe");
  const v = verifyReplay(r, "lantern-01");
  assert.equal(v.state.status, "dead");
  assert.equal(v.summary.survivors, 0);
  assert.throws(() => step(v.state, { type: "recruit", actor: "vale" }));
});
test("malformed adapter values and token exhaustion never become party death", async () => {
  const bad = await runTrial("a", {
    id: "malformed",
    decide: () => null as any,
  });
  assert.equal(bad.outcome, "invalid_action");
  assert.equal(verifyReplay(bad, "a").state.status, "town");
  const token = await runTrial(
    "a",
    {
      id: "usage",
      decide: () => ({
        action: { type: "recruit", actor: "juno" },
        usage: { input: 2, output: 0 },
      }),
    },
    { maxTokens: 1 },
  );
  assert.equal(token.outcome, "budget_exhausted");
  assert.equal(token.events.length, 0);
  assert.equal(verifyReplay(token, "a", token.config).summary.reward, 0);
});
