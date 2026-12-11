import { useMemo, useRef, useState } from 'react';
import { ChevronDown, Trophy } from 'lucide-react';
import { measures, overallScore, type Measure, type RamenVisit } from '../../data/ramen';
import { Button } from '../ui/button';
import { BowlMap } from './BowlMap';
import { RestaurantLinks } from './RestaurantLinks';
import './standings.css';

const pageSize = 12;
export default function Standings({ visits }: { visits: RamenVisit[] }) {
  const [measure, setMeasure] = useState<Measure>('Overall');
  const [page, setPage] = useState(0);
  const [opened, setOpened] = useState<string | null>(visits.length === 1 ? visits[0].id : null);
  const [expanded, setExpanded] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [mapId, setMapId] = useState(visits.find((v) => v.coordinates)?.id);
  const hasMap = visits.some((v) => v.coordinates);
  const list = useRef<HTMLOListElement>(null);
  const scoredVisits = useMemo(() => visits.map((visit) => ({
    ...visit,
    scores: { ...visit.scores, Overall: overallScore(visit.scores) },
  })), [visits]);
  const board = [...scoredVisits].sort((a, b) => (b.scores[measure] ?? -1) - (a.scores[measure] ?? -1));
  const rankedCount = board.filter((v) => v.scores[measure] != null).length;
  const ranks = new Map<number, number>();
  board.forEach((visit, i) => {
    const value = visit.scores[measure];
    if (value != null && !ranks.has(value)) ranks.set(value, i + 1);
  });
  function openFromMap(id: string, keepMapVisible = false) {
    setPanelOpen(true);
    setMapId(id);
    setPage(Math.floor(board.findIndex((v) => v.id === id) / pageSize));
    setOpened(id);
    requestAnimationFrame(() => {
      const row = document.getElementById('score-' + id);
      row?.focus({ preventScroll: keepMapVisible });
      const panel = row?.closest<HTMLElement>('.ranking');
      if (keepMapVisible && row && panel) {
        panel.scrollTop += row.getBoundingClientRect().top - panel.getBoundingClientRect().top - 12;
      }
    });
  }
  function turnPage(next: number) {
    setPage(next);
    setOpened(null);
    list.current?.focus();
  }
  return (
    <div
      className={'ramen-layout' + (hasMap ? ' explorer' : '')}
      data-expanded={expanded}
      data-panel={panelOpen ? 'open' : 'closed'}
    >
      {hasMap && (
        <>
          <BowlMap
            visits={visits}
            selectedId={mapId}
            onSelect={setMapId}
            panelOpen={panelOpen}
            onOpen={openFromMap}
          />
          <Button
            className="panel-toggle"
            variant="outline"
            aria-expanded={panelOpen}
            aria-controls="standings-panel"
            onClick={() => setPanelOpen(!panelOpen)}
          >
            {panelOpen ? 'Hide standings' : 'Show standings'}
          </Button>
        </>
      )}
      <section
        id="standings-panel"
        hidden={hasMap && !panelOpen}
        aria-labelledby="board"
        className="ranking"
      >
        <header className="ranking-head">
          <h2 id="board">The standings</h2>
          <span>
            {rankedCount.toLocaleString('en-US')} ranked / {visits.length.toLocaleString('en-US')} logged
          </span>
        </header>
        <div className="ranking-controls">
          {visits.length > 1 && (
            <label className="sort-field">
              Rank by
              <select
                value={measure}
                onChange={(e) => {
                  setMeasure(e.target.value as Measure);
                  setPage(0);
                  setOpened(null);
                }}
              >
                {measures.map((key) => (
                  <option key={key}>{key}</option>
                ))}
              </select>
            </label>
          )}
          {hasMap && <Button variant="outline" aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Compact standings' : 'Expand standings'}
          </Button>}
        </div>
        {board.length === 0 && <p className="empty">The first bowl is still to come.</p>}
        <ol ref={list} tabIndex={-1} className="ranking-list" start={page * pageSize + 1}>
          {board.slice(page * pageSize, (page + 1) * pageSize).map((v) => {
            const score = v.scores[measure];
            const rank = score == null ? undefined : ranks.get(score);
            const open = opened === v.id;
            return (
              <li key={v.id} className={rank === 1 ? 'leading' : undefined}>
                <button
                  type="button"
                  id={'score-' + v.id}
                  className="rank-row"
                  aria-expanded={open}
                  aria-controls={'detail-' + v.id}
                  aria-label={`${rank ? 'Rank ' + rank : 'Unranked'}, ${v.place}${v.bowl ? ', ' + v.bowl : ''}, ${measure} ${score ?? 'unscored'}. Scorecard`}
                  onClick={() => {
                    setOpened(open ? null : v.id);
                    if (!open && v.coordinates) setMapId(v.id);
                  }}
                >
                  <span className="rank">
                    {rank === 1 && <Trophy aria-hidden="true" size={15} />} {rank ? '#' + rank : '—'}
                  </span>
                  <span className="identity">
                    <strong dir="auto">{v.place}</strong>
                    {v.bowl && <small>{v.bowl}</small>}
                    <small>{v.city}</small>
                  </span>
                  <span className="total">
                    <b>{score ?? '—'}</b>
                    <small>{measure} / 10</small>
                  </span>
                  <ChevronDown size={16} aria-hidden="true" className="disclose" />
                </button>
                <div className="score-detail" id={'detail-' + v.id} hidden={!open}>
                  <RestaurantLinks visit={v} />
                  {v.priceUsd != null && <p className="dish">Bowl price · ${v.priceUsd.toFixed(2)}</p>}
                  {v.note && <p>{v.note}</p>}
                  <dl>
                    {measures.map((key) => (
                      <div key={key}>
                        <dt>{key}</dt>
                        <dd>{v.scores[key] === null ? 'N/A' : (v.scores[key] ?? 'Pending')}</dd>
                        <span aria-hidden="true" className="score-line">
                          <i style={{ width: (v.scores[key] ?? 0) * 10 + '%' }} />
                        </span>
                      </div>
                    ))}
                  </dl>
                </div>
              </li>
            );
          })}
        </ol>
        {board.length > pageSize && (
          <nav className="rank-pages" aria-label="Standings pages">
            <Button variant="outline" disabled={!page} onClick={() => turnPage(page - 1)}>
              Previous
            </Button>
            <span aria-live="polite">
              {page + 1} / {Math.ceil(board.length / pageSize)}
            </span>
            <Button
              variant="outline"
              disabled={(page + 1) * pageSize >= board.length}
              onClick={() => turnPage(page + 1)}
            >
              Next
            </Button>
          </nav>
        )}
      </section>
    </div>
  );
}
