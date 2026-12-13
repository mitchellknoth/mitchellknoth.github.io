import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, Layers, Pause, Play, RotateCcw } from 'lucide-react';
import type { RamenVisit } from '../../data/ramen';
import { Button, buttonVariants } from '../ui/button';
import type { Ingredient } from './bowl-model';
import type { mountBowl } from './hero-scene';
import { useFirstView } from './useFirstView';
import './counter.css';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'ramen-bowl': React.HTMLAttributes<HTMLElement> & { ref: React.Ref<HTMLElement> };
    }
  }
}

const ingredients: Ingredient[] = ['Noodles', 'Meat', 'Egg', 'Toppings', 'Broth'];

function SpinNote() {
  return (
    <svg
      className="spin-note"
      aria-hidden="true"
      width="168"
      height="115"
      viewBox="0 0 168 115"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g strokeWidth="3.15" transform="translate(11,23) rotate(-10 60 22)">
        <path
          d="M26 5C21 -2 0 9 4 17C7 22 27 15 24 24C21 34 0 41 2 33
          M33 16L26 45M31 27C44 3 55 25 33 32
          M53 17L49 32M56 7L55 8
          M64 15L60 32C74 10 79 12 74 27Q73 34 81 29"
        />
        <path
          d="M95 17L91 33C103 10 107 14 104 31C116 9 120 15 116 28Q116 33 122 29
          M125 27C146 19 129 11 125 24Q121 40 144 27"
        />
      </g>
      <path
        strokeWidth="2.4"
        d="M76 70C64 90 102 103 115 89C131 71 98 68 104 86C110 100 136 102 154 92M143 89L156 91L150 104"
      />
    </svg>
  );
}

interface Props {
  visits: RamenVisit[];
  onChoose: (ingredient: Ingredient, keyboard: boolean) => void;
  onJump: () => void;
}

function Preview({ visits, part }: { visits: RamenVisit[]; part?: Ingredient }) {
  if (part) {
    const top = visits.reduce((best, visit) => Math.max(best, visit.scores[part] ?? -1), -1);
    const leaders = visits.filter((visit) => visit.scores[part] === top);
    if (leaders.length)
      return (
        <span key={part}>
          <strong>
            Best {part.toLowerCase()} · {top.toFixed(1)}/10
          </strong>
          <br />
          {leaders.length > 1 ? leaders.length + ' bowls tied for first' : leaders[0].place}
        </span>
      );
  }
  return <span>Pick an ingredient to see which bowls came out on top.</span>;
}

