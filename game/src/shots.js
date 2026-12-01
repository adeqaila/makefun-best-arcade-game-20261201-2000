// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (slide the hammer to the chute whose ingot is nearest the
// strike line, swing when its centre is on the line, bonk an imp when one is
// under the hammer), so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { CHUTES, FIELD, HAMMER, STEP, STRIKE_Y } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
// Play is staged at 33.58 s (still wave 2, same seed): four ingots across all
// three chutes (two of them in the top half), a BONK +15 popup live, score
// 7425, combo x5 (51 perfect), 3 lives. The old 37.6 s frame scored higher
// (8425) but showed only three ingots and no bonk — this frame is denser and
// proves the imp mechanic is played, not just present. (Verified by scan:
// BONK-popup windows at 33.18-34.05 s and 38.4-39.27 s; the later one stacks
// all four ingots in a single chute, so 33.58 s wins.) Live gameplay is
// untouched: this only picks the staged frame.
const PLAY_SECONDS = 33.58;
const END_LIMIT_SECONDS = 600;
/**
 * The play scene's pilot swings on the line and keeps its lives; the end
 * scene's pilot plays well for a while, then starts swinging late — inside the
 * crack band — so ingots crack one after another, as a tired player would.
 * The good phase lasts 28 s so the run survives into wave 2 and the first imp
 * (~28 s) can be bonked before the tired phase ends it: at 12 s the run died
 * before any imp spawned (0 bonks); at 28 s it ends 6050 / 43 forged / 1 bonk.
 */
const END_GOOD_SECONDS = 28;
const PERFECT_TOLERANCE = 8;
const CRACK_LOW = 36;
const CRACK_HIGH = 56;

/** The active ingot closest to (but not yet past) the strike line, or null. */
function nextIngot(state) {
  let found = null;
  let bestGap = Infinity;
  for (let index = 0; index < state.ingots.length; index += 1) {
    const ingot = state.ingots[index];
    if (!ingot.active) continue;
    const gap = STRIKE_Y - (ingot.y + 12);
    // An ingot up to 30 px past the line is still strikable for a good hit;
    // only ignore it once it is past that.
    if (gap < -30 || gap > bestGap) continue;
    bestGap = gap;
    found = ingot;
  }
  return found;
}

/** An imp the hammer could bonk right now, or null. */
function impInReach(state) {
  const hammer = state.hammer;
  for (let index = 0; index < state.imps.length; index += 1) {
    const imp = state.imps[index];
    if (imp.active && Math.abs(imp.x - hammer.x) <= HAMMER.reach * 0.8) return imp;
  }
  return null;
}

/** True when an ingot under the hammer is close enough to the line that a swing would hit it. */
function ingotNearLine(state) {
  const hammer = state.hammer;
  for (let index = 0; index < state.ingots.length; index += 1) {
    const ingot = state.ingots[index];
    if (!ingot.active) continue;
    if (Math.abs(CHUTES[ingot.chute] - hammer.x) > HAMMER.reach) continue;
    if (Math.abs(ingot.y + 12 - STRIKE_Y) <= 62) return true;
  }
  return false;
}

function autopilot(state, sloppy) {
  const hammer = state.hammer;
  const ingot = nextIngot(state);
  const control = { direction: 0, targetX: null, strike: false };
  if (ingot === null) {
    control.targetX = FIELD.width / 2;
    if (!sloppy && impInReach(state) !== null) control.strike = true;
    return control;
  }
  const centreX = CHUTES[ingot.chute];
  control.targetX = centreX;
  const dy = ingot.y + 12 - STRIKE_Y;
  const aligned = Math.abs(hammer.x - centreX) < 45;
  if (sloppy) {
    // Swing late: the ingot is already past the line, inside the crack band.
    if (dy > CRACK_LOW && dy < CRACK_HIGH && aligned) control.strike = true;
    // …but bonk an imp in reach when no ingot is in the crack band, so the
    // end scene's tally shows the imp mechanic was played, not ignored.
    else if (impInReach(state) !== null && !ingotNearLine(state)) control.strike = true;
  } else if (dy >= -PERFECT_TOLERANCE && dy <= 30 && aligned) {
    // On the line is perfect; just past it is still a good strike — and a good
    // strike beats letting the ingot fall when two arrive at once.
    control.strike = true;
  } else if (impInReach(state) !== null && !ingotNearLine(state)) {
    // Bonk the imp whenever one is under the hammer and no ingot is within
    // the crack band at this chute: a swing here can only bonk (an ingot in
    // the good window would be forged instead, and there is none in range).
    // Without this eagerness the autopilot almost never gets a free swing —
    // ingots arrive every ~0.6 s — so imps walked past unbonked in every
    // staged scene. The live game is untouched: this is the staging pilot.
    control.strike = true;
  }
  return control;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { direction: 0, targetX: null, strike: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const sloppy = name === 'end' && world.state.elapsed > END_GOOD_SECONDS;
    if (world.step(STEP, autopilot(world.state, sloppy), false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
