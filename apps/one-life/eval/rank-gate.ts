import { readFileSync } from "node:fs";
const manifest = JSON.parse(
  readFileSync(new URL("./manifest.json", import.meta.url), "utf8"),
);
const calibration = JSON.parse(
  readFileSync(
    new URL("../generated/calibration.json", import.meta.url),
    "utf8",
  ),
);
const blockers = [];
if (calibration.heuristicSaturated)
  blockers.push("Heuristic saturates public development seeds");
if (!manifest.heldOutRegistryAttested)
  blockers.push("Held-out seed custody not attested");
if (manifest.model.provider === "none")
  blockers.push("No real restricted model driver has been validated");
if (!manifest.independentDifficultyReview)
  blockers.push("Independent difficulty/benchmark review pending");
if (blockers.length) {
  console.error(JSON.stringify({ rankable: false, blockers }, null, 2));
  process.exitCode = 1;
} else console.log("Ranking gates passed");
