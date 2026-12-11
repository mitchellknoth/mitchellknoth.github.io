import test from "node:test";
import assert from "node:assert/strict";
const base = process.env.DUNGEON_API_URL;
const headers = {
  authorization: "Bearer local-only-one-life-test-token-0001",
  "content-type": "application/json",
};
test(
  "dedicated Worker requires authenticated start, persists audit, exposes safe replay and denies tactical controls",
  { skip: !base },
  async () => {
    const unauthorized = await fetch(base + "/api/runs", {
      method: "POST",
      body: "{}",
    });
    assert.equal(unauthorized.status, 401);
    const ranked = await fetch(base + "/api/runs", {
      method: "POST",
      headers,
      body: JSON.stringify({ scenario: "lantern-01", ranked: true }),
    });
    assert.equal(ranked.status, 400);
    const start = await fetch(base + "/api/runs", {
      method: "POST",
      headers,
      body: JSON.stringify({ scenario: "lantern-01" }),
    });
    assert.equal(start.status, 201, await start.clone().text());
    const { id } = await start.json();
    const read = await fetch(base + "/api/runs/" + id);
    assert.equal(read.status, 200);
    const text = await read.text();
    assert.equal(text.includes("lantern-01"), false);
    assert.equal(text.includes('"pre"'), false);
    const replay = JSON.parse(text);
    assert.equal(replay.summary.conquest, true);
    assert.equal(replay.engine, "one-life/0.2.0");
    assert.equal(replay.summary.depth, 20);
    assert.equal(replay.summary.floorsCleared, 20);
    assert.equal(replay.events.length, 441);
    const denied = await fetch(base + "/api/runs/" + id + "/audit");
    assert.equal(denied.status, 401);
    const audit = await fetch(base + "/api/runs/" + id + "/audit", { headers });
    assert.equal(audit.status, 200);
    const canonical = await audit.json();
    assert.equal(canonical.seed, "lantern-01");
    assert.equal(canonical.config.totalFloors, 20);
    assert.equal(canonical.config.difficulty, "story");
    assert.equal(canonical.events.length, replay.events.length);
    const edit = await fetch(base + "/api/runs/" + id, {
      method: "POST",
      headers,
      body: JSON.stringify({ type: "attack" }),
    });
    assert.equal(edit.status, 404);
  },
);
