// player.js: a cancellable word-by-word timer. One per canopy instance.

export const MIN_SPEED = 80;
export const MAX_SPEED = 5000;
export const clampSpeed = (ms) => Math.min(MAX_SPEED, Math.max(MIN_SPEED, Number(ms) || 250));

/** onTick returns false when there is nothing left to play. */
export function createPlayer({ onTick, onStop, speed = 250 }) {
  let timer = 0;
  let playing = false;
  let ms = clampSpeed(speed);
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!playing) return;
      if (onTick() === false) stop(true); else arm();
    }, ms);
  };
  function stop(ended) {
    clearTimeout(timer);
    if (!playing) return;
    playing = false;
    onStop && onStop(!!ended);
  }
  return {
    get playing() { return playing; },
    get speed() { return ms; },
    start() { if (playing) return false; playing = true; arm(); return true; },
    stop,
    setSpeed(v) { ms = clampSpeed(v); if (playing) arm(); return ms; },
    destroy() { playing = false; clearTimeout(timer); },
  };
}
