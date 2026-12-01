import { useEffect, useState } from "react";
import { Button } from "../../../src/components/ui/button";
import { Card } from "../../../src/components/ui/card";
import {
  aggregate,
  formatDuration,
  sortGroups,
  validateResults,
  type Results,
  type ResultGroup,
} from "../results/data";
import "./leaderboard.css";
export const spectatorHref = () =>
  location.protocol === "file:" ? "?view=spectator" : "/";
export const leaderboardHref = () =>
  location.protocol === "file:" ? "?view=leaderboard" : "/leaderboard";
const replayHref = (id: string) =>
  location.protocol === "file:"
    ? `?view=spectator&replay=${id}`
    : `/?replay=${id}`;
function Details({ group }: { group: ResultGroup }) {
  const d = group.definition;
  return (
    <details className="run-details" id={`details-${group.runs[0].id}`}>
      <summary>Run details · {group.controller.name}</summary>
      <div className="detail-grid">
        <div>
          <h3>Exact configuration</h3>
          <dl>
            <dt>Model</dt>
            <dd>
              {group.controller.modelId ?? "No model — offline action policy"}
            </dd>
            <dt>Provider / runtime</dt>
            <dd>{group.controller.provider}</dd>
            <dt>Revision</dt>
            <dd>{group.controller.revision ?? "Not recorded"}</dd>
            <dt>Effort</dt>
            <dd>{group.controller.effort ?? "Not recorded"}</dd>
            <dt>Quantization</dt>
            <dd>
              {group.controller.quantization ?? "Not applicable / not recorded"}
            </dd>
            <dt>Seed panel</dt>
            <dd>
              {d.seedSetId} · {d.seeds.length} public seed
              {d.seeds.length === 1 ? "" : "s"}
            </dd>
            <dt>Rules</dt>
            <dd>
              {d.engine} · {d.content} · {d.config.difficulty}
            </dd>
            <dt>Budgets</dt>
            <dd>
              {d.config.maxActions.toLocaleString()} actions ·{" "}
              {d.config.maxTokens.toLocaleString()} tokens ·{" "}
              {d.config.timeoutMs / 1000}s per decision
            </dd>
            <dt>Harness</dt>
            <dd>{d.harness}</dd>
            {d.generation && (
              <>
                <dt>Generation / local limits</dt>
                <dd>
                  {Object.entries(d.generation)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(" · ")}
                </dd>
              </>
            )}
            <dt>Time includes</dt>
            <dd>{d.timingScope}</dd>
          </dl>
        </div>
        <div>
          <h3>Every measured life</h3>
          <ul className="life-list">
            {group.runs.map((r) => (
              <li key={r.id}>
                <strong>
                  {r.scenario} · {r.outcome.replaceAll("_", " ")}
                </strong>
                <p>
                  Cleared {r.deepestFloorCleared}/{d.config.totalFloors} floors
                  · highest adventurer level{" "}
                  {r.highestAdventurerLevel || "none (no recruits)"} ·{" "}
                  {r.survivors} survivors
                </p>
                <p>
                  <b>{formatDuration(r.wallMs)}</b> end-to-end · {r.actions}{" "}
                  accepted actions
                  {r.providerWaitMs !== null
                    ? ` · ${formatDuration(r.providerWaitMs)} provider wait`
                    : " · provider wait not separately measured"}
                </p>
                <p className="muted">
                  {r.startedAt} → {r.finishedAt}
                </p>
                <a href={replayHref(r.replayId)}>Watch this life’s replay →</a>
                <p className="muted">{r.note}</p>
                <p className="receipt">
                  Verified receipt{" "}
                  <code title={r.receiptSha256}>
                    {r.receiptSha256.slice(0, 16)}…
                  </code>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </details>
  );
}
function ResultsTable({
  groups,
  label,
}: {
  groups: ResultGroup[];
  label: string;
}) {
  return (
    <>
      <table className="results-table" role="table">
        <caption>
          {label}. Values are computed within each exact configuration.
        </caption>
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col">Controller / model</th>
            <th scope="col">Conquest rate</th>
            <th scope="col">Deepest floor cleared</th>
            <th scope="col">Highest adventurer level</th>
            <th scope="col">Median wall time</th>
            <th scope="col">Runs</th>
            <th scope="col">Inspect</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {groups.map((g) => (
            <tr key={g.id} role="row">
              <th scope="row" className="model-cell">
                <strong>{g.controller.name}</strong>
                <span>{g.controller.provider}</span>
                <span>
                  {g.controller.modelId ?? "Offline policy · no model"}
                </span>
                {g.kind === "pilot" && (
                  <span className="badge">
                    Unranked pilot · {g.definition.config.maxActions} action cap
                  </span>
                )}
                <span className="comparison-label">{g.definition.harness}</span>
              </th>
              <td role="cell">
                <span className="cell-label" aria-hidden="true">
                  Conquest rate
                </span>
                <b>
                  {g.clearRate === null
                    ? "—"
                    : `${Math.round(g.clearRate * 100)}%`}
                </b>
                <small>
                  {g.wins}/{g.completed} completed
                  {g.faults ? ` · ${g.faults} faults` : ""}
                </small>
              </td>
              <td role="cell">
                <span className="cell-label" aria-hidden="true">
                  Floor cleared
                </span>
                <b>
                  {g.deepestFloorCleared}
                  <small> / {g.definition.config.totalFloors}</small>
                </b>
              </td>
              <td role="cell">
                <span className="cell-label" aria-hidden="true">
                  Highest adventurer level
                </span>
                <b>{g.highestAdventurerLevel || "—"}</b>
              </td>
              <td role="cell">
                <span className="cell-label" aria-hidden="true">
                  Median wall time
                </span>
                <b>{formatDuration(g.medianMs)}</b>
                <small>{g.completed} comparable completed</small>
              </td>
              <td role="cell">
                <span className="cell-label" aria-hidden="true">
                  Runs
                </span>
                <b>{g.runs.length}</b>
                <small>
                  {g.definition.config.difficulty} ·{" "}
                  {g.definition.config.maxActions} actions
                </small>
              </td>
              <td role="cell">
                <a
                  className="inspect-link"
                  href={`#details-${g.runs[0].id}`}
                  onClick={() => {
                    const d = document.getElementById(
                      `details-${g.runs[0].id}`,
                    );
                    if (d instanceof HTMLDetailsElement) d.open = true;
                  }}
                >
                  Run details ↓
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="details-list">
        {groups.map((g) => (
          <Details key={g.id} group={g} />
        ))}
      </div>
    </>
  );
}
export default function Leaderboard() {
  const [data, setData] = useState<Results | null>(null),
    [error, setError] = useState(""),
    [search, setSearch] = useState(""),
    [sort, setSort] = useState("name"),
    [difficulty, setDifficulty] = useState("all"),
    [cohort, setCohort] = useState("all");
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("one-life-theme") ?? "dark";
    } catch {
      return "dark";
    }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("one-life-theme", theme);
    } catch {}
  }, [theme]);
  useEffect(() => {
    document.title = "One Life · Leaderboard";
    fetch("/results.json")
      .then((r) => {
        if (!r.ok) throw new Error("Results could not be loaded");
        return r.json();
      })
      .then((v) => setData(validateResults(v)))
      .catch(() =>
        setError("Verified results are unavailable. No scores are shown."),
      );
  }, []);
  const groups = data ? aggregate(data.runs) : [],
    models = groups.filter((g) => g.kind === "pilot"),
    baselines = groups.filter((g) => g.kind === "baseline");
  const filtered = sortGroups(
    groups.filter(
      (g) =>
        (difficulty === "all" ||
          g.definition.config.difficulty === difficulty) &&
        (cohort === "all" || g.cohort === cohort) &&
        `${g.controller.name} ${g.controller.provider} ${g.controller.modelId ?? ""}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    ),
    sort,
  );
  const options = [
    ...new Map(groups.map((g) => [g.cohort, g.definition])).entries(),
  ];
  return (
    <>
      <a className="skip" href="#leaderboard">
        Skip to results
      </a>
      <div className="shell leaderboard-shell">
        <header>
          <a className="wordmark" href={spectatorHref()}>
            ONE LIFE<span>Dungeon trials</span>
          </a>
          <nav aria-label="Primary">
            <a href={spectatorHref()}>Spectator</a>
            <Button
              variant="outline"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? "Light" : "Dark"} mode
            </Button>
          </nav>
        </header>
        <main id="leaderboard">
          <section className="board-intro">
            <p className="eyebrow">One party · one controller · one life</p>
            <h1>Leaderboard</h1>
            <p>
              What cleared the dungeon, how far the party grew, and how long the
              full trial took.
            </p>
            <div className="board-meta">
              <a href="#methodology">How results are measured ↓</a>
              <span>Ranking is not enabled</span>
            </div>
          </section>
          <section aria-labelledby="ranked-title" className="board-section">
            <div className="section-heading">
              <h2 id="ranked-title">Ranked model results</h2>
              <span className="badge">0 eligible models</span>
            </div>
            <Card className="empty-rank">
              <div>
                <span className="label">No rankings yet</span>
                <h3>
                  {models.length
                    ? "No ranked model runs yet"
                    : "No model runs yet"}
                </h3>
                <p>
                  We will publish model names and measured results when verified
                  trials are eligible. Offline scripts never appear as model
                  results.
                </p>
              </div>
              <div>
                <h3>What remains before ranking</h3>
                <p>
                  Calibrated difficulty, independently held seed panels, a
                  validated restricted controller, and enough matched trials.
                </p>
                <a href="#methodology">Read the current eligibility rules →</a>
              </div>
            </Card>
          </section>
          {error ? (
            <Card role="alert">
              <h2>Results unavailable</h2>
              <p>{error}</p>
            </Card>
          ) : !data ? (
            <p role="status">Loading verified results…</p>
          ) : (
            <>
              <form
                className="result-controls"
                onSubmit={(e) => e.preventDefault()}
                aria-label="Filter and sort results"
              >
                <label>
                  Search controller or model
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Name or provider"
                  />
                </label>
                <label>
                  Difficulty
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                  >
                    <option value="all">All measured difficulties</option>
                    {[
                      ...new Set(
                        groups.map((g) => g.definition.config.difficulty),
                      ),
                    ].map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Comparison group
                  <select
                    value={cohort}
                    onChange={(e) => setCohort(e.target.value)}
                  >
                    <option value="all">All separate groups</option>
                    {options.map(([id, d]) => (
                      <option key={id} value={id}>
                        {d.harness} · {d.config.maxActions} actions
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Sort by
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="name">Name A–Z</option>
                    <option value="rate">Conquest rate: high first</option>
                    <option value="cleared">Floor cleared: high first</option>
                    <option value="level">
                      Highest adventurer level: high first
                    </option>
                    <option value="time">Median wall time: low first</option>
                  </select>
                </label>
              </form>
              <p className="result-count" role="status">
                {filtered.length} matching result groups · {data.runs.length}{" "}
                measured runs ·{" "}
                {data.runs.filter((r) => r.kind === "pilot").length} model pilot
                runs
              </p>
              {models.length > 0 && (
                <section
                  className="board-section"
                  aria-labelledby="pilots-title"
                >
                  <div className="section-heading">
                    <h2 id="pilots-title">Unranked model pilots</h2>
                    <span className="badge">Exploratory · lower budgets</span>
                  </div>
                  <p className="section-note">
                    Real local model decisions. These short public-seed pilots
                    use the caps shown below; they are not full-budget benchmark
                    rankings. Host-cap and policy-deadlock diagnostics remain
                    unscored; inspect each life for its stop context.
                  </p>
                  {filtered.some((g) => g.kind === "pilot") ? (
                    <ResultsTable
                      label="Unranked model pilots"
                      groups={filtered.filter((g) => g.kind === "pilot")}
                    />
                  ) : (
                    <p>No pilots match these filters.</p>
                  )}
                </section>
              )}
              <section
                className="board-section"
                aria-labelledby="baselines-title"
              >
                <div className="section-heading">
                  <h2 id="baselines-title">Baselines</h2>
                  <span className="badge">
                    Unranked ·{" "}
                    {baselines.reduce((n, g) => n + g.runs.length, 0)} measured
                    runs
                  </span>
                </div>
                <p className="section-note">
                  Measured offline policies, not AI models. Each comparison
                  group uses the same public panel, difficulty and caps. These
                  small development samples are not evidence of general model
                  capability.
                </p>
                {filtered.some((g) => g.kind === "baseline") ? (
                  <ResultsTable
                    label="Unranked offline baselines"
                    groups={filtered.filter((g) => g.kind === "baseline")}
                  />
                ) : (
                  <p>No baselines match these filters.</p>
                )}
              </section>
            </>
          )}
          <section
            className="methodology board-section"
            id="methodology"
            aria-labelledby="method-title"
          >
            <p className="eyebrow">Methodology · results protocol 1</p>
            <h2 id="method-title">Keep result and time separate.</h2>
            <div className="method-grid">
              <div>
                <h3>What the score means</h3>
                <p>
                  <b>Conquest rate</b> is successful lives divided by completed
                  non-outage trials. Invalid actions and action/token-budget
                  limits count as unsuccessful lives. Provider outages and
                  decision timeouts are reported separately.
                </p>
                <p>
                  <b>Deepest floor cleared</b> is the highest completed floor
                  across those runs. Entering a floor does not clear it.{" "}
                  <b>Highest adventurer level</b> is the highest RPG level
                  attained, including fallen recruits. A dash means no
                  adventurer was recruited.
                </p>
              </div>
              <div>
                <h3>What time includes</h3>
                <p>
                  Each run is timed with a host monotonic clock from its first
                  controller decision through the trusted terminal outcome.
                  Startup, queue delay and replay playback are excluded. Median
                  wall time uses completed non-outage trials only, within one
                  exact model, seed panel, difficulty, budget, harness and
                  timing definition. Provider wait is shown separately only when
                  measured.
                </p>
                <p>
                  Fault durations remain visible in run details. A fast invalid
                  action is not a good dungeon result. The current 100,000-token
                  cap averages about 227 total input/output tokens per decision
                  over the existing 441-action replay. Real prompt sizes must be
                  measured before model-cohort budgets freeze.
                </p>
              </div>
              <div>
                <h3>Which runs can be compared</h3>
                <p>
                  Comparison groups match engine/content, observation, prompt,
                  adapter, public seed panel, repeats, difficulty,
                  action/token/deadline caps and harness. Different effort,
                  revision or quantization variants remain separate model
                  entries.
                </p>
                <p>
                  Every attempted life is retained. No best-of retries, human
                  decisions or model-authored scores. A trusted engine replays
                  accepted actions before data enters this page.
                </p>
              </div>
              <div>
                <h3>Current eligibility</h3>
                <p>
                  All current results are unranked. There are no privately held
                  ranked seeds in the public pipeline. Baselines are
                  compatibility checks; local model pilots are bounded
                  experiments.
                </p>
                <p>
                  The runner timeout alone does not stop an in-flight provider.
                  Transport abort, preflight context/spend caps and trusted
                  provider usage accounting are required before any paid pilot.
                  This static page cannot start a run or call a provider.
                  Ranking stays closed until the evaluation gates pass.
                </p>
              </div>
            </div>
          </section>
        </main>
        <footer>
          <span>One Life · independently inspectable trials</span>
          <a href={spectatorHref()}>Watch the expedition →</a>
        </footer>
      </div>
    </>
  );
}
