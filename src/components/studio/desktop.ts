// The desktop is plain HTML. The 3D case can fail to load without breaking the shortcuts or the game.
export function connectDesktop(host: HTMLElement, signal: AbortSignal) {
  const button = host.querySelector<HTMLButtonElement>('[data-start]')!;
  const desktop = host.querySelector<HTMLElement>('#desktop')!;
  const close = host.querySelector<HTMLButtonElement>('[data-close]')!;
  const system = host.querySelector<HTMLElement>('[data-system]')!;
  const apps = host.querySelector<HTMLElement>('.desktop-apps')!;
  const arcade = host.querySelector<HTMLButtonElement>('[data-arcade]')!;
  const game = host.querySelector<HTMLElement>('[data-game]')!;
  const tiles = Array.from(game.querySelectorAll<HTMLButtonElement>('[data-tile]'));
  const result = host.querySelector<HTMLElement>('.result')!;
  const retry = host.querySelector<HTMLButtonElement>('[data-retry]')!;
  const opts = { signal };
  let down = 0, dragged = false;
  let first: HTMLButtonElement | null;
  let moves = 0, pairs = 0, timer = 0;

  function show(open: boolean, keyboard: boolean) {
    const immediate = keyboard || !host.dataset.scene || matchMedia('(prefers-reduced-motion: reduce)').matches;
    host.toggleAttribute('data-instant', immediate);
    host.toggleAttribute('data-open', open);
    desktop.inert = !open;
    button.inert = open;
    button.setAttribute('aria-expanded', String(open));
    host.dispatchEvent(new CustomEvent('desk:view', { detail: immediate }));
    // The camera controls opacity only. Escape works immediately, even on a slow frame.
    (open ? close : button).focus({ preventScroll: true });
  }
  function back(keyboard: boolean) {
    if (!apps.hidden) return show(false, keyboard);
    clearTimeout(timer);
    apps.hidden = false;
    game.hidden = result.hidden = true;
    close.firstElementChild!.textContent = 'Close';
    close.lastElementChild!.removeAttribute('hidden');
    system.textContent = 'MK OS';
    arcade.focus({ preventScroll: true });
  }

  button.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    down = event.clientX;
    dragged = false;
  }, opts);
  button.addEventListener('pointermove', event => {
    if (button.hasPointerCapture(event.pointerId) && Math.abs(event.clientX - down) > 5) dragged = true;
  }, opts);
  button.addEventListener('click', event => {
    if (event.detail && dragged) return;
    show(true, event.detail === 0);
  }, opts);
  close.addEventListener('click', event => back(!event.detail), opts);
  host.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !desktop.inert) {
      event.preventDefault();
      back(true);
    }
  }, opts);
  apps.querySelector('[href="#film"]')?.addEventListener('click', () => show(false, true), opts);

  // Each pair consists of two real buttons. Shuffle DOM order so tab and reading order match the board.
  function conceal(tile: HTMLButtonElement) {
    tile.removeAttribute('data-up');
    tile.removeAttribute('aria-disabled');
    tile.setAttribute('aria-label', `Card ${tiles.indexOf(tile) + 1}, face down`);
  }
  function start() {
    clearTimeout(timer);
    timer = moves = pairs = 0;
    first = null;
    close.firstElementChild!.textContent = 'Back';
    close.lastElementChild!.setAttribute('hidden', '');
    system.textContent = 'Match pairs';
    apps.hidden = result.hidden = true;
    game.hidden = false;
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    }
    for (const tile of tiles) { conceal(tile); game.append(tile); }
    tiles[0].focus({ preventScroll: true });
  }
  function flip(tile: HTMLButtonElement) {
    if (timer || tile.hasAttribute('data-up')) return;
    tile.setAttribute('data-up', '');
    tile.setAttribute('aria-disabled', 'true');
    tile.setAttribute('aria-label', `Card ${tiles.indexOf(tile) + 1}, ${tile.dataset.tile}`);
    if (!first) { first = tile; return; }
    const other = first;
    first = null;
    moves++;
    system.textContent = moves === 1 ? '1 move' : `${moves} moves`;
    if (tile.dataset.tile !== other.dataset.tile) {
      timer = window.setTimeout(() => { conceal(tile); conceal(other); timer = 0; }, 850);
    } else if (++pairs === tiles.length / 2) {
      timer = window.setTimeout(() => {
        timer = 0;
        game.hidden = true;
        result.hidden = false;
        system.textContent = 'Memory OK';
        result.querySelector('span')!.textContent = `All pairs in ${moves} moves!`;
        if (host.contains(document.activeElement) || document.activeElement === document.body) retry.focus({ preventScroll: true });
      }, 450);
    }
  }
  tiles.forEach(tile => tile.addEventListener('click', () => flip(tile), opts));
  arcade.addEventListener('click', start, opts);
  retry.addEventListener('click', start, opts);
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });

  const dataSaver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (!dataSaver) {
    void import('./stage').then(({ mountStage }) => {
      if (!signal.aborted) return mountStage(host, signal);
    }).catch(() => { /* Keep the server-rendered desk. */ });
  }
}
