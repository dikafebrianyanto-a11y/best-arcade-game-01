// The screenshot scenes behind ?shot=title|play|surge|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by an autopilot that aims the cannon at the foe nearest the planet and
// fires without pause — so the frame is what a short game really looks like,
// and the same seed always gives the same frame. The end scene's pilot is
// deliberately bad (it chases the farthest foe and fires half the time), so
// the planet is overrun the way a hurried player's is.
import { FIELD, PLANET, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 35;
const SURGE_SECONDS = 58;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** The foe closest to the planet: the one the pilot must kill first. */
function nearestFoe(state) {
  let best = null;
  let bestDist = Infinity;
  for (const foe of state.foes) {
    const dist = Math.hypot(foe.x - PLANET.x, foe.y - PLANET.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = foe;
    }
  }
  return best;
}

/** The foe farthest from the planet: the one the losing pilot chases. */
function farthestFoe(state) {
  let best = null;
  let bestDist = -Infinity;
  for (const foe of state.foes) {
    const dist = Math.hypot(foe.x - PLANET.x, foe.y - PLANET.y);
    if (dist > bestDist) {
      bestDist = dist;
      best = foe;
    }
  }
  return best;
}

/** Where the pilot wants the cannon to point this step. */
function pilotAim(state, mode) {
  const foe = mode === 'bad' ? farthestFoe(state) : nearestFoe(state);
  if (!foe) return { x: FIELD.width / 2, y: 60, mouseSeen: true };
  // Lead the shot a little: aim where the foe will be when the bullet arrives.
  const dist = Math.hypot(foe.x - PLANET.x, foe.y - PLANET.y);
  const flight = dist / 640;
  const inward = Math.atan2(PLANET.y - foe.y, PLANET.x - foe.x);
  let x = foe.x + Math.cos(inward) * foe.speed * flight;
  let y = foe.y + Math.sin(inward) * foe.speed * flight;
  if (mode === 'casual') {
    // A casual player's aim wanders off the mark, so foes pile up on screen.
    const side = inward + Math.PI / 2;
    x += Math.cos(side) * 10;
    y += Math.sin(side) * 10;
  }
  return { x, y, mouseSeen: true };
}

/** Play forward `seconds` of game, piloted, and stop early on game over. */
function playForward(world, seconds, mode) {
  for (let t = 0; t < seconds; t += STEP) {
    let firing = true;
    if (mode === 'bad') firing = Math.floor(t / SAMPLE) % 2 === 0;
    else if (mode === 'casual') firing = t % 1.1 < 0.9;
    const events = world.step(STEP, 0, firing, pilotAim(world.state, mode), false);
    if (events & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene (title, play, surge or end; any other name is
 * title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'surge' && name !== 'end') {
    for (let t = 0; t < TITLE_SECONDS; t += STEP) {
      world.step(STEP, 0, false, null, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    playForward(world, END_LIMIT_SECONDS, 'bad');
    // The death's own floating text must not ghost through the panel.
    world.state.floats.length = 0;
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  if (name === 'surge') {
    playForward(world, SURGE_SECONDS, 'good');
    // Stage the power-up moment: a spread shot is running and a capsule is
    // drifting in to be claimed, as a real game looks mid-wave.
    world.state.spreadTimer = 9;
    world.state.capsules.push({
      kind: 'spread',
      x: PLANET.x + 190,
      y: PLANET.y - 150,
      radius: 13,
      life: 8,
      spin: 0.6,
    });
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  playForward(world, PLAY_SECONDS, 'casual');
  return { screen: SCREEN_PLAY, best: world.state.score };
}
