import { publicReplay as publicReplayV1 } from "../src/legacy/runner";
import { DurableObject } from "cloudflare:workers";
import { runTrial, publicReplay, type Replay, type Event } from "../src/runner";
export interface DungeonEnv {
  ASSETS: Fetcher;
  RUNS: DurableObjectNamespace<RunStore>;
  BUDGET: DurableObjectNamespace<RunBudget>;
  RUN_START_TOKEN?: string;
  RANKED_ENABLED: string;
  DAILY_RUN_LIMIT: string;
}
const seeds = [
  "lantern-01",
  "lantern-02",
  "lantern-03",
  "lantern-04",
  "lantern-05",
  "lantern-06",
];
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
export function authorized(header: string | null, token: string | undefined) {
  if (!token || token.length < 24) return false;
  const actual = header ?? "",
    expected = `Bearer ${token}`;
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++)
    diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
export class RunBudget extends DurableObject<DungeonEnv> {
  async reserve() {
    const day = new Date().toISOString().slice(0, 10),
      limit = Number(this.env.DAILY_RUN_LIMIT);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return false;
    return this.ctx.storage.transaction(async (tx) => {
      const old = await tx.get<{ day: string; count: number }>("budget"),
        count = old?.day === day ? old.count : 0;
      if (count >= limit) return false;
      await tx.put("budget", { day, count: count + 1 });
      return true;
    });
  }
}
export class RunStore extends DurableObject<DungeonEnv> {
  async initialize(seed: string) {
    if (!seeds.includes(seed)) throw new Error("Unknown public scenario");
    if (await this.ctx.storage.get("header"))
      throw new Error("Run already initialized");
    const r = await runTrial(seed, undefined, {
      totalFloors: 20,
      difficulty: "story",
      maxActions: 900,
    });
    const { events, ...header } = r;
    await this.ctx.storage.transaction(async (tx) => {
      await tx.put("header", header);
      for (const e of events)
        await tx.put(`event:${String(e.turn).padStart(6, "0")}`, e);
    });
    return publicReplay(r);
  }
  async read(audit: boolean) {
    const header = await this.ctx.storage.get<Omit<Replay, "events">>("header");
    if (!header) return null;
    const events = [
      ...(await this.ctx.storage.list<Event>({ prefix: "event:" })).values(),
    ];
    const r = { ...header, events };
    return audit
      ? r
      : r.engine === "one-life/0.1.0"
        ? publicReplayV1(r as never)
        : publicReplay(r);
  }
}
export default {
  async fetch(request: Request, env: DungeonEnv) {
    const url = new URL(request.url),
      path = url.pathname;
    if (!path.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (path === "/api/runs") {
      if (request.method !== "POST")
        return json({ error: "method_not_allowed" }, 405);
      if (!env.RUN_START_TOKEN)
        return json({ error: "run_start_not_configured" }, 503);
      if (
        !authorized(request.headers.get("authorization"), env.RUN_START_TOKEN)
      )
        return json({ error: "unauthorized" }, 401);
      const text = await request.text();
      if (text.length > 512) return json({ error: "request_too_large" }, 413);
      let body: unknown;
      try {
        body = JSON.parse(text);
      } catch {
        return json({ error: "invalid_json" }, 400);
      }
      if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body) ||
        Object.keys(body).join(",") !== "scenario" ||
        !seeds.includes((body as { scenario: string }).scenario)
      )
        return json({ error: "public_scenario_required_ranked_disabled" }, 400);
      if (!(await env.BUDGET.getByName("daily").reserve()))
        return json({ error: "daily_run_budget_exhausted" }, 429);
      const id = crypto.randomUUID();
      await env.RUNS.getByName(id).initialize(
        (body as { scenario: string }).scenario,
      );
      return json({ id, division: "unranked", replay: `/api/runs/${id}` }, 201);
    }
    const match = path.match(
      /^\/api\/runs\/([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})(\/audit)?$/,
    );
    if (match && request.method === "GET") {
      const audit = Boolean(match[2]);
      if (
        audit &&
        !authorized(request.headers.get("authorization"), env.RUN_START_TOKEN)
      )
        return json({ error: "unauthorized" }, 401);
      const replay = await env.RUNS.getByName(match[1]).read(audit);
      return replay ? json(replay) : json({ error: "not_found" }, 404);
    }
    return json({ error: "not_found" }, 404);
  },
} satisfies ExportedHandler<DungeonEnv>;