export function Counter({ visits, onChoose, onJump }: Props) {
  const host = useRef<HTMLElement>(null);
  const seen = useFirstView(host);
  const turn = useRef<HTMLButtonElement>(null);
  const opener = useRef<{ button: HTMLButtonElement; keyboard: boolean }>(null);
  const firstPart = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [ingredient, setIngredient] = useState<Ingredient>();
  const [render, setRenderer] = useState<Awaited<ReturnType<typeof mountBowl>>>();
  const shops = new Set(visits.map((v) => v.googlePlaceId ?? v.address ?? v.place + v.city)).size;

  useEffect(() => {
    if (!seen) return;
    const controller = new AbortController();
    const bowl = host.current!;
    const button = turn.current!;
    import('./hero-scene')
      .then(({ mountBowl }) => mountBowl(bowl, button, controller.signal))
      .then((update) => {
        if (!controller.signal.aborted) setRenderer(() => update);
      })
      .catch(() => {
        if (!controller.signal.aborted) bowl.dataset.ready = 'frames';
      });
    return () => controller.abort();
  }, [seen]);
  useEffect(() => {
    render?.(open, paused, ingredient);
  }, [render, open, paused, ingredient]);

  // Focus once React removes inert, before a quick selection can take focus elsewhere.
  useLayoutEffect(() => {
    if (open && opener.current?.keyboard) firstPart.current?.focus();
  }, [open]);

  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    setIngredient(undefined);
    if (!open) opener.current = { button: event.currentTarget, keyboard: event.detail === 0 };
    setOpen(!open);
  }
  return (
    <header
      className="counter"
      data-open={open}
      data-paused={paused}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        setOpen(false);
        setIngredient(undefined);
        opener.current?.button.focus();
      }}
    >
      <div className="intro">
        <p className="log">
          <svg width="18" height="16" viewBox="0 0 18 16" fill="currentColor" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M6 1H12V2H14V4H15V10H13V12H11V14H10V15H8V14H7V12H5V10H3V4H4V2H6ZM7 4V5H6V8H7V9H11V8H12V5H11V4Z"
            />
          </svg>
          {visits.length} {visits.length === 1 ? 'bowl' : 'bowls'} at {shops} {shops === 1 ? 'shop' : 'shops'}
        </p>
        <h1>
          Ramen
          <br /> rankings<span aria-hidden="true">.</span>
        </h1>
        <p className="counter-copy">
          <span aria-hidden={open}>
            I score each bowl six ways, from the bite of the noodles to the feel of the shop.
          </span>
          {open && <Preview visits={visits} part={ingredient} />}
        </p>
      </div>
      <div className="counter-actions">
        <Button
          size="lg"
          className="separate"
          onClick={toggle}
          aria-controls="bowl-parts"
          aria-expanded={open}
        >
          {open ? (
            <>
              <RotateCcw />
              Put it back
            </>
          ) : (
            <>
              <Layers />
              Take it apart
            </>
          )}
        </Button>
        <a
          data-slot="button"
          className={buttonVariants({ variant: 'ghost', size: 'lg' })}
          href="#standings"
          onClick={onJump}
        >
          Standings <ArrowDown />
        </a>
      </div>
      <div className="counter-art">
        <ramen-bowl aria-hidden="true" ref={host}>
          <img src="/ramen/bowl.webp" width="1380" height="1200" fetchPriority="high" alt="" />
          <img src="/ramen/ingredients.webp" width="1380" height="1200" fetchPriority="low" alt="" />
        </ramen-bowl>
        <svg className="steam" aria-hidden="true" viewBox="0 0 180 200" fill="none" stroke="currentColor">
          <path d="M44 207 C72 143 8 140 37 83 S37 28 34 5" />
          <path d="M88 207 C53 155 129 118 89 56 Q71 32 91 4" />
          <path d="M125 207 C170 126 92 127 131 37 L141 3" />
        </svg>
        <Button
          ref={turn}
          variant="ghost"
          className="turn"
          onClick={toggle}
          aria-expanded={open}
          aria-label={open ? 'Reassemble the ramen bowl' : 'Take the ramen bowl apart'}
          aria-describedby="spin-help"
          aria-controls="bowl-parts"
        >
          <SpinNote />
        </Button>
        <span id="spin-help" className="sr-only">
          {open
            ? 'Use the ingredient buttons to sort the standings.'
            : render
              ? 'Drag or use left and right arrow keys to spin the bowl. Home returns to the front.'
              : ''}
        </span>
        <div
          id="bowl-parts"
          role="group"
          aria-label="Rank the bowls by ingredient"
          inert={!open}
          aria-hidden={!open}
        >
          {ingredients.map((part) => (
            <Button
              key={part}
              data-part={part}
              variant="ghost"
              ref={part === ingredients[0] ? firstPart : undefined}
              onClick={(event) => onChoose(part, event.detail === 0)}
              onFocus={() => setIngredient(part)}
              onBlur={() => setIngredient(undefined)}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') setIngredient(part);
              }}
              onPointerLeave={(event) => {
                if (!event.currentTarget.matches(':focus-visible')) setIngredient(undefined);
              }}
            >
              <span>{part}</span>
            </Button>
          ))}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="bowl-playback"
          onClick={() => setPaused(!paused)}
          aria-label={paused ? 'Play animation' : 'Pause animation'}
          title={paused ? 'Play animation' : 'Pause animation'}
        >
          {paused ? <Play /> : <Pause />}
        </Button>
      </div>
    </header>
  );
}
