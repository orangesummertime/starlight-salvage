// Starlight Salvage's rules and state, with no drawing and no browser in it:
// the salvage drone, its bolts, the falling scrap, surge cells, waves,
// combo scoring, lives and the reason each life was lost. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react
// (sounds, announcements) without the world knowing about screens or sound.

import {
  BOLT, COMBO, DRONE, FIELD, HULK, LIVES, MITE, POOL_SIZE, SPINNER,
  SURGE_CELL, WAVE,
} from './config.js';
import { pickWeighted } from './random.js';

export const KIND_MITE = 0;
export const KIND_SPINNER = 1;
export const KIND_HULK = 2;
export const KIND_SURGE = 3;

export const EVENT_KILL = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_SURGE = 8;
export const EVENT_MISS = 16;
export const EVENT_WAVE_CLEAR = 32;
export const EVENT_HULK_HIT = 64;
export const EVENT_SHOT = 128;

const KIND_NAMES = {
  [KIND_MITE]: 'MITE',
  [KIND_SPINNER]: 'SPINNER',
  [KIND_HULK]: 'HULK',
  [KIND_SURGE]: 'SURGE CELL',
};

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const drone = {
    x: 0, y: 0, width: DRONE.width, height: DRONE.height,
    invulnerable: 0, fireTimer: 0, surgeTimer: 0,
  };
  const bolts = [];
  const scrap = [];
  const particles = [];
  const popups = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    bolts.push({ active: false, x: 0, y: 0, width: BOLT.width, height: BOLT.height });
    scrap.push({ active: false, kind: KIND_MITE, x: 0, y: 0, width: 0, height: 0, speed: 0, hp: 1, phase: 0, baseX: 0 });
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff' });
    popups.push({ active: false, x: 0, y: 0, text: '', life: 0, maxLife: 1, color: '#ffffff' });
  }
  const state = {
    drone, bolts, scrap, particles, popups,
    score: 0, lives: LIVES, wave: 1, combo: 0, multiplier: 1,
    elapsed: 0, spawnQueue: 0, spawnTimer: 0, betweenWaves: 0,
    lastDeath: '', waveClearBonus: 0, kills: 0,
  };

  function reset() {
    drone.x = (FIELD.width - drone.width) / 2;
    drone.y = DRONE.maxY - drone.height;
    drone.invulnerable = 0;
    drone.fireTimer = 0;
    drone.surgeTimer = 0;
    for (const bolt of bolts) bolt.active = false;
    for (const piece of scrap) piece.active = false;
    for (const particle of particles) particle.active = false;
    for (const popup of popups) popup.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.multiplier = 1;
    state.elapsed = 0;
    state.spawnQueue = 0;
    state.spawnTimer = 0;
    state.betweenWaves = 0;
    state.lastDeath = '';
    state.waveClearBonus = 0;
    state.kills = 0;
  }

  function freeSlot(list) {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const particle = freeSlot(particles);
      if (particle === null) return;
      const angle = random() * Math.PI * 2;
      const velocity = speed * (0.4 + random() * 0.8);
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = Math.cos(angle) * velocity;
      particle.vy = Math.sin(angle) * velocity;
      particle.maxLife = 0.5 + random() * 0.4;
      particle.life = particle.maxLife;
      particle.size = 2 + random() * 4;
      particle.color = color;
    }
  }

  function popup(x, y, text, color) {
    const slot = freeSlot(popups);
    if (slot === null) return;
    slot.active = true;
    slot.x = x;
    // Keep popups clear of the HUD band at the top of the screen.
    slot.y = Math.max(120, Math.min(FIELD.deckY - 20, y));
    slot.text = text;
    slot.maxLife = 1.1;
    slot.life = slot.maxLife;
    slot.color = color;
  }

  function waveBudget(wave) {
    return WAVE.baseBudget + WAVE.budgetPerWave * (wave - 1);
  }

  function spawnInterval() {
    return Math.max(WAVE.minInterval, WAVE.spawnInterval * WAVE.intervalScale ** (state.wave - 1));
  }

  function spawnKind() {
    const table = [[10, KIND_MITE]];
    if (state.wave >= WAVE.spinnerFromWave) table.push([5, KIND_SPINNER]);
    if (state.wave >= WAVE.hulkFromWave) table.push([2, KIND_HULK]);
    return pickWeighted(random, table);
  }

  function placeScrap(piece, kind, x) {
    const tuning = kind === KIND_MITE ? MITE : kind === KIND_SPINNER ? SPINNER : HULK;
    piece.active = true;
    piece.kind = kind;
    piece.width = tuning.size;
    piece.height = tuning.size;
    piece.x = Math.max(8, Math.min(FIELD.width - tuning.size - 8, x));
    piece.y = -tuning.size;
    piece.speed = tuning.speed + tuning.speedPerWave * (state.wave - 1) + random() * 30;
    piece.hp = tuning.hp;
    piece.phase = random() * Math.PI * 2;
    piece.baseX = piece.x;
  }

  function spawnPattern() {
    const roll = random();
    if (roll < 0.25 && state.spawnQueue >= 2) {
      // A pair of mites across the sky.
      const startX = 60 + random() * (FIELD.width - 320);
      for (let i = 0; i < 2; i += 1) {
        const piece = freeSlot(scrap);
        if (piece === null) break;
        placeScrap(piece, KIND_MITE, startX + i * 170);
        state.spawnQueue -= 1;
      }
    } else if (roll < 0.42 && state.spawnQueue >= 3) {
      // A V of three, point first.
      const centreX = 200 + random() * (FIELD.width - 400);
      const kinds = [spawnKind(), KIND_MITE, KIND_MITE];
      for (let i = 0; i < 3; i += 1) {
        const piece = freeSlot(scrap);
        if (piece === null) break;
        placeScrap(piece, kinds[i], centreX + (i - 1) * 130);
        piece.y -= Math.abs(i - 1) * 60;
        state.spawnQueue -= 1;
      }
    } else {
      const piece = freeSlot(scrap);
      if (piece === null) return;
      placeScrap(piece, spawnKind(), random() * FIELD.width);
      state.spawnQueue -= 1;
    }
  }

  /** Drop a golden surge cell into the field (a bonus, never a threat). */
  function spawnSurgeCell(startY) {
    const piece = freeSlot(scrap);
    if (piece === null) return;
    piece.active = true;
    piece.kind = KIND_SURGE;
    piece.width = SURGE_CELL.size;
    piece.height = SURGE_CELL.size;
    piece.x = 200 + random() * (FIELD.width - 400);
    piece.y = startY === undefined ? -SURGE_CELL.size : startY;
    piece.speed = SURGE_CELL.speed;
    piece.hp = 1;
    piece.phase = 0;
    piece.baseX = piece.x;
  }

  function startWave() {
    state.spawnQueue = waveBudget(state.wave);
    state.spawnTimer = 0.4;
  }

  function multiplierFor(combo) {
    return Math.min(COMBO.maxMultiplier, 1 + Math.floor(combo / COMBO.killsPerStep));
  }

  function awardKill(piece) {
    const tuning = piece.kind === KIND_MITE ? MITE : piece.kind === KIND_SPINNER ? SPINNER : HULK;
    const pointBlank = Math.abs(piece.y + piece.height - drone.y) < COMBO.pointBlankRange;
    const points = tuning.points * state.multiplier * (pointBlank ? 2 : 1);
    state.score += points;
    state.kills += 1;
    state.combo += 1;
    state.multiplier = multiplierFor(state.combo);
    popup(
      piece.x + piece.width / 2,
      piece.y,
      pointBlank ? `+${points} POINT-BLANK!` : `+${points}`,
      pointBlank ? '#ffd94d' : '#eef1f5',
    );
    return points;
  }

  function killScrap(piece, events) {
    const colours = { [KIND_MITE]: '#ff7a59', [KIND_SPINNER]: '#c77dff', [KIND_HULK]: '#ff5470' };
    burst(piece.x + piece.width / 2, piece.y + piece.height / 2, colours[piece.kind], piece.kind === KIND_HULK ? 22 : 12, 260);
    awardKill(piece);
    piece.active = false;
    if (piece.kind === KIND_HULK) {
      // A hulk breaks apart into two mites.
      for (let i = 0; i < 2; i += 1) {
        const mite = freeSlot(scrap);
        if (mite === null) break;
        placeScrap(mite, KIND_MITE, piece.x + (i === 0 ? -20 : piece.width - 10));
        mite.y = piece.y + 10;
      }
    }
    return events | EVENT_KILL;
  }

  function collectSurge(piece, events) {
    burst(piece.x + piece.width / 2, piece.y + piece.height / 2, '#ffd94d', 18, 300);
    state.score += SURGE_CELL.points * state.multiplier;
    drone.surgeTimer = SURGE_CELL.rapidSeconds;
    popup(piece.x + piece.width / 2, piece.y, `SURGE +${SURGE_CELL.points * state.multiplier}`, '#ffd94d');
    piece.active = false;
    return events | EVENT_SURGE;
  }

  function loseLife(cause, events) {
    state.lives -= 1;
    state.combo = 0;
    state.multiplier = 1;
    state.lastDeath = cause;
    drone.invulnerable = DRONE.invulnerable;
    burst(drone.x + drone.width / 2, drone.y + drone.height / 2, '#57e6c9', 24, 320);
    if (state.lives <= 0) return events | EVENT_HIT | EVENT_OVER;
    return events | EVENT_HIT;
  }

  function activeScrapCount() {
    let count = 0;
    for (const piece of scrap) if (piece.active && piece.kind !== KIND_SURGE) count += 1;
    return count;
  }

  /**
   * One fixed step. `controls` carries the drone's movement and fire input;
   * with `harmless` set (the title screen's backdrop) scrap drifts but nothing
   * touches the drone and nothing scores.
   */
  function step(dt, controls, harmless) {
    let events = 0;
    if (state.lives <= 0) return events; // a finished run stays finished
    state.elapsed += dt;

    // Move the drone: keys nudge it, the pointer steers it when the mouse moved.
    // Pointer coordinates arrive already mapped into field coordinates.
    if (controls.pointerActive && controls.pointerX !== null) {
      const targetX = controls.pointerX - drone.width / 2;
      const targetY = controls.pointerY - drone.height / 2;
      const dx = targetX - drone.x;
      const dy = targetY - drone.y;
      drone.x += Math.max(-DRONE.speed * dt, Math.min(DRONE.speed * dt, dx));
      drone.y += Math.max(-DRONE.speed * dt, Math.min(DRONE.speed * dt, dy));
    } else {
      drone.x += controls.dx * DRONE.speed * dt;
      drone.y += controls.dy * DRONE.speed * dt;
    }
    drone.x = Math.max(0, Math.min(FIELD.width - drone.width, drone.x));
    drone.y = Math.max(DRONE.minY, Math.min(DRONE.maxY - drone.height, drone.y));
    if (drone.invulnerable > 0) drone.invulnerable = Math.max(0, drone.invulnerable - dt);
    if (drone.surgeTimer > 0) drone.surgeTimer = Math.max(0, drone.surgeTimer - dt);
    if (drone.fireTimer > 0) drone.fireTimer -= dt;

    // Fire while the trigger is held, faster during a surge.
    if (!harmless && controls.firing && drone.fireTimer <= 0) {
      const bolt = freeSlot(bolts);
      if (bolt !== null) {
        bolt.active = true;
        bolt.x = drone.x + drone.width / 2 - BOLT.width / 2;
        bolt.y = drone.y - BOLT.height;
        drone.fireTimer = drone.surgeTimer > 0 ? DRONE.surgeFireInterval : DRONE.fireInterval;
        events |= EVENT_SHOT;
      }
    }

    // Spawn the wave, one pattern at a time.
    if (!harmless && state.betweenWaves <= 0) {
      if (state.spawnQueue > 0) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          spawnPattern();
          state.spawnTimer = spawnInterval();
        }
      } else if (activeScrapCount() === 0) {
        state.waveClearBonus = 100 * state.wave;
        state.score += state.waveClearBonus;
        state.wave += 1;
        state.betweenWaves = WAVE.betweenWaves;
        events |= EVENT_WAVE_CLEAR;
      }
    }
    if (state.betweenWaves > 0) {
      state.betweenWaves -= dt;
      if (state.betweenWaves <= 0) startWave();
    }

    // A surge cell drifts in every so often, on top of the wave.
    if (!harmless && state.elapsed > 8 && random() < dt * 0.06) {
      let surgePresent = false;
      for (const piece of scrap) if (piece.active && piece.kind === KIND_SURGE) surgePresent = true;
      if (!surgePresent) spawnSurgeCell();
    }

    // Bolts fly up; one that leaves the sky unspent breaks the combo.
    for (const bolt of bolts) {
      if (!bolt.active) continue;
      bolt.y -= BOLT.speed * dt;
      if (bolt.y + bolt.height < 0) {
        bolt.active = false;
        if (!harmless && state.combo > 0) {
          state.combo = 0;
          state.multiplier = 1;
          events |= EVENT_MISS;
          popup(drone.x + drone.width / 2, drone.y - 24, 'COMBO LOST', '#8b93a3');
        }
      }
    }

    // Scrap falls; spinners weave, hulks lumber.
    for (const piece of scrap) {
      if (!piece.active) continue;
      piece.y += piece.speed * dt;
      piece.phase += dt * 2;
      if (piece.kind === KIND_SPINNER) {
        piece.x = Math.max(8, Math.min(FIELD.width - piece.width - 8, piece.baseX + Math.sin(piece.phase) * SPINNER.weave));
      }
      if (piece.y > FIELD.deckY) {
        piece.active = false;
        if (piece.kind === KIND_SURGE) continue; // a missed bonus simply fades
        if (harmless) continue;
        if (drone.invulnerable > 0) continue; // already reeling: no double penalty
        events = loseLife('SCRAP HIT THE DECK', events);
        if (events & EVENT_OVER) return events;
        continue;
      }
      if (harmless) continue;
      if (overlaps(piece, drone)) {
        if (piece.kind === KIND_SURGE) {
          events = collectSurge(piece, events);
        } else if (drone.invulnerable === 0) {
          const kindName = KIND_NAMES[piece.kind];
          piece.active = false;
          burst(piece.x + piece.width / 2, piece.y + piece.height / 2, '#ff5470', 16, 280);
          events = loseLife(`RAMMED BY A ${kindName}`, events);
          if (events & EVENT_OVER) return events;
        }
      }
    }

    // Bolts meet scrap.
    for (const bolt of bolts) {
      if (!bolt.active) continue;
      for (const piece of scrap) {
        if (!piece.active || !overlaps(bolt, piece)) continue;
        bolt.active = false;
        if (piece.kind === KIND_SURGE) {
          events = collectSurge(piece, events);
        } else if (piece.hp > 1) {
          piece.hp -= 1;
          burst(bolt.x, bolt.y, '#ff5470', 6, 160);
          events |= EVENT_HULK_HIT;
        } else {
          events = killScrap(piece, events);
        }
        break;
      }
    }

    // Particles and score popups drift and fade.
    for (const particle of particles) {
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 300 * dt;
    }
    for (const popupItem of popups) {
      if (!popupItem.active) continue;
      popupItem.life -= dt;
      if (popupItem.life <= 0) {
        popupItem.active = false;
        continue;
      }
      popupItem.y -= 34 * dt;
    }
    return events;
  }

  reset();
  return { state, reset, step, startWave, spawnSurgeCell, activeScrapCount };
}
