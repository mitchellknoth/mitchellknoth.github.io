import { createHash } from "node:crypto";
import { createState, observe, stable } from "../src/engine.ts";
import { verifyReplay, type Replay } from "../src/runner.ts";
const digest = (value: unknown) =>
  createHash("sha256").update(stable(value)).digest("hex");
/** Protected host-engine receipt in; trusted re-execution and normalized fingerprints out. */
export function gradeCanonicalReplay(
  replay: Replay,
  expectedSeed: string,
  config: Replay["config"],
) {
  const verified = verifyReplay(replay, expectedSeed, config);
  const observations = [
    observe(createState(expectedSeed, config)),
    ...replay.events.map((e) => observe(e.post)),
  ];
  return {
    engine: replay.engine,
    content: replay.content,
    ...verified.summary,
    terminalReason: replay.outcome,
    acceptedActions: replay.events.map((e) => e.action),
    actionsSha256: digest(replay.events.map((e) => e.action)),
    observationHashes: observations.map(digest),
    observationsSha256: digest(observations),
    finalStateSha256: digest(verified.state),
  };
}
