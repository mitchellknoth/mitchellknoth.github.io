import { heuristic, structuredAdapter, type Adapter } from "./runner.ts";
/** Offline contract exercise only. Never imports a provider SDK or performs I/O. */
export function fakeProvider(
  mode: "legal" | "malformed" | "batch" | "outage" | "timeout" = "legal",
) {
  const requests: {
    keys: string[];
    observationKeys: string[];
    prompt: string;
  }[] = [];
  const adapter: Adapter = structuredAdapter(
    `fake-provider/${mode}/2-unranked`,
    async (request) => {
      requests.push({
        keys: Object.keys(request).sort(),
        observationKeys: Object.keys(request.observation).sort(),
        prompt: request.prompt,
      });
      if (mode === "timeout") return new Promise<never>(() => {});
      if (mode === "outage")
        throw new Error("Offline fixture: simulated provider unavailable");
      if (mode === "malformed") return "{";
      const action = heuristic(request.observation);
      if (mode === "batch") return JSON.stringify({ action: [action, action] });
      return JSON.stringify({ action });
    },
  );
  return { adapter, requests };
}
