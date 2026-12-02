// The renderer: one canvas, one logical 1280x720 field scaled to the window.
// It paints the space, the planet and its cannon, every foe, bullet, capsule
// and particle, the HUD (score at the top, shields in a corner, wave number),
// and the title, paused and game-over screens. It never changes the world.
import { FIELD, FONT, PALETTE, PLANET, FOES, POWERUP, SHIELDS } from './config.js';
import { POWER_RAPID, POWER_SHIELD, POWER_SPREAD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

/** A heart drawn as two arcs and a triangle, for the shield pips. */
function drawHeart(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-11, -4, -6, -12, 0, -6);
  ctx.bezierCurveTo(6, -12, 11, -4, 0, 5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || FIELD.width;
    const height = canvas.clientHeight || FIELD.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
  }

  function drawBackground(state) {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.spaceTop);
    gradient.addColorStop(1, PALETTE.spaceBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(-40, -40, FIELD.width + 80, FIELD.height + 80);
    // Three soft nebula blobs, fixed in place.
    const nebulae = [
      [220, 130, 260, PALETTE.nebulaA],
      [1060, 560, 300, PALETTE.nebulaB],
      [1020, 120, 200, PALETTE.nebulaC],
    ];
    for (const [x, y, radius, color] of nebulae) {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    for (const star of state.stars) {
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(star.twinkle));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlanet(state) {
    const { x, y, radius } = PLANET;
    const glow = ctx.createRadialGradient(x, y, radius * 0.6, x, y, radius * 2.4);
    glow.addColorStop(0, PALETTE.planetGlow);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius * 2.4, y - radius * 2.4, radius * 4.8, radius * 4.8);
    // The planet itself: a lit disc with a dark side and two slow continents.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.clip();
    ctx.fillStyle = PALETTE.planet;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    const shade = ctx.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.20)');
    shade.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
    ctx.fillStyle = shade;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ctx.fillStyle = PALETTE.planetDark;
    const spin = state.time * 0.12;
    for (let i = 0; i < 3; i += 1) {
      const a = spin + (i * TAU) / 3;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * radius * 0.45, y + Math.sin(a * 1.7) * radius * 0.5, radius * 0.34, radius * 0.2, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.planetLight;
    ctx.beginPath();
    ctx.ellipse(x - radius * 0.3, y - radius * 0.42, radius * 0.3, radius * 0.14, -0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(126, 214, 168, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.stroke();
    // The shield ring, when a shield power-up is held.
    if (state.shieldUp) {
      ctx.strokeStyle = `rgba(126, 214, 168, ${0.5 + 0.3 * Math.sin(state.time * 5)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, radius + 10, 0, TAU);
      ctx.stroke();
    }
    // The orbit ring the cannon rides.
    ctx.strokeStyle = PALETTE.orbitRing;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(x, y, PLANET.orbit, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawCannon(state) {
    const angle = state.cannonAngle;
    const cx = PLANET.x + Math.cos(angle) * PLANET.orbit;
    const cy = PLANET.y + Math.sin(angle) * PLANET.orbit;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = PALETTE.cannon;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.cannonAccent;
    roundRect(ctx, 4, -4, 20, 8, 3);
    ctx.fill();
    ctx.fillStyle = '#2a3040';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawFoe(foe) {
    const spec = FOES[foe.kind];
    ctx.save();
    ctx.translate(foe.x, foe.y);
    ctx.rotate(foe.angle);
    const flash = foe.hitFlash > 0;
    ctx.fillStyle = flash ? '#ffffff' : spec.color;
    ctx.strokeStyle = spec.core;
    ctx.lineWidth = 2;
    if (foe.kind === 'dart') {
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-11, -9);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-11, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (foe.kind === 'splitter') {
      for (let i = 0; i < 3; i += 1) {
        const a = (i * TAU) / 3 + foe.wobblePhase * 0.4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 9, Math.sin(a) * 9, 7, 0, TAU);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, TAU);
      ctx.fillStyle = spec.core;
      ctx.fill();
    } else {
      // Ember and bulwark: spiked discs, the bulwark with an armour ring.
      ctx.beginPath();
      const spikes = foe.kind === 'bulwark' ? 8 : 6;
      for (let i = 0; i < spikes * 2; i += 1) {
        const a = (i * Math.PI) / spikes + foe.wobblePhase * 0.3;
        const r = i % 2 === 0 ? foe.radius : foe.radius * 0.72;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (foe.kind === 'bulwark') {
        ctx.beginPath();
        ctx.arc(0, 0, foe.radius * 0.55, 0, TAU);
        ctx.fillStyle = spec.core;
        ctx.fill();
      }
    }
    ctx.restore();
    // Hit points above a hurt foe.
    if (foe.maxHp > 1 && foe.hp < foe.maxHp) {
      const width = foe.radius * 2;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(foe.x - width / 2, foe.y - foe.radius - 12, width, 5);
      ctx.fillStyle = spec.core;
      ctx.fillRect(foe.x - width / 2, foe.y - foe.radius - 12, width * (foe.hp / foe.maxHp), 5);
    }
  }

  function drawCapsule(capsule) {
    const bob = Math.sin(capsule.spin) * 2;
    const pulse = 0.7 + 0.3 * Math.sin(capsule.spin * 2);
    ctx.save();
    ctx.translate(capsule.x, capsule.y + bob);
    ctx.globalAlpha = Math.min(1, capsule.life);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, capsule.radius * 2);
    glow.addColorStop(0, `rgba(126, 214, 168, ${0.5 * pulse})`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-capsule.radius * 2, -capsule.radius * 2, capsule.radius * 4, capsule.radius * 4);
    ctx.rotate(capsule.spin * 0.4);
    ctx.fillStyle = '#0e2b1e';
    ctx.strokeStyle = '#7ed6a8';
    ctx.lineWidth = 2;
    roundRect(ctx, -11, -11, 22, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7ed6a8';
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glyph = capsule.kind === POWER_SPREAD ? '✦' : capsule.kind === POWER_RAPID ? '»' : '◈';
    ctx.fillText(glyph, 0, 1);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawFx(state) {
    for (const ring of state.rings) {
      ctx.globalAlpha = Math.max(0, ring.life / ring.maxLife);
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, TAU);
      ctx.stroke();
    }
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 16px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of state.floats) {
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.6);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state, screen, best) {
    // Top bar: score dead centre, shields top-left, wave top-right.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 0, 0, FIELD.width, 64, 0);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 64, FIELD.width, 2);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('SHIELDS', 24, 22);
    for (let i = 0; i < SHIELDS; i += 1) {
      const lit = i < state.shields;
      drawHeart(ctx, 34 + i * 30, 46, 15, lit ? '#ff5d7a' : 'rgba(255, 93, 122, 0.22)');
    }
    if (state.shieldUp) {
      ctx.fillStyle = '#7ed6a8';
      ctx.font = 'bold 13px ' + FONT;
      ctx.fillText('SHIELD UP', 130, 46);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('S C O R E', FIELD.width / 2, 20);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 30px ' + FONT;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 44);

    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('WAVE', FIELD.width - 24, 22);
    ctx.fillStyle = state.wave === 0 ? PALETTE.muted : PALETTE.text;
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText(state.wave === 0 ? '–' : String(state.wave), FIELD.width - 24, 44);

    // Combo meter under the score, and the active power-up timers at the bottom.
    if (screen === SCREEN_PLAY && state.combo >= 3) {
      const width = 160;
      const fraction = Math.max(0, state.comboTimer / 2.5);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      roundRect(ctx, FIELD.width / 2 - width / 2, 70, width, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#7ed6a8';
      roundRect(ctx, FIELD.width / 2 - width / 2, 70, width * fraction, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#7ed6a8';
      ctx.font = 'bold 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2, 92);
    }
    const timers = [];
    if (state.spreadTimer > 0) timers.push(`SPREAD ${Math.ceil(state.spreadTimer)}s`);
    if (state.rapidTimer > 0) timers.push(`RAPID ${Math.ceil(state.rapidTimer)}s`);
    if (screen === SCREEN_PLAY && timers.length > 0) {
      ctx.fillStyle = PALETTE.panel;
      roundRect(ctx, FIELD.width / 2 - 110, FIELD.height - 34, 220, 26, 13);
      ctx.fill();
      ctx.fillStyle = '#7ed6a8';
      ctx.font = 'bold 14px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(timers.join('   •   '), FIELD.width / 2, FIELD.height - 20);
    }
    if (screen === SCREEN_PLAY) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '12px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText('Mouse aim • Click / Space fire • P pause • M mute', 16, FIELD.height - 14);
      ctx.textAlign = 'right';
      ctx.fillText(`BEST ${Math.max(best, state.score)}`, FIELD.width - 16, FIELD.height - 14);
    }
  }

  function drawBanner(state) {
    if (state.bannerTimer <= 0 || !state.banner) return;
    const alpha = Math.min(1, state.bannerTimer * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 54px ' + FONT;
    ctx.shadowColor = 'rgba(255, 210, 61, 0.7)';
    ctx.shadowBlur = 26;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(state.banner, FIELD.width / 2, 190);
    ctx.restore();
  }

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const width = 640;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, width, height, 18);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, width, height, 18);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent;
    ctx.font = 'bold 44px ' + FONT;
    ctx.fillText(title, FIELD.width / 2, y + 58);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '19px ' + FONT;
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, y + 116 + i * 34);
    });
  }

  function drawTitle(state, best) {
    overlayPanel('SENJA ORBIT', [
      'Defend the last green planet at dusk.',
      'Aim with the mouse, fire with click or Space.',
      'Shoot the ✦ capsules to claim power-ups.',
      'Kills near the planet pay a CLOSE CALL bonus.',
      best > 0 ? `Best score: ${best}` : 'No score yet — be the first to hold the orbit.',
      'CLICK OR PRESS SPACE TO START',
    ], '#7ed6a8');
  }

  function drawPaused() {
    overlayPanel('PAUSED', ['The orbit waits for you.', 'Press P or click to carry on.'], PALETTE.muted);
  }

  function drawOver(state, best) {
    overlayPanel('GAME OVER', [
      `FINAL SCORE  ${state.score}`,
      `Wave reached ${state.wave}  •  ${state.kills} foes down  •  Best combo x${state.bestCombo}`,
      best > 0 ? `Best score: ${best}` : '',
      'PRESS R OR CLICK TO FLY AGAIN',
    ].filter((line) => line !== ''), '#ff5d7a');
  }

  return {
    draw(state, screen, best) {
      fit();
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      ctx.save();
      if (state.shake > 0) {
        const magnitude = state.shake * 14;
        ctx.translate((Math.random() - 0.5) * magnitude, (Math.random() - 0.5) * magnitude);
      }
      drawBackground(state);
      drawPlanet(state);
      drawCannon(state);
      for (const capsule of state.capsules) drawCapsule(capsule);
      for (const foe of state.foes) drawFoe(foe);
      ctx.fillStyle = PALETTE.bullet;
      ctx.shadowColor = '#ffe9a8';
      ctx.shadowBlur = 8;
      for (const bullet of state.bullets) {
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, TAU);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      drawFx(state);
      ctx.restore();
      if (state.flash > 0) {
        ctx.fillStyle = `rgba(255, 60, 60, ${state.flash * 0.45})`;
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      }
      drawHud(state, screen, best);
      drawBanner(state);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(state, best);
    },
  };
}
