/** Paired cluster bootstrap: sample seed IDs, not individual correlated actions/trials. */
export type Row = {
  seed: string;
  baseline: string;
  conquest: boolean;
  floorsCleared: number;
  level: number;
};
export function pairedComparison(rows: Row[], left: string, right: string) {
  const seeds = [...new Set(rows.map((r) => r.seed))].filter(
    (seed) =>
      rows.some((r) => r.seed === seed && r.baseline === left) &&
      rows.some((r) => r.seed === seed && r.baseline === right),
  );
  if (seeds.length < 2) throw new Error("At least two matched seeds required");
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  let n = 42;
  const random = () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
  return {
    left,
    right,
    pairedSeedCount: seeds.length,
    method:
      "95% percentile paired seed-cluster bootstrap; 5000 draws; deterministic resampling seed 42; descriptive public-fixture comparison only",
    metrics: Object.fromEntries(
      ["conquest", "floorsCleared", "level"].map((metric) => {
        const key = metric as "conquest" | "floorsCleared" | "level";
        const differences = seeds.map(
          (seed) =>
            mean(
              rows
                .filter((r) => r.seed === seed && r.baseline === left)
                .map((r) => Number(r[key])),
            ) -
            mean(
              rows
                .filter((r) => r.seed === seed && r.baseline === right)
                .map((r) => Number(r[key])),
            ),
        );
        const samples = Array.from({ length: 5000 }, () =>
          mean(
            seeds.map(() => differences[Math.floor(random() * seeds.length)]),
          ),
        ).sort((a, b) => a - b);
        return [
          metric,
          {
            meanDifference: mean(differences),
            interval95: [samples[124], samples[4874]],
          },
        ];
      }),
    ),
  };
}
