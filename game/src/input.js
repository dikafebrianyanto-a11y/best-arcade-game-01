// Mouse and keyboard, read fresh every frame. The cannon aims at the mouse
// when the mouse has moved, and the arrow keys (or A/D) swing it instead;
// Space or a held mouse button fires. One-shot actions (confirm, pause,
// restart, mute) are taken once per press through takeActions().
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas) {
  let aimX = FIELD.width / 2;
  let aimY = 40;
  let mouseSeen = false;
  let firing = false;
  let turn = 0;
  let queued = 0;
  const held = new Set();

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(event);
    aimX = point.x;
    aimY = point.y;
    mouseSeen = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = canvasPoint(event);
    aimX = point.x;
    aimY = point.y;
    mouseSeen = true;
    firing = true;
    queued |= ACTION_CONFIRM;
    event.preventDefault();
  });
  window.addEventListener('pointerup', () => {
    firing = false;
  });
  window.addEventListener('blur', () => {
    firing = false;
    held.clear();
    turn = 0;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key === ' ' || key === 'ArrowUp' || key === 'ArrowDown') event.preventDefault();
    if (key === ' ') {
      firing = true;
      queued |= ACTION_CONFIRM;
    } else if (key === 'Enter') queued |= ACTION_CONFIRM;
    else if (key === 'p' || key === 'P' || key === 'Escape') queued |= ACTION_PAUSE;
    else if (key === 'r' || key === 'R') queued |= ACTION_RESTART;
    else if (key === 'm' || key === 'M') queued |= ACTION_MUTE;
    else if (key === 'ArrowLeft' || key === 'a' || key === 'A') held.add('left');
    else if (key === 'ArrowRight' || key === 'd' || key === 'D') held.add('right');
    turn = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key;
    if (key === ' ') firing = false;
    else if (key === 'ArrowLeft' || key === 'a' || key === 'A') held.delete('left');
    else if (key === 'ArrowRight' || key === 'd' || key === 'D') held.delete('right');
    turn = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
  });

  return {
    /** Where the cannon should point, in field coordinates. */
    aim() {
      return { x: aimX, y: aimY, mouseSeen };
    },
    /** -1, 0 or 1 from the turn keys. */
    turnDirection() {
      return turn;
    },
    isFiring() {
      return firing;
    },
    /** One-shot actions queued since the last call; the queue clears. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
  };
}
