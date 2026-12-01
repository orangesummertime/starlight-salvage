// Everything the player sees, drawn on one canvas: the starfield, the deck,
// the drone and its bolts, each kind of scrap, the particles and score
// popups, the HUD (score at the top, lives in the corner, wave number) and
// the title, pause, wave-banner and game-over screens. Nothing here changes
// the game state; it only paints what the world holds.

import { FIELD, FONT, PALETTE } from './config.js';
import { KIND_HULK, KIND_MITE, KIND_SPINNER, KIND_SURGE } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const STAR_COUNT = 130;
const NEBULA_COUNT = 5;

function drawDroneIcon(ctx, x, y, scale, invulnerable) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = invulnerable > 0 && Math.floor(invulnerable * 10) % 2 === 0 ? 0.35 : 1;
  // Hull: a swept dart with a bright cockpit and twin fins.
  ctx.fillStyle = PALETTE.drone;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(13, 8);
  ctx.lineTo(28, 14);
  ctx.lineTo(13, 16);
  ctx.lineTo(7, 10);
  ctx.lineTo(-7, 10);
  ctx.lineTo(-13, 16);
  ctx.lineTo(-28, 14);
  ctx.lineTo(-13, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.droneTrim;
  ctx.beginPath();
  ctx.arc(0, -6, 5, 0, Math.PI * 2);
  ctx.fill();
  // Engine glow.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(-6, 15);
  ctx.lineTo(0, 24);
  ctx.lineTo(6, 15);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMite(ctx, piece) {
  const cx = piece.x + piece.width / 2;
  const cy = piece.y + piece.height / 2;
  const half = piece.width / 2;
  ctx.fillStyle = PALETTE.mite;
  ctx.beginPath();
  ctx.moveTo(cx, cy + half);
  ctx.lineTo(cx - half, cy - half * 0.7);
  ctx.lineTo(cx + half, cy - half * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd2c7';
  ctx.beginPath();
  ctx.arc(cx, cy - half * 0.1, half * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

function drawSpinner(ctx, piece) {
  const cx = piece.x + piece.width / 2;
  const cy = piece.y + piece.height / 2;
  const half = piece.width / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(piece.phase * 0.9);
  ctx.fillStyle = PALETTE.spinner;
  ctx.beginPath();
  ctx.moveTo(0, -half);
  ctx.lineTo(half, 0);
  ctx.lineTo(0, half);
  ctx.lineTo(-half, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#efe3ff';
  ctx.beginPath();
  ctx.arc(0, 0, half * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHulk(ctx, piece) {
  const cx = piece.x + piece.width / 2;
  const cy = piece.y + piece.height / 2;
  const radius = piece.width / 2;
  ctx.fillStyle = PALETTE.hulk;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  // Health pips: a hulk shows how many hits it has left.
  ctx.fillStyle = '#ffd2dc';
  for (let i = 0; i < piece.hp; i += 1) {
    ctx.beginPath();
    ctx.arc(cx - (piece.hp - 1) * 8 + i * 16, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#7d1226';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();
}

function drawSurgeCell(ctx, piece, time) {
  const cx = piece.x + piece.width / 2;
  const cy = piece.y + piece.height / 2;
  const pulse = 1 + Math.sin(time * 6) * 0.12;
  const radius = (piece.width / 2) * pulse;
  ctx.save();
  ctx.shadowColor = PALETTE.surge;
  ctx.shadowBlur = 18;
  ctx.fillStyle = PALETTE.surge;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fff7d6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.55, cy);
  ctx.lineTo(cx + radius * 0.55, cy);
  ctx.moveTo(cx, cy - radius * 0.55);
  ctx.lineTo(cx, cy + radius * 0.55);
  ctx.stroke();
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const stars = [];
  const nebulae = [];
  const starRandom = createRandom(20261201);
  for (let i = 0; i < STAR_COUNT; i += 1) {
    stars.push({
      x: starRandom() * FIELD.width,
      y: starRandom() * FIELD.height,
      size: 0.6 + starRandom() * 1.8,
      twinkle: starRandom() * Math.PI * 2,
      speed: 12 + starRandom() * 30,
    });
  }
  for (let i = 0; i < NEBULA_COUNT; i += 1) {
    nebulae.push({
      x: starRandom() * FIELD.width,
      y: starRandom() * FIELD.height * 0.7,
      radius: 140 + starRandom() * 180,
      colour: i % 2 === 0 ? PALETTE.nebulaA : PALETTE.nebulaB,
    });
  }

  function fitCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    return dpr;
  }

  function drawBackground(state, time) {
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of nebulae) {
      const gradient = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
      gradient.addColorStop(0, nebula.colour);
      gradient.addColorStop(1, 'rgba(10, 14, 26, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
    for (const star of stars) {
      const y = (star.y + time * star.speed) % FIELD.height;
      ctx.globalAlpha = 0.45 + 0.35 * Math.sin(time * 2 + star.twinkle);
      ctx.fillStyle = PALETTE.star;
      ctx.fillRect(star.x, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
    // The deck: a hazard-striped floor the scrap must never reach.
    ctx.fillStyle = PALETTE.deck;
    ctx.fillRect(0, FIELD.deckY, FIELD.width, FIELD.height - FIELD.deckY);
    ctx.fillStyle = PALETTE.deckStripe;
    for (let x = 0; x < FIELD.width; x += 48) {
      ctx.save();
      ctx.translate(x, FIELD.deckY);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(24, 0);
      ctx.lineTo(12, 7);
      ctx.lineTo(-12, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHud(state, best) {
    // Score, big and centred at the top.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 40px ${FONT}`;
    ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, FIELD.width / 2, 14);
    // Combo meter under the score, when a chain is running.
    if (state.multiplier > 1 || state.combo > 0) {
      ctx.font = `700 20px ${FONT}`;
      ctx.fillStyle = state.multiplier >= 3 ? PALETTE.surge : PALETTE.good;
      ctx.fillText(`COMBO x${state.multiplier}  (${state.combo} CHAIN)`, FIELD.width / 2, 60);
      const barWidth = 180;
      const filled = Math.min(1, (state.combo % 4) / 4);
      ctx.fillStyle = '#2a3350';
      ctx.fillRect(FIELD.width / 2 - barWidth / 2, 88, barWidth, 6);
      ctx.fillStyle = PALETTE.good;
      ctx.fillRect(FIELD.width / 2 - barWidth / 2, 88, barWidth * filled, 6);
    }
    // Lives, counted in the top-left corner.
    ctx.textAlign = 'left';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('LIVES', 20, 20);
    for (let i = 0; i < state.lives; i += 1) {
      drawDroneIcon(ctx, 88 + i * 34, 30, 0.55, 0);
    }
    if (state.drone.surgeTimer > 0) {
      ctx.fillStyle = PALETTE.surge;
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText(`SURGE FIRE ${state.drone.surgeTimer.toFixed(1)}s`, 20, 52);
    }
    // Wave number, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 28px ${FONT}`;
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width - 20, 16);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText(`BEST ${best}`, FIELD.width - 20, 50);
  }

  function drawEntities(state, time) {
    for (const bolt of state.bolts) {
      if (!bolt.active) continue;
      ctx.fillStyle = PALETTE.bolt;
      ctx.shadowColor = PALETTE.bolt;
      ctx.shadowBlur = 10;
      ctx.fillRect(bolt.x, bolt.y, bolt.width, bolt.height);
      ctx.shadowBlur = 0;
    }
    for (const piece of state.scrap) {
      if (!piece.active) continue;
      if (piece.kind === KIND_MITE) drawMite(ctx, piece);
      else if (piece.kind === KIND_SPINNER) drawSpinner(ctx, piece);
      else if (piece.kind === KIND_HULK) drawHulk(ctx, piece);
      else if (piece.kind === KIND_SURGE) drawSurgeCell(ctx, piece, time);
    }
    drawDroneIcon(ctx, state.drone.x + state.drone.width / 2, state.drone.y + state.drone.height / 2, 1, state.drone.invulnerable);
    for (const particle of state.particles) {
      if (!particle.active) continue;
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const popupItem of state.popups) {
      if (!popupItem.active) continue;
      ctx.globalAlpha = Math.max(0, popupItem.life / popupItem.maxLife);
      ctx.fillStyle = popupItem.color;
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText(popupItem.text, popupItem.x, popupItem.y);
    }
    ctx.globalAlpha = 1;
  }

  function centreText(lines, y) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const line of lines) {
      ctx.fillStyle = line.colour;
      ctx.font = line.font;
      ctx.fillText(line.text, FIELD.width / 2, y);
      y += line.gap;
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(10, 14, 26, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    centreText([
      { text: 'STARLIGHT SALVAGE', colour: PALETTE.good, font: `800 64px ${FONT}`, gap: 76 },
      { text: 'Blast the falling scrap. Chain kills, never miss, grab the gold.', colour: PALETTE.text, font: `400 24px ${FONT}`, gap: 44 },
      { text: 'ARROWS / WASD or MOUSE to fly  •  SPACE or CLICK to fire', colour: PALETTE.muted, font: `400 22px ${FONT}`, gap: 36 },
      { text: 'A bolt that misses breaks your combo  •  Close kills pay double', colour: PALETTE.muted, font: `400 22px ${FONT}`, gap: 36 },
      { text: 'Gold surge cells mean rapid fire  •  Scrap on the deck costs a life', colour: PALETTE.muted, font: `400 22px ${FONT}`, gap: 64 },
      { text: 'PRESS SPACE OR CLICK TO LAUNCH', colour: PALETTE.surge, font: `700 30px ${FONT}`, gap: 48 },
      { text: best > 0 ? `BEST SALVAGE ${best}` : 'FIRST RUN — GOOD HUNTING, SALVAGER', colour: PALETTE.muted, font: `700 20px ${FONT}`, gap: 0 },
    ], 190);
  }

  function drawWaveBanner(state) {
    ctx.fillStyle = 'rgba(10, 14, 26, 0.45)';
    ctx.fillRect(0, 250, FIELD.width, 120);
    centreText([
      { text: `WAVE ${state.wave} CLEARED`, colour: PALETTE.good, font: `800 44px ${FONT}`, gap: 52 },
      { text: `WAVE BONUS +${state.waveClearBonus}  •  NEXT WAVE INCOMING`, colour: PALETTE.text, font: `700 24px ${FONT}`, gap: 0 },
    ], 292);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 14, 26, 0.65)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    centreText([
      { text: 'PAUSED', colour: PALETTE.text, font: `800 52px ${FONT}`, gap: 56 },
      { text: 'P or CLICK to keep flying  •  R to restart  •  M to mute', colour: PALETTE.muted, font: `400 22px ${FONT}`, gap: 0 },
    ], 330);
  }

  function drawGameOver(state, best) {
    ctx.fillStyle = 'rgba(10, 14, 26, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    centreText([
      { text: 'SALVAGE RUN OVER', colour: PALETTE.danger, font: `800 56px ${FONT}`, gap: 72 },
      { text: `FINAL SCORE  ${state.score}`, colour: PALETTE.text, font: `800 40px ${FONT}`, gap: 48 },
      { text: `WAVES CLEARED ${state.wave - 1}  •  SCRAP BLASTED ${state.kills}  •  BEST ${best}`, colour: PALETTE.muted, font: `700 22px ${FONT}`, gap: 44 },
      { text: state.lastDeath ? `LAST BLOW: ${state.lastDeath}` : '', colour: PALETTE.muted, font: `400 22px ${FONT}`, gap: 60 },
      { text: 'PRESS R OR CLICK TO FLY AGAIN', colour: PALETTE.surge, font: `700 28px ${FONT}`, gap: 0 },
    ], 220);
  }

  /**
   * Paint one frame. `screen` is one of SCREEN_TITLE / PLAY / PAUSED / OVER;
   * `time` is seconds since boot, for the starfield and pulsing.
   */
  function draw(state, screen, best, time) {
    const dpr = fitCanvas();
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
    drawBackground(state, time);
    if (screen === SCREEN_TITLE) {
      drawEntities(state, time);
      drawTitle(state, best);
      return;
    }
    drawEntities(state, time);
    drawHud(state, best);
    if (screen === SCREEN_PLAY && state.betweenWaves > 0) drawWaveBanner(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawGameOver(state, best);
    void dpr;
  }

  return { draw };
}
