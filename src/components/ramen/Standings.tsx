import { useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, Columns2, Globe, List, Plus } from 'lucide-react';
import { measures, overallScore, scoreGuide, type Measure, type RamenVisit } from '../../data/ramen';
import { Button } from '../ui/button';
import { BowlMap } from './BowlMap';
import { Counter } from './Counter';
import { RestaurantLinks } from './RestaurantLinks';
import './standings.css';

type View = 'list' | 'split' | 'globe';
const views = [
  ['list', List, 'List', 'Expand standings'],
  ['split', Columns2, 'Both', 'Compact standings'],
  ['globe', Globe, 'Map', 'Hide standings'],
] as const;
const icon = (measure: Measure) =>
  '/ramen/' + (measure === 'Vibe & service' ? 'service' : measure.toLowerCase()) + '.webp';

export default function Standings({
  visits,
  children,
}: {
  visits: RamenVisit[];
  children?: React.ReactNode;
}) {
  const [measure, setMeasure] = useState<Measure>('Overall');
  const [page, setPage] = useState(0);
  const [opened, setOpened] = useState<string | null>(visits.length === 1 ? visits[0].id : null);
  const [view, setView] = useState<View>('split');
  const [selection, setSelection] = useState<{ id: string }>();
  const hasMap = visits.some((v) => v.coordinates);
  const panel = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const scored = useMemo(
    () =>
      visits.map((visit) => ({
        ...visit,
        scores: { ...visit.scores, Overall: overallScore(visit.scores) },
      })),
    [visits],
  );
  const ordered = (by: Measure) => [...scored].sort((a, b) => (b.scores[by] ?? -1) - (a.scores[by] ?? -1));
  const board = ordered(measure);
  const rated = board.filter((v) => v.scores[measure] != null).length;
  // Balance the pages so the thirteenth bowl never sits alone on the last page.
  const pages = Math.ceil(board.length / 12);
  const pageSize = pages ? Math.ceil(board.length / pages) : 12;
  const ranks = new Map<number, number>();
  board.forEach((visit, i) => {
    const value = visit.scores[measure];
    if (value != null && !ranks.has(value)) ranks.set(value, i + 1);
  });

  function openFromMap(id: string, keepMapVisible = false) {
    setView('split');
    setSelection({ id });
    setPage(Math.floor(board.findIndex((v) => v.id === id) / pageSize));
    setOpened(id);
    requestAnimationFrame(() => {
      const row = document.getElementById('score-' + id);
      const atlas = panel.current?.querySelector('.atlas');
      if (!row) return;
      // On a stacked layout the scorecard grows above the map. Keep the pin in sight for
      // a tap, but move keyboard focus to the newly opened scorecard when requested.
      if (keepMapVisible && atlas && atlas.getBoundingClientRect().left < row.getBoundingClientRect().right) {
        atlas.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      } else {
        row.focus({ preventScroll: true });
        row.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    });
  }

  function turnPage(next: number) {
    setPage(next);
    setOpened(null);
    title.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: 'start' });
  }

  function sort(next: Measure, scroll = false, keyboard = false) {
    setMeasure(next);
    setPage(0);
    setOpened(null);
    if (view === 'globe') setView('split');
    const winner = ordered(next).find((v) => v.coordinates && v.scores[next] != null);
    if (winner) setSelection({ id: winner.id });
    if (scroll) {
      title.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({
        behavior: keyboard || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    }
  }
  return (
    <>
      <Counter
        visits={visits}
        onChoose={(part, keyboard) => sort(part, true, keyboard)}
        onJump={() => {
          if (view === 'globe') setView('split');
        }}
      />
      <section
        id="standings"
        tabIndex={-1}
        ref={panel}
        className="ramen-layout"
        data-view={hasMap ? view : 'list'}
        aria-labelledby="board"
      >
        <header className="ranking-head">
          <div className="rank-title" aria-live="polite" aria-atomic="true">
            <img key={measure} width="72" height="72" src={icon(measure)} alt="" />
            <div>
              <h2 id="board" tabIndex={-1} ref={title}>
                {measure === 'Overall' ? 'The standings' : 'Best ' + measure.toLowerCase()}
              </h2>
              <p>
                {rated === visits.length ? rated : rated + ' of ' + visits.length}{' '}
                {visits.length === 1 ? 'bowl' : 'bowls'} ranked
              </p>
            </div>
          </div>
          <div className="ranking-controls">
            {visits.length > 1 && (
              <label className="sort-field">
                Rank by
                <span>
                  <select value={measure} onChange={(e) => sort(e.target.value as Measure)}>
                    {measures.map((key) => (
                      <option key={key}>{key}</option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden="true" size={16} />
                </span>
              </label>
            )}
            {hasMap && (
              <div className="view-picker" role="group" aria-label="Standings view">
                {views.map(([mode, Icon, label, action]) => (
                  <Button
                    key={mode}
                    variant="ghost"
                    aria-pressed={mode === view}
                    onClick={() => setView(mode)}
                    aria-label={
                      label + ', ' + (mode === 'split' && view === 'globe' ? 'Show standings' : action)
                    }
                  >
                    <Icon aria-hidden="true" />
                    {label}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </header>
        {children}
        <div className="board-body">
          <div id="standings-panel" className="ranking" hidden={view === 'globe'}>
            {!board.length && <p className="empty">The first bowl is still to come.</p>}
            <ol className="ranking-list" start={page * pageSize + 1}>
              {board.slice(page * pageSize, (page + 1) * pageSize).map((v) => {
                const score = v.scores[measure];
                const rank = score == null ? undefined : ranks.get(score);
                const number = rank?.toString().padStart(2, '0');
                const rating = score?.toFixed(1);
                const identity = [v.place, v.bowl, v.city].filter(Boolean).join(', ');
                const result = rating ? rating + ' / 10' : score === null ? 'Not applicable' : 'Pending';
                const open = opened === v.id;
                return (
                  <li key={measure + v.id} className={rank === 1 ? 'leading' : undefined}>
                    <Button
                      variant="ghost"
                      id={'score-' + v.id}
                      className="rank-row"
                      aria-expanded={open}
                      aria-controls={'detail-' + v.id}
                      aria-label={`${number ? 'Rank ' + number : 'Unranked'}, ${identity}, ${result}. ${measure} scorecard`}
                      onClick={() => {
                        setOpened(open ? null : v.id);
                        if (!open && v.coordinates) setSelection({ id: v.id });
                      }}
                    >
                      <span className="rank">{number ?? '—'}</span>{' '}
                      <span className="identity">
                        <strong dir="auto">{v.place}</strong>{' '}
                        {v.bowl && <span>{v.bowl} </span>}
                        <small>{v.city}</small>
                      </span>{' '}
                      <span className="total">
                        {rating ?? '—'}
                        {rating && <small> / 10</small>}
                      </span>
                      <Plus aria-hidden="true" className="disclose" />
                    </Button>
                    <div className="score-detail" id={'detail-' + v.id} hidden={!open}>
                      <dl>
                        {measures.map((key) => (
                          <div key={key} className={measure === key ? 'selected-score' : undefined}>
                            <dt>{key}</dt>
                            <dd>{v.scores[key] === null ? 'N/A' : (v.scores[key] ?? 'Pending')}</dd>
                            <span aria-hidden="true" className="score-line">
                              <i style={{ width: (v.scores[key] ?? 0) * 10 + '%' }} />
                            </span>
                          </div>
                        ))}
                      </dl>
                      {v.priceUsd != null && <p className="dish">Bowl price ${v.priceUsd.toFixed(2)}</p>}
                      {v.note && <p>{v.note}</p>}
                      <RestaurantLinks visit={v} />
                    </div>
                  </li>
                );
              })}
            </ol>
            {pages > 1 && (
              <nav className="rank-pages" aria-label="Standings pages">
                <Button variant="outline" disabled={!page} onClick={() => turnPage(page - 1)}>
                  Previous
                </Button>
                <span aria-live="polite">
                  {page + 1} / {pages}
                </span>
                <Button variant="outline" disabled={page + 1 === pages} onClick={() => turnPage(page + 1)}>
                  Next
                </Button>
              </nav>
            )}
          </div>
          {hasMap && (
            <BowlMap
              visits={visits}
              selection={selection}
              onSelect={(id) => {
                setSelection({ id });
                setOpened(null);
              }}
              onOpen={openFromMap}
            />
          )}
        </div>
      </section>
      <section className="guide" aria-labelledby="guide">
        <div>
          <h2 id="guide">How I score</h2>
          <p>
            I give each category a score out of ten. The overall score is the average, rounded to the nearest
            tenth. I skip anything I haven’t rated.
          </p>
        </div>
        <div className="guide-menu">
          {measures.slice(1).map((part) => (
            <Button key={part} variant="ghost" onClick={(event) => sort(part, true, event.detail === 0)}>
              <img src={icon(part)} width="64" height="64" alt="" loading="lazy" />
              <span>
                <strong>
                  {part} <ArrowUpRight />
                </strong>
                {scoreGuide[part]}
              </span>
            </Button>
          ))}
        </div>
      </section>
    </>
  );
}
