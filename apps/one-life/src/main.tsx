import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "../../../src/components/ui/button";
import { Card } from "../../../src/components/ui/card";
import type { PublicReplay } from "./runner";
import "./style.css";
import Leaderboard, { leaderboardHref } from "./leaderboard";
function App() {
  const [replay, setReplay] = useState<PublicReplay | null>(null),
    [position, setPosition] = useState(0),
    [playing, setPlaying] = useState(false),
    [error, setError] = useState(""),
    [speed, setSpeed] = useState(350);
  const [theme, setTheme] = useState(() => {
    try {
      return (
        localStorage.getItem("one-life-theme") ??
        (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
      );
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
    const run = new URLSearchParams(location.search).get("run");
    const replayId = new URLSearchParams(location.search).get("replay");
    const path =
      replayId && /^[a-f0-9]{12}$/.test(replayId)
        ? `/replay-${replayId}.json`
        : run && /^[a-f0-9-]{36}$/.test(run)
          ? `/api/runs/${run}`
          : new URLSearchParams(location.search).get("demo") === "defeat"
            ? "/defeat.json"
            : "/demo.json";
    fetch(path)
      .then((r) => {
        if (!r.ok) throw new Error("The replay could not be loaded.");
        return r.json();
      })
      .then(setReplay)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (!playing || !replay) return;
    const timer = setInterval(
      () =>
        setPosition((p) => {
          if (p >= replay.events.length) {
            setPlaying(false);
            return p;
          }
          return p + 1;
        }),
      speed,
    );
    return () => clearInterval(timer);
  }, [playing, replay, speed]);
  const o = replay
    ? position
      ? replay.events[position - 1].observation
      : replay.initial
    : null;
  const download = () => {
    if (!replay) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(replay, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "one-life-public-replay.json";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <a className="skip" href="#expedition">
        Skip to expedition
      </a>
      <div className="shell">
        <header>
          <a className="wordmark" href="/">
            ONE LIFE<span>Dungeon trials</span>
          </a>
          <Button
            variant="outline"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          >
            {theme === "dark" ? "Light" : "Dark"} mode
          </Button>
        </header>
        <main id="expedition">
          <section className="intro">
            <div>
              <p className="eyebrow">
                Four regions · an unranked campaign prototype
              </p>
              <h1>
                A party. A policy.
                <br />
                One chance.
              </h1>
              <p>
                One controller makes every decision for the whole party. You
                watch the expedition unfold. Death is permanent.
              </p>
              <div className="intro-actions">
                <a className="spectator-leaderboard" href={leaderboardHref()}>
                  View leaderboard <span aria-hidden="true">→</span>
                </a>
                <Button
                  className="mobile-start"
                  onClick={() =>
                    document
                      .getElementById("playback")
                      ?.scrollIntoView({ behavior: "auto" })
                  }
                >
                  Jump to expedition ↓
                </Button>
              </div>
            </div>
            <Card className="scope">
              <span className="label">The complete campaign</span>
              <h2>Twenty floors. Four bosses.</h2>
              <p>
                Recruit, provision, and descend. Face bosses at floors 5, 10,
                15, and 20. Return to town between regions with whoever
                survives.
              </p>
              <p className="muted">
                Twenty deterministic floors are playable. Difficulty is still
                being calibrated; these runs do not rank models.
              </p>
            </Card>
          </section>
          <div className="ribbon">
            <span className="badge">Unranked · {o?.difficulty ?? "story"}</span>
            <span>
              Offline heuristic · no model API · public development scenario
            </span>
          </div>
          {error ? (
            <Card role="alert">
              <h2>Replay unavailable</h2>
              <p>{error}</p>
              <Button onClick={() => location.reload()}>Retry loading</Button>
            </Card>
          ) : !o || !replay ? (
            <p role="status">Preparing the expedition…</p>
          ) : (
            <>
              <section className="stats" aria-label="Expedition state">
                <div>
                  <span>Location</span>
                  <strong>
                    {o.status === "dungeon"
                      ? `Floor ${o.floor} / ${o.totalFloors ?? 5}`
                      : "Town"}
                  </strong>
                </div>
                <div>
                  <span>Survivors</span>
                  <strong>{o.party.length} / 4</strong>
                </div>
                <div>
                  <span>Purse</span>
                  <strong>{o.gold} gold</strong>
                </div>
                <div>
                  <span>Event</span>
                  <strong>
                    {position} / {replay.events.length}
                  </strong>
                </div>
              </section>
              <section
                id="playback"
                className="replay-controls"
                aria-label="Replay controls"
              >
                <div className="buttons">
                  <Button
                    onClick={() => {
                      if (position === replay.events.length) setPosition(0);
                      setPlaying(!playing);
                    }}
                  >
                    {playing
                      ? "Pause replay"
                      : position === replay.events.length
                        ? "Watch again"
                        : "Watch expedition"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setPlaying(false);
                      setPosition(Math.min(position + 1, replay.events.length));
                    }}
                    disabled={position === replay.events.length}
                  >
                    Next event
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setPlaying(false);
                      setPosition(0);
                    }}
                  >
                    Rewind
                  </Button>
                </div>
                <label>
                  Playback speed{" "}
                  <select
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                  >
                    <option value={700}>Slow</option>
                    <option value={350}>Normal</option>
                    <option value={70}>Fast</option>
                  </select>
                </label>
                <label className="scrubber">
                  Event {position}
                  <input
                    aria-label="Replay event"
                    type="range"
                    min={0}
                    max={replay.events.length}
                    value={position}
                    onChange={(e) => {
                      setPlaying(false);
                      setPosition(Number(e.target.value));
                    }}
                  />
                </label>
              </section>
              <div className="arena">
                <div className="scene-column">
                  <Card className="scene">
                    <div className="scene-top">
                      <span className="label">
                        {o.status === "complete" && o.floor === 20
                          ? "The Final Gate"
                          : o.floorName}
                      </span>
                      <span className="badge">
                        {o.status === "complete"
                          ? "Campaign conquered"
                          : o.status === "dead"
                            ? "Party lost"
                            : o.status === "dungeon"
                              ? "In the dungeon"
                              : "In town"}
                      </span>
                    </div>
                    <h2>
                      {o.status === "complete" && o.floor === 20
                        ? "One life completed"
                        : (o.room?.name ?? "Hearth & Hollow")}
                    </h2>
                    <p
                      className="scene-note"
                      aria-live="polite"
                      aria-atomic="true"
                    >
                      {o.note}
                    </p>
                    {o.room ? (
                      <>
                        <div className="map" aria-label="Explored rooms">
                          {o.knownRooms.map((r) => (
                            <div
                              key={r.id}
                              className={`room ${r.id === o.room!.id ? "current" : ""}`}
                              aria-current={
                                r.id === o.room!.id ? "location" : undefined
                              }
                            >
                              <span>
                                {r.kind === "boss"
                                  ? "♜"
                                  : r.kind === "stairs"
                                    ? "↓"
                                    : r.kind === "treasure"
                                      ? "◇"
                                      : r.kind === "shrine"
                                        ? "✧"
                                        : r.kind === "trap"
                                          ? "!"
                                          : "▤"}
                              </span>
                              <strong>{r.name}</strong>
                              <small>
                                {r.id === o.room!.id
                                  ? "Party here"
                                  : r.resolved
                                    ? "Explored"
                                    : "Encounter"}
                              </small>
                            </div>
                          ))}
                          {o.room.exits
                            .filter(
                              (id) => !o.knownRooms.some((r) => r.id === id),
                            )
                            .map((id) => (
                              <div className="room unknown" key={id}>
                                <span>?</span>
                                <strong>Unexplored</strong>
                                <small>Exit {id}</small>
                              </div>
                            ))}
                        </div>
                        <p className="muted">
                          Only visited rooms and visible exits appear. The
                          controller receives no seed or hidden map.
                        </p>
                        {o.room.enemies.map((e) => (
                          <div className="enemy" key={e.id}>
                            <div>
                              <h3>{e.name}</h3>
                              <strong>
                                {e.hp} / {e.maxHp} HP
                              </strong>
                            </div>
                            <progress
                              aria-label={`${e.name} health`}
                              value={e.hp}
                              max={e.maxHp}
                            />
                            <p>{e.intent}</p>
                          </div>
                        ))}
                      </>
                    ) : (
                      <div className="town">
                        <div className="town-icon" aria-hidden="true">
                          ⌂
                        </div>
                        <div>
                          <h3>
                            {o.status === "town"
                              ? "Six possible companions"
                              : "The price of coming home"}
                          </h3>
                          <p>
                            {o.status === "town"
                              ? "A 110-gold purse. Up to four recruits. Every blade, potion and night of rest is paid for."
                              : "Rest restores survivors for 12 gold. Empty seats can be filled; dead companions cannot return."}
                          </p>
                          <div className="shop">
                            {o.shop.map((item) => (
                              <span key={item.id}>
                                {item.id} · {item.price}g · {item.stock} left
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                    {o.bossDefeated && (
                      <p className="victory">
                        Bone Warden defeated · Heartbone{" "}
                        {o.materialChoice === "none"
                          ? "awaits a decision"
                          : o.materialChoice}
                      </p>
                    )}
                  </Card>
                  <Card className="decision">
                    <span className="label">
                      Observable action ·{" "}
                      {position
                        ? "accepted by the engine"
                        : "awaiting the controller"}
                    </span>
                    <h2>
                      {position
                        ? replay.events[position - 1].action.type.replaceAll(
                            "_",
                            " ",
                          )
                        : "The expedition begins in town"}
                    </h2>
                    {position > 0 && (
                      <pre>
                        {JSON.stringify(
                          replay.events[position - 1].action,
                          null,
                          2,
                        )}
                      </pre>
                    )}
                    <p className="muted">
                      Replay controls change what you see. They never make a
                      game decision.
                    </p>
                  </Card>
                </div>
                <section className="party" aria-label="Party">
                  <h2>Those who descend</h2>
                  {o.party.length === 0 && o.status !== "dead" && (
                    <p className="muted">
                      The controller has not hired anyone yet.
                    </p>
                  )}
                  {o.party.map((h, i) => (
                    <Card className="hero" key={h.id}>
                      <div className="hero-title">
                        <div className="portrait" aria-hidden="true">
                          {h.name[0]}
                        </div>
                        <div>
                          <h3>{h.name}</h3>
                          <span className="muted">
                            {h.role} · Level {h.level}
                          </span>
                        </div>
                        <span className="seat">
                          {i === 0
                            ? "Front"
                            : i === o.party.length - 1
                              ? "Rear"
                              : `Seat ${i + 1}`}
                        </span>
                      </div>
                      <label>
                        {h.hp} / {h.maxHp} HP
                        <progress
                          aria-label={`${h.name} health`}
                          value={h.hp}
                          max={h.maxHp}
                        />
                      </label>
                      {h.maxMana > 0 && (
                        <label className="mana">
                          {h.mana} / {h.maxMana} mana
                          <progress
                            aria-label={`${h.name} mana`}
                            value={h.mana}
                            max={h.maxMana}
                          />
                        </label>
                      )}
                      <div className="hero-meta">
                        <span>
                          {h.attack} attack · {h.armor} armor
                        </span>
                        <span>{h.level * 18 - h.xp} XP to next level</span>
                      </div>
                      <span className="equipment">
                        {h.gear.length
                          ? h.gear.join(" · ")
                          : "Starting equipment"}
                      </span>
                    </Card>
                  ))}
                  {o.fallen.map((h) => (
                    <Card className="fallen" key={h.id}>
                      <h3>{h.name} · Fallen</h3>
                      <p>Level {h.level}. Permanently lost.</p>
                    </Card>
                  ))}
                  {o.recruits.length > 0 && (
                    <details>
                      <summary>
                        Available recruits ({o.recruits.length})
                      </summary>
                      <ul>
                        {o.recruits.map((h) => (
                          <li key={h.id}>
                            {h.name}, {h.role} — {h.fee} gold
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </section>
              </div>
              <section className="audit">
                <div>
                  <h2>An expedition you can inspect.</h2>
                  <p>
                    Engine-owned rules, one structured action at a time, and
                    deterministic replay. This demo is a calibration run, not a
                    model ranking.
                  </p>
                  <p>
                    <a
                      href={
                        new URLSearchParams(location.search).get("demo") ===
                        "defeat"
                          ? "/"
                          : "/?demo=defeat"
                      }
                    >
                      {new URLSearchParams(location.search).get("demo") ===
                      "defeat"
                        ? "Watch the conquest replay"
                        : "Watch a party-wipe replay"}
                    </a>
                  </p>
                  <p className="muted">
                    {replay.engine} · {replay.content} · {replay.adapter}
                  </p>
                  <Button variant="outline" onClick={download}>
                    Download public replay
                  </Button>
                </div>
                <Card>
                  <h3>
                    {position === replay.events.length
                      ? "Verified trial result"
                      : "Ranked trials are locked"}
                  </h3>
                  {position === replay.events.length ? (
                    <p>
                      Outcome: {replay.summary.outcome.replaceAll("_", " ")} ·{" "}
                      {replay.summary.floorsCleared} floors cleared · level{" "}
                      {replay.summary.level} · {replay.summary.survivors}{" "}
                      survivors.
                    </p>
                  ) : (
                    <p>
                      Held-out seeds, calibrated baselines and a restricted
                      model driver must pass release gates before comparisons
                      are published.
                    </p>
                  )}
                  <p className="muted">
                    Public replays contain observations and actions. No private
                    reasoning, hidden seed, or unvisited room state.
                  </p>
                </Card>
              </section>
            </>
          )}
        </main>
        <footer>
          <span>One Life · four-region prototype</span>
          <a href="https://mitchellknoth.com/">Mitch Knoth’s field journal ↗</a>
        </footer>
      </div>
    </>
  );
}
const view = new URLSearchParams(location.search).get("view");
const board =
  view === "leaderboard" ||
  (view !== "spectator" &&
    /\/leaderboard(?:\.html)?\/?$/.test(location.pathname));
createRoot(document.getElementById("root")!).render(
  board ? <Leaderboard /> : <App />,
);
