// Ember Forge — the game's rules and state, with no drawing and no browser in it:
// the hammer sliding along the anvil, the pool of ingots sliding down the three
// forge chutes, the ember imps that scurry along the anvil, sparks and score
// popups, waves, score, combo multiplier and lives. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without
// the world knowing about screens or sound. Nothing here allocates after
// createWorld returns.
import {
  ANVIL_Y, CHUTES, CHUTE_TOP, FIELD, HAMMER, IMP, INGOT, LIVES, MAX_MULTIPLIER,
  MISS_Y, POOL, STRIKE_Y, TIMING, WAVE,
} from './config.js';

export const KIND_NORMAL = 0;
export const KIND_GOLD = 1;

export const EVENT_PERFECT = 1;
export const EVENT_GOOD = 2;
export const EVENT_CRACK = 4;
export const EVENT_BONK = 8;
export const EVENT_STEAL = 16;
export const EVENT_OVER = 32;
export const EVENT_WAVE = 64;

function chuteCentre(chute) {
  return CHUTES[chute];
}

export function createWorld(random) {
  const hammer = { x: FIELD.width / 2, swing: 0, cooldown: 0 };
  const ingots = [];
  for (let index = 0; index < POOL.ingots; index += 1) {
    ingots.push({ active: false, kind: KIND_NORMAL, chute: 0, x: 0, y: 0, speed: 0 });
  }
  const imps = [];
  for (let index = 0; index < POOL.imps; index += 1) {
    imps.push({ active: false, x: 0, y: ANVIL_Y - IMP.size / 2, targetChute: 0, lifetime: 0, bob: 0 });
  }
  const sparks = [];
  for (let index = 0; index < POOL.sparks; index += 1) {
    sparks.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, ttl: 0, maxTtl: 1, size: 2, color: '#ffcf5c' });
  }
  const popups = [];
  for (let index = 0; index < POOL.popups; index += 1) {
    popups.push({ active: false, x: 0, y: 0, text: '', ttl: 0, color: '#f5ead9', size: 22 });
  }
  const state = {
    hammer, ingots, imps, sparks, popups,
    score: 0, combo: 0, multiplier: 1, lives: LIVES, wave: 1,
    elapsed: 0, forged: 0, perfects: 0, cracks: 0, bonks: 0, stolen: 0,
    ingotTimer: 0, impTimer: 0, shake: 0,
  };

  function reset() {
    hammer.x = FIELD.width / 2;
    hammer.swing = 0;
    hammer.cooldown = 0;
    for (const ingot of ingots) ingot.active = false;
    for (const imp of imps) imp.active = false;
    for (const spark of sparks) spark.active = false;
    for (const popup of popups) popup.active = false;
    state.score = 0;
    state.combo = 0;
    state.multiplier = 1;
    state.lives = LIVES;
    state.wave = 1;
    state.elapsed = 0;
    state.forged = 0;
    state.perfects = 0;
    state.cracks = 0;
    state.bonks = 0;
    state.stolen = 0;
    state.ingotTimer = INGOT.interval;
    state.impTimer = IMP.interval;
    state.shake = 0;
  }

  function freeIngot() {
    for (let index = 0; index < ingots.length; index += 1) if (!ingots[index].active) return ingots[index];
    return null;
  }

  function freeImp() {
    for (let index = 0; index < imps.length; index += 1) if (!imps[index].active) return imps[index];
    return null;
  }

  function freeSpark() {
    for (let index = 0; index < sparks.length; index += 1) if (!sparks[index].active) return sparks[index];
    return null;
  }

  function freePopup() {
    for (let index = 0; index < popups.length; index += 1) if (!popups[index].active) return popups[index];
    return null;
  }

  function burst(x, y, color, count, power) {
    for (let index = 0; index < count; index += 1) {
      const spark = freeSpark();
      if (spark === null) return;
      const angle = random() * Math.PI * 2;
      const speed = power * (0.4 + random() * 0.8);
      spark.active = true;
      spark.x = x;
      spark.y = y;
      spark.vx = Math.cos(angle) * speed;
      spark.vy = Math.sin(angle) * speed - power * 0.4;
      spark.maxTtl = 0.35 + random() * 0.45;
      spark.ttl = spark.maxTtl;
      spark.size = 2 + random() * 3;
      spark.color = color;
    }
  }

  function popup(x, y, text, color, size) {
    const item = freePopup();
    if (item === null) return;
    item.active = true;
    // Stagger popups from the same chute sideways so two quick forges there
    // stay readable instead of printing on top of each other.
    item.x = x + (popups.indexOf(item) % 3 - 1) * 26;
    item.y = y;
    item.text = text;
    item.ttl = 0.9;
    item.color = color;
    item.size = size;
  }

  function spawnIngot() {
    const ingot = freeIngot();
    if (ingot === null) return;
    const chute = Math.floor(random() * CHUTES.length);
    ingot.active = true;
    ingot.kind = random() < INGOT.goldChance ? KIND_GOLD : KIND_NORMAL;
    ingot.chute = chute;
    ingot.x = chuteCentre(chute) - INGOT.width / 2;
    ingot.y = CHUTE_TOP - INGOT.height;
    ingot.speed = INGOT.speed + INGOT.speedPerWave * (state.wave - 1) + random() * INGOT.speedJitter;
  }

  function ingotInterval() {
    return Math.max(INGOT.minInterval, INGOT.interval - INGOT.intervalPerWave * (state.wave - 1));
  }

  /** An imp appears on the anvil and hunts the ingot nearest the strike line. */
  function spawnImp() {
    const imp = freeImp();
    if (imp === null) return;
    imp.active = true;
    imp.x = 90 + random() * (FIELD.width - 180);
    imp.y = ANVIL_Y - IMP.size / 2;
    imp.targetChute = Math.floor(random() * CHUTES.length);
    imp.lifetime = IMP.lifetime;
    imp.bob = random() * Math.PI * 2;
  }

  /** The active ingot in `chute` nearest the strike line, or null. */
  function ingotInChute(chute) {
    let found = null;
    for (let index = 0; index < ingots.length; index += 1) {
      const ingot = ingots[index];
      if (!ingot.active || ingot.chute !== chute) continue;
      if (found === null || Math.abs(ingot.y - STRIKE_Y) < Math.abs(found.y - STRIKE_Y)) found = ingot;
    }
    return found;
  }

  function loseLife(events) {
    state.lives -= 1;
    state.combo = 0;
    state.multiplier = 1;
    state.cracks += 1;
    state.shake = 1;
    if (state.lives <= 0) return events | EVENT_OVER;
    return events;
  }

  /**
   * Resolve one hammer swing. The nearest ingot under the hammer decides:
   * inside the good window it is forged (perfect if inside the perfect window);
   * an imp under the hammer is bonked; an ingot just outside the good window
   * is cracked; anything else is a harmless whiff.
   */
  function resolveStrike() {
    let events = 0;
    let nearest = null;
    let nearestDy = Infinity;
    for (let index = 0; index < ingots.length; index += 1) {
      const ingot = ingots[index];
      if (!ingot.active) continue;
      if (Math.abs(chuteCentre(ingot.chute) - hammer.x) > HAMMER.reach) continue;
      const dy = Math.abs(ingot.y + INGOT.height / 2 - STRIKE_Y);
      if (dy < nearestDy) {
        nearestDy = dy;
        nearest = ingot;
      }
    }

    if (nearest !== null && nearestDy <= TIMING.good) {
      const perfect = nearestDy <= TIMING.perfect;
      const gold = nearest.kind === KIND_GOLD;
      nearest.active = false;
      state.forged += 1;
      const centreX = chuteCentre(nearest.chute);
      if (perfect) {
        state.combo += 1;
        state.perfects += 1;
        state.multiplier = Math.min(state.combo, MAX_MULTIPLIER);
        const points = (gold ? INGOT.goldPerfectPoints : INGOT.perfectPoints) * state.multiplier;
        state.score += points;
        burst(centreX, STRIKE_Y, gold ? '#ffd94a' : '#ffd166', 18, 260);
        popup(centreX, STRIKE_Y - 30, `PERFECT +${points}`, gold ? '#ffd94a' : '#ffd166', 26);
        events |= EVENT_PERFECT;
      } else {
        const points = gold ? INGOT.goldGoodPoints : INGOT.goodPoints;
        state.score += points;
        burst(centreX, STRIKE_Y, gold ? '#ffd94a' : '#ff8c1a', 10, 180);
        popup(centreX, STRIKE_Y - 30, `GOOD +${points}`, '#f5ead9', 22);
        events |= EVENT_GOOD;
      }
      return events;
    }

    for (let index = 0; index < imps.length; index += 1) {
      const imp = imps[index];
      if (!imp.active) continue;
      if (Math.abs(imp.x - hammer.x) > HAMMER.reach * 0.8) continue;
      imp.active = false;
      state.bonks += 1;
      state.score += IMP.bonkPoints;
      burst(imp.x, imp.y, '#ff5a4e', 14, 220);
      popup(imp.x, imp.y - 24, `BONK +${IMP.bonkPoints}`, '#ff8a7a', 22);
      return events | EVENT_BONK;
    }

    if (nearest !== null && nearestDy <= TIMING.crack) {
      nearest.active = false;
      burst(chuteCentre(nearest.chute), STRIKE_Y, '#8b93a3', 12, 160);
      popup(chuteCentre(nearest.chute), STRIKE_Y - 30, 'CRACKED!', '#ff5a4e', 24);
      events |= EVENT_CRACK;
      return loseLife(events);
    }
    return events;
  }

  /**
   * One fixed step. `control` is { direction: -1 | 0 | 1, targetX: number | null,
   * strike: boolean }. With `harmless` set (the title screen's backdrop) ingots
   * fall but nothing is forged, cracked or stolen.
   */
  function step(dt, control, harmless) {
    let events = 0;
    state.elapsed += dt;
    const wave = Math.min(WAVE.max, 1 + Math.floor(state.elapsed / WAVE.seconds));
    if (wave !== state.wave) {
      state.wave = wave;
      events |= EVENT_WAVE;
    }

    if (control.targetX !== null && control.targetX !== undefined) {
      const delta = control.targetX - hammer.x;
      const maxMove = HAMMER.speed * 1.8 * dt;
      hammer.x += Math.max(-maxMove, Math.min(maxMove, delta));
    } else {
      hammer.x += control.direction * HAMMER.speed * dt;
    }
    hammer.x = Math.max(70, Math.min(FIELD.width - 70, hammer.x));
    if (hammer.swing > 0) hammer.swing = Math.max(0, hammer.swing - dt / 0.18);
    if (hammer.cooldown > 0) hammer.cooldown = Math.max(0, hammer.cooldown - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.5);

    state.ingotTimer -= dt;
    if (state.ingotTimer <= 0) {
      spawnIngot();
      state.ingotTimer += ingotInterval();
    }
    if (state.wave >= IMP.firstWave && !harmless) {
      state.impTimer -= dt;
      if (state.impTimer <= 0) {
        spawnImp();
        state.impTimer += IMP.interval + random() * IMP.intervalJitter;
      }
    }

    if (control.strike && hammer.cooldown <= 0 && !harmless) {
      hammer.cooldown = HAMMER.cooldown;
      hammer.swing = 1;
      events |= resolveStrike();
      if (events & EVENT_OVER) return events;
    }

    for (let index = 0; index < ingots.length; index += 1) {
      const ingot = ingots[index];
      if (!ingot.active) continue;
      ingot.y += ingot.speed * dt;
      if (ingot.y > MISS_Y) {
        ingot.active = false;
        if (harmless) continue;
        popup(chuteCentre(ingot.chute), STRIKE_Y - 30, 'MISSED!', '#ff5a4e', 24);
        events |= EVENT_CRACK;
        events = loseLife(events);
        if (events & EVENT_OVER) return events;
      }
    }

    for (let index = 0; index < imps.length; index += 1) {
      const imp = imps[index];
      if (!imp.active) continue;
      imp.lifetime -= dt;
      imp.bob += dt * 10;
      if (imp.lifetime <= 0) {
        imp.active = false;
        continue;
      }
      const target = ingotInChute(imp.targetChute);
      if (target === null || target.y < STRIKE_Y - 160) {
        // No ingot worth stealing in this chute: pick another chute to hunt.
        imp.targetChute = Math.floor(random() * CHUTES.length);
        continue;
      }
      const goalX = chuteCentre(imp.targetChute);
      const delta = goalX - imp.x;
      imp.x += Math.max(-IMP.speed * dt, Math.min(IMP.speed * dt, delta));
      if (Math.abs(delta) < 16 && Math.abs(target.y + INGOT.height / 2 - STRIKE_Y) < 70) {
        // The imp grabs the ingot off the anvil and scurries away with it.
        target.active = false;
        imp.active = false;
        state.stolen += 1;
        state.combo = 0;
        state.multiplier = 1;
        popup(goalX, STRIKE_Y - 30, 'STOLEN!', '#ff8a7a', 24);
        burst(goalX, STRIKE_Y, '#e5484d', 10, 150);
        events |= EVENT_STEAL;
      }
    }

    for (let index = 0; index < sparks.length; index += 1) {
      const spark = sparks[index];
      if (!spark.active) continue;
      spark.ttl -= dt;
      if (spark.ttl <= 0) {
        spark.active = false;
        continue;
      }
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy += 420 * dt;
    }
    for (let index = 0; index < popups.length; index += 1) {
      const popupItem = popups[index];
      if (!popupItem.active) continue;
      popupItem.ttl -= dt;
      popupItem.y -= 34 * dt;
      if (popupItem.ttl <= 0) popupItem.active = false;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
