// The world: everything that moves and everything that scores. A planet sits
// at the centre of the field with three shields; foes spawn at the edges and
// drift in to hit it, and the cannon rides an orbit ring around the planet
// and shoots them down. Kills chain a combo, kills close to the planet pay a
// close-call bonus, and cleared waves pay a bonus and open the next, harder
// wave. The world never touches the canvas: render.js paints `state`.
import {
  CANNON,
  COMBO,
  FIELD,
  FOES,
  FOE_UNLOCK,
  FOE_WEIGHT,
  PARTICLES,
  PLANET,
  POWERUP,
  SHIELDS,
  STEP,
  WAVE,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE = 4;
export const EVENT_POWERUP = 8;

export const POWER_SPREAD = 'spread';
export const POWER_RAPID = 'rapid';
export const POWER_SHIELD = 'shield';

const TAU = Math.PI * 2;

/** Angle from the planet centre to a point, for cannon aim. */
export function angleTo(x, y) {
  return Math.atan2(y - PLANET.y, x - PLANET.x);
}

/** Shortest signed turn from `from` to `to`, in (-PI, PI]. */
export function turnToward(from, to, maxStep) {
  let diff = to - from;
  while (diff > Math.PI) diff -= TAU;
  while (diff <= -Math.PI) diff += TAU;
  if (diff > maxStep) return from + maxStep;
  if (diff < -maxStep) return from - maxStep;
  return from + diff;
}

export function createWorld(random) {
  const state = {
    time: 0,
    score: 0,
    shields: SHIELDS,
    wave: 0,
    kills: 0,
    bestCombo: 0,
    combo: 0,
    comboTimer: 0,
    /** Seconds until the next foe spawns; 0 while a wave is being announced. */
    spawnTimer: 0,
    /** Foes still to spawn in the current wave. */
    toSpawn: 0,
    /** Seconds left of the between-wave lull (0 while a wave runs). */
    lull: 0,
    banner: '',
    bannerTimer: 0,
    cannonAngle: -Math.PI / 2,
    fireTimer: 0,
    spreadTimer: 0,
    rapidTimer: 0,
    shieldUp: false,
    shake: 0,
    flash: 0,
    foes: [],
    bullets: [],
    capsules: [],
    particles: [],
    rings: [],
    floats: [],
    stars: [],
  };

  function seedStars() {
    state.stars = [];
    for (let i = 0; i < 130; i += 1) {
      state.stars.push({
        x: random.range(0, FIELD.width),
        y: random.range(0, FIELD.height),
        radius: random.range(0.6, 2.1),
        twinkle: random.range(0, TAU),
        speed: random.range(0.4, 1.6),
      });
    }
  }

  /** Events raised off the main step path (a collected capsule): folded into the next step's return. */
  let pendingEvents = 0;

  /** Where a foe enters: a random point just outside one of the four edges. */
  function spawnPoint() {
    const edge = random.int(0, 3);
    const margin = 30;
    if (edge === 0) return { x: random.range(0, FIELD.width), y: -margin };
    if (edge === 1) return { x: FIELD.width + margin, y: random.range(0, FIELD.height) };
    if (edge === 2) return { x: random.range(0, FIELD.width), y: FIELD.height + margin };
    return { x: -margin, y: random.range(0, FIELD.height) };
  }

  function pickKind() {
    const unlocked = Object.keys(FOES).filter((kind) => FOE_UNLOCK[kind] <= state.wave);
    let total = 0;
    for (const kind of unlocked) total += FOE_WEIGHT[kind];
    let roll = random.next() * total;
    for (const kind of unlocked) {
      roll -= FOE_WEIGHT[kind];
      if (roll <= 0) return kind;
    }
    return 'ember';
  }

  function spawnFoe() {
    const kind = pickKind();
    const spec = FOES[kind];
    const point = spawnPoint();
    const inward = Math.atan2(PLANET.y - point.y, PLANET.x - point.x);
    state.foes.push({
      kind,
      x: point.x,
      y: point.y,
      radius: spec.radius,
      hp: spec.hp,
      maxHp: spec.hp,
      speed: spec.speed * WAVE.speed(state.wave) * random.range(0.9, 1.15),
      /** A slow sideways wobble so the approach is not a straight line. */
      wobble: random.range(0.2, 0.7),
      wobblePhase: random.range(0, TAU),
      angle: inward,
      hitFlash: 0,
    });
    state.toSpawn -= 1;
  }

  function startWave() {
    state.wave += 1;
    state.toSpawn = WAVE.count(state.wave);
    state.spawnTimer = 0.4;
    state.lull = 0;
    state.banner = `WAVE ${state.wave}`;
    state.bannerTimer = 2.2;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length >= PARTICLES.max) return;
      const angle = random.range(0, TAU);
      const velocity = random.range(speed * 0.3, speed);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: random.range(0.3, PARTICLES.sparkLife),
        maxLife: PARTICLES.sparkLife,
        radius: random.range(1.5, 3.5),
        color,
      });
    }
  }

  function ring(x, y, color) {
    state.rings.push({ x, y, radius: 6, life: PARTICLES.ringLife, maxLife: PARTICLES.ringLife, color });
  }

  function floatText(x, y, text, color) {
    // Keep the text on the field: a kill at the edge must stay readable.
    const clampedX = Math.max(70, Math.min(FIELD.width - 70, x));
    // Stack a new line above any text already floating at the same spot, so
    // two kills in one place never print over each other.
    let stackedY = y;
    for (const other of state.floats) {
      if (Math.abs(other.x - clampedX) < 70 && Math.abs(other.y - stackedY) < 22) stackedY -= 22;
    }
    state.floats.push({ x: clampedX, y: stackedY, text, color, life: 1.1, maxLife: 1.1 });
  }

  /** Points for a kill: base score, combo multiplier, and the close-call bonus. */
  function awardKill(foe) {
    state.kills += 1;
    state.combo += 1;
    state.comboTimer = COMBO.window;
    if (state.combo > state.bestCombo) state.bestCombo = state.combo;
    const multiplier = 1 + Math.min(state.combo - 1, 10) * COMBO.perKill;
    let points = Math.round(FOES[foe.kind].score * multiplier);
    const dist = Math.hypot(foe.x - PLANET.x, foe.y - PLANET.y);
    const close = dist < PLANET.closeRadius;
    if (close) points = Math.round(points * 1.5);
    state.score += points;
    floatText(foe.x, foe.y - 14, `+${points}`, close ? '#ffd23d' : '#f2f5ff');
    if (close) floatText(foe.x, foe.y + 16, 'CLOSE CALL!', '#ffd23d');
    else if (state.combo >= 5) floatText(foe.x, foe.y + 16, `COMBO x${state.combo}`, '#7ed6a8');
    return points;
  }

  function dropCapsule(x, y) {
    const kind = random.pick([POWER_SPREAD, POWER_RAPID, POWER_SHIELD]);
    state.capsules.push({ kind, x, y, radius: POWERUP.radius, life: POWERUP.lifetime, spin: 0 });
  }

  function killFoe(index, byBullet) {
    const foe = state.foes[index];
    burst(foe.x, foe.y, FOES[foe.kind].core, foe.kind === 'bulwark' ? 26 : 14, 260);
    ring(foe.x, foe.y, FOES[foe.kind].color);
    if (byBullet) awardKill(foe);
    if (foe.kind === 'splitter') {
      for (let i = 0; i < 2; i += 1) {
        const angle = random.range(0, TAU);
        state.foes.push({
          kind: 'ember',
          x: foe.x + Math.cos(angle) * 18,
          y: foe.y + Math.sin(angle) * 18,
          radius: FOES.ember.radius,
          hp: 1,
          maxHp: 1,
          speed: FOES.ember.speed * WAVE.speed(state.wave) * 1.2,
          wobble: 0.5,
          wobblePhase: random.range(0, TAU),
          angle: Math.atan2(PLANET.y - foe.y, PLANET.x - foe.x),
          hitFlash: 0,
        });
      }
    }
    if (byBullet && random.chance(POWERUP.dropChance)) dropCapsule(foe.x, foe.y);
    state.foes.splice(index, 1);
  }

  function planetStruck(foe, index) {
    burst(foe.x, foe.y, '#ff5d5d', 22, 300);
    ring(PLANET.x, PLANET.y, '#ff5d5d');
    state.foes.splice(index, 1);
    if (state.shieldUp) {
      state.shieldUp = false;
      floatText(PLANET.x, PLANET.y - PLANET.radius - 18, 'SHIELD ABSORBED IT!', '#7ed6a8');
      state.flash = 0.25;
      return 0;
    }
    state.shields -= 1;
    state.shake = 0.5;
    state.flash = 0.4;
    state.combo = 0;
    state.comboTimer = 0;
    floatText(PLANET.x, PLANET.y - PLANET.radius - 18, 'PLANET HIT!', '#ff5d5d');
    return state.shields <= 0 ? EVENT_OVER : EVENT_HIT;
  }

  function fireBullet() {
    const tipX = PLANET.x + Math.cos(state.cannonAngle) * (PLANET.orbit + 16);
    const tipY = PLANET.y + Math.sin(state.cannonAngle) * (PLANET.orbit + 16);
    const spread = state.spreadTimer > 0 ? [-0.16, 0, 0.16] : [0];
    for (const offset of spread) {
      const angle = state.cannonAngle + offset;
      state.bullets.push({
        x: tipX,
        y: tipY,
        vx: Math.cos(angle) * CANNON.bulletSpeed,
        vy: Math.sin(angle) * CANNON.bulletSpeed,
        radius: CANNON.bulletRadius,
        life: 1.6,
      });
    }
    state.fireTimer = state.rapidTimer > 0 ? CANNON.fireInterval / 2 : CANNON.fireInterval;
  }

  function stepFoes(dt, harmless) {
    for (let i = state.foes.length - 1; i >= 0; i -= 1) {
      const foe = state.foes[i];
      foe.wobblePhase += dt * 2;
      const inward = Math.atan2(PLANET.y - foe.y, PLANET.x - foe.x);
      const side = inward + Math.PI / 2;
      const sway = Math.sin(foe.wobblePhase) * foe.wobble * 26;
      foe.x += (Math.cos(inward) * foe.speed + Math.cos(side) * sway) * dt;
      foe.y += (Math.sin(inward) * foe.speed + Math.sin(side) * sway) * dt;
      foe.angle = inward;
      if (foe.hitFlash > 0) foe.hitFlash -= dt;
      const dist = Math.hypot(foe.x - PLANET.x, foe.y - PLANET.y);
      if (dist < PLANET.radius + foe.radius * 0.6) {
        // On the title screen foes just dissolve against the planet: the
        // drift is scenery, and no shield is ever spent there.
        if (harmless) {
          burst(foe.x, foe.y, FOES[foe.kind].core, 6, 120);
          state.foes.splice(i, 1);
          continue;
        }
        const event = planetStruck(foe, i);
        if (event) return event;
      }
    }
    return 0;
  }

  function stepBullets(dt) {
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.bullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < -20 || bullet.x > FIELD.width + 20 || bullet.y < -20 || bullet.y > FIELD.height + 20) {
        state.bullets.splice(i, 1);
        continue;
      }
      for (let j = state.foes.length - 1; j >= 0; j -= 1) {
        const foe = state.foes[j];
        const dx = bullet.x - foe.x;
        const dy = bullet.y - foe.y;
        const reach = bullet.radius + foe.radius;
        if (dx * dx + dy * dy < reach * reach) {
          state.bullets.splice(i, 1);
          foe.hp -= 1;
          foe.hitFlash = 0.09;
          burst(bullet.x, bullet.y, '#ffe9a8', 4, 140);
          if (foe.hp <= 0) killFoe(j, true);
          break;
        }
      }
    }
    // Capsules are shot to collect: a bullet that touches one claims it.
    for (let i = state.capsules.length - 1; i >= 0; i -= 1) {
      const capsule = state.capsules[i];
      for (let j = state.bullets.length - 1; j >= 0; j -= 1) {
        const bullet = state.bullets[j];
        const dx = bullet.x - capsule.x;
        const dy = bullet.y - capsule.y;
        const reach = bullet.radius + capsule.radius + 4;
        if (dx * dx + dy * dy < reach * reach) {
          state.bullets.splice(j, 1);
          collectCapsule(i);
          break;
        }
      }
    }
  }

  function collectCapsule(index) {
    const capsule = state.capsules[index];
    state.capsules.splice(index, 1);
    pendingEvents |= EVENT_POWERUP;
    burst(capsule.x, capsule.y, '#7ed6a8', 16, 200);
    if (capsule.kind === POWER_SPREAD) {
      state.spreadTimer = POWERUP.spreadSeconds;
      floatText(capsule.x, capsule.y - 16, 'SPREAD SHOT!', '#7ed6a8');
    } else if (capsule.kind === POWER_RAPID) {
      state.rapidTimer = POWERUP.rapidSeconds;
      floatText(capsule.x, capsule.y - 16, 'RAPID FIRE!', '#7ed6a8');
    } else {
      state.shieldUp = true;
      floatText(capsule.x, capsule.y - 16, 'SHIELD UP!', '#7ed6a8');
    }
  }

  function stepFx(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.rings.length - 1; i >= 0; i -= 1) {
      const r = state.rings[i];
      r.radius += 260 * dt;
      r.life -= dt;
      if (r.life <= 0) state.rings.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const f = state.floats[i];
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }
    for (let i = state.capsules.length - 1; i >= 0; i -= 1) {
      const c = state.capsules[i];
      c.spin += dt * 3;
      c.life -= dt;
      if (c.life <= 0) state.capsules.splice(i, 1);
    }
    for (const star of state.stars) star.twinkle += dt * star.speed;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.spreadTimer > 0) state.spreadTimer -= dt;
    if (state.rapidTimer > 0) state.rapidTimer -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
  }

  return {
    state,
    reset() {
      state.time = 0;
      state.score = 0;
      state.shields = SHIELDS;
      state.wave = 0;
      state.kills = 0;
      state.bestCombo = 0;
      state.combo = 0;
      state.comboTimer = 0;
      state.spawnTimer = 0;
      state.toSpawn = 0;
      state.lull = 1.2;
      state.banner = 'SENJA ORBIT';
      state.bannerTimer = 1.6;
      state.cannonAngle = -Math.PI / 2;
      state.fireTimer = 0;
      state.spreadTimer = 0;
      state.rapidTimer = 0;
      state.shieldUp = false;
      state.shake = 0;
      state.flash = 0;
      state.foes = [];
      state.bullets = [];
      state.capsules = [];
      state.particles = [];
      state.rings = [];
      state.floats = [];
      seedStars();
    },
    /**
     * Advance the world one fixed step. `steer` is -1, 0 or 1 from the turn
     * keys (or null to aim at the mouse), `firing` whether the cannon shoots,
     * and `attract` whether this is the title screen's background drift.
     * Returns an EVENT_* bitmask.
     */
    step(dt, steer, firing, aim, attract) {
      state.time += dt;
      let events = 0;
      // Aim: the mouse wins when it has moved; the turn keys swing the cannon.
      if (aim && aim.mouseSeen) {
        state.cannonAngle = turnToward(state.cannonAngle, angleTo(aim.x, aim.y), CANNON.turnSpeed * dt * 2.4);
      } else if (steer) {
        state.cannonAngle += steer * CANNON.turnSpeed * dt;
      }
      if (firing && !attract) {
        state.fireTimer -= dt;
        if (state.fireTimer <= 0) fireBullet();
      } else if (state.fireTimer > 0) state.fireTimer -= dt;

      if (attract) {
        // Title drift: foes wander in and the cannon idles, but nothing scores.
        if (state.toSpawn > 0) {
          state.spawnTimer -= dt;
          if (state.spawnTimer <= 0) {
            spawnFoe();
            state.spawnTimer = 0.9;
          }
        } else if (state.foes.length < 5) {
          state.toSpawn = 3;
        }
        stepFoes(dt, true);
        stepBullets(dt);
        stepFx(dt);
        return 0;
      }

      if (state.lull > 0) {
        state.lull -= dt;
        if (state.lull <= 0) startWave();
      } else if (state.toSpawn > 0) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          spawnFoe();
          state.spawnTimer = WAVE.interval(state.wave) * random.range(0.75, 1.25);
        }
      } else if (state.foes.length === 0 && state.capsules.length === 0) {
        const bonus = WAVE.clearBonus(state.wave);
        state.score += bonus;
        floatText(PLANET.x, PLANET.y - PLANET.radius - 34, `WAVE ${state.wave} CLEAR  +${bonus}`, '#ffd23d');
        state.lull = WAVE.lull;
        state.banner = `WAVE ${state.wave} CLEAR`;
        state.bannerTimer = 2.0;
        events |= EVENT_WAVE;
      }

      const hitEvent = stepFoes(dt);
      if (hitEvent) events |= hitEvent;
      stepBullets(dt);
      stepFx(dt);
      events |= pendingEvents;
      pendingEvents = 0;
      if (events & EVENT_OVER) return events;
      return events;
    },
  };
}
