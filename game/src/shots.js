// The screenshot scenes behind ?shot=start|play|surge|wave|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (dodge scrap that is about to land on the
// drone, line up under the lowest scrap and fire, chase gold surge cells),
// so every frame is what a short game really looks like and the same seed
// always gives the same frame.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_SURGE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const WAVE_SECONDS = 32;
const SURGE_LEAD_SECONDS = 10;
const SURGE_HOLD_SECONDS = 1.0;
const END_GOOD_SECONDS = 20;
const END_LIMIT_SECONDS = 180;

/** How far above the drone a piece counts as an incoming threat. */
const THREAT_RANGE = 260;
/** Inside this gap a threat is too close to shoot: dodge instead. */
const DODGE_GAP = 130;
/** How close the drone must line up under a target before it fires: a bolt is
 * 6 px wide and a mite 30, so a loose tolerance only wastes bolts (and a
 * bolt that misses breaks the combo). */
const AIM_TOLERANCE = 12;

function lowestScrap(state, kind) {
  let found = null;
  for (const piece of state.scrap) {
    if (!piece.active) continue;
    if (kind !== undefined && piece.kind !== kind) continue;
    if (kind === undefined && piece.kind === KIND_SURGE) continue;
    if (piece.y + piece.height > state.drone.y) continue;
    if (found === null || piece.y > found.y) found = piece;
  }
  return found;
}

function nearestThreat(state) {
  const drone = state.drone;
  const centreX = drone.x + drone.width / 2;
  let threat = null;
  let threatGap = Infinity;
  for (const piece of state.scrap) {
    if (!piece.active || piece.kind === KIND_SURGE) continue;
    const bottom = piece.y + piece.height;
    if (bottom > drone.y || bottom < drone.y - THREAT_RANGE) continue;
    const pieceCentre = piece.x + piece.width / 2;
    if (Math.abs(pieceCentre - centreX) > drone.width / 2 + piece.width / 2 + 14) continue;
    const gap = drone.y - bottom;
    if (gap < threatGap) {
      threatGap = gap;
      threat = piece;
    }
  }
  return threat === null ? null : { piece: threat, gap: threatGap };
}

function moveToward(centreX, targetCentre, deadZone = 8) {
  return targetCentre > centreX + deadZone ? 1 : targetCentre < centreX - deadZone ? -1 : 0;
}

/**
 * The good pilot: a threat it can line up under gets shot, not dodged — a
 * bolt climbs faster than scrap falls, so a lined-up threat is a dead one.
 * Only a threat too close to shoot is dodged, and the pilot fires whenever
 * anything is roughly above the drone. Otherwise it hunts the lowest scrap,
 * and a gold surge cell is worth chasing.
 */
export function autopilot(state) {
  const drone = state.drone;
  const centreX = drone.x + drone.width / 2;
  const controls = { dx: 0, dy: 0, firing: false, pointerActive: false, pointerX: null, pointerY: null };

  const threat = nearestThreat(state);
  if (threat !== null) {
    const pieceCentre = threat.piece.x + threat.piece.width / 2;
    if (Math.abs(pieceCentre - centreX) < AIM_TOLERANCE) {
      controls.firing = true;
      return controls;
    }
    if (threat.gap < DODGE_GAP) {
      controls.dx = pieceCentre >= centreX ? -1 : 1;
      return controls;
    }
    controls.dx = moveToward(centreX, pieceCentre);
    controls.firing = Math.abs(pieceCentre - centreX) < AIM_TOLERANCE;
    return controls;
  }

  const surge = lowestScrap(state, KIND_SURGE);
  if (surge !== null) {
    const surgeCentre = surge.x + surge.width / 2;
    controls.dx = moveToward(centreX, surgeCentre, 10);
    controls.firing = Math.abs(surgeCentre - centreX) < AIM_TOLERANCE;
    return controls;
  }

  const target = lowestScrap(state);
  if (target === null) {
    controls.dx = moveToward(centreX, FIELD.width / 2, 12);
    return controls;
  }
  const targetCentre = target.x + target.width / 2;
  controls.dx = moveToward(centreX, targetCentre);
  controls.firing = Math.abs(targetCentre - centreX) < AIM_TOLERANCE;
  return controls;
}

/** The careless pilot: it does shoot, but it drifts lazily and fires with
 * loose aim, so most bolts miss — it scores a few kills, then is caught out
 * once the scrap speeds up, as a hurried player is. */
function carelessPilot(state) {
  const centreX = state.drone.x + state.drone.width / 2;
  const controls = { dx: 0, dy: 0, firing: false, pointerActive: false, pointerX: null, pointerY: null };
  const target = lowestScrap(state);
  if (target === null) {
    controls.dx = moveToward(centreX, FIELD.width / 2, 40);
    return controls;
  }
  const targetCentre = target.x + target.width / 2;
  controls.dx = moveToward(centreX, targetCentre, 40);
  controls.firing = Math.abs(targetCentre - centreX) < 60;
  return controls;
}

const IDLE_CONTROLS = { dx: 0, dy: 0, firing: false, pointerActive: false, pointerX: null, pointerY: null };

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Unknown names stage the title screen.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play' || name === 'wave') {
    const seconds = name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
    world.startWave();
    for (let i = 0; i < seconds / STEP; i += 1) {
      if (world.step(STEP, autopilot(world.state), false) & EVENT_OVER) break;
    }
    return { screen: world.state.lives === 0 ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'surge') {
    world.startWave();
    for (let i = 0; i < SURGE_LEAD_SECONDS / STEP; i += 1) {
      if (world.step(STEP, autopilot(world.state), false) & EVENT_OVER) break;
    }
    // Stage the cell mid-field and hold fire, so the frame shows the gold
    // orb itself with the drone lined up beneath it.
    world.spawnSurgeCell(180);
    for (let i = 0; i < SURGE_HOLD_SECONDS / STEP; i += 1) {
      const cell = lowestScrap(world.state, KIND_SURGE);
      const controls = { dx: 0, dy: 0, firing: false, pointerActive: false, pointerX: null, pointerY: null };
      if (cell !== null) {
        const centreX = world.state.drone.x + world.state.drone.width / 2;
        controls.dx = moveToward(centreX, cell.x + cell.width / 2, 10);
      }
      world.step(STEP, controls, false);
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    // A good run first, then the pilot gets careless and is caught out.
    world.startWave();
    let over = false;
    for (let i = 0; i < END_GOOD_SECONDS / STEP && !over; i += 1) {
      if (world.step(STEP, autopilot(world.state), false) & EVENT_OVER) over = true;
    }
    for (let i = 0; i < END_LIMIT_SECONDS / STEP && !over; i += 1) {
      if (world.step(STEP, carelessPilot(world.state), false) & EVENT_OVER) over = true;
    }
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // Title screen: the world drifts behind it, harmless.
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    world.step(STEP, IDLE_CONTROLS, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
