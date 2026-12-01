// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x480 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. A brick forge wall, three glowing chutes, the anvil
// and the hammer, hot ingots, ember imps, sparks and rising embers; canvas text
// for the HUD and the panels.
import {
  ANVIL_Y, CHUTES, CHUTE_TOP, CHUTE_WIDTH, FIELD, FONT, HAMMER, HUD_HEIGHT, IMP, INGOT,
  LIVES, MISS_Y, PALETTE, STRIKE_Y,
} from './config.js';
import { KIND_GOLD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 660, top: 118, line: 30, bottom: 64 };
const EMBERS = 44;
/** Wall braziers burning in the gaps between the chutes: x centres, bowl y. */
const BRAZIERS = [
  { x: 120, y: 168 },
  { x: 470, y: 168 },
  { x: 810, y: 168 },
  { x: 1160, y: 168 },
];
/** Hanging chains at the far edges of the wall. */
const CHAINS = [48, 1232];

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function formatNumber(value) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.lineTo(x + width - radius, y);
    context.arcTo(x + width, y, x + width, y + radius, radius);
    context.lineTo(x + width, y + height - radius);
    context.arcTo(x + width, y + height, x + width - radius, y + height, radius);
    context.lineTo(x + radius, y + height);
    context.arcTo(x, y + height, x, y + height - radius, radius);
    context.lineTo(x, y + radius);
    context.arcTo(x, y, x + radius, y, radius);
    context.closePath();
  }

  /** Brick forge wall with a warm glow near the top of each chute. */
  function drawWall(elapsed) {
    context.fillStyle = PALETTE.wall;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const brickWidth = 86;
    const brickHeight = 26;
    for (let row = 0; row * brickHeight < FIELD.height; row += 1) {
      const offset = row % 2 === 0 ? 0 : brickWidth / 2;
      for (let col = -1; col * brickWidth < FIELD.width + brickWidth; col += 1) {
        const x = col * brickWidth + offset;
        const y = row * brickHeight;
        context.fillStyle = (row + col) % 3 === 0 ? PALETTE.brickDark : PALETTE.brick;
        context.fillRect(x + 2, y + 2, brickWidth - 4, brickHeight - 4);
      }
    }
    // Furnace glow bleeding down from the top of each chute.
    for (const centre of CHUTES) {
      const flicker = 0.75 + 0.25 * Math.sin(elapsed * 5 + centre);
      const glow = context.createRadialGradient(centre, CHUTE_TOP, 8, centre, CHUTE_TOP, 240);
      glow.addColorStop(0, `rgba(255, 179, 71, ${0.55 * flicker})`);
      glow.addColorStop(1, 'rgba(255, 122, 26, 0)');
      context.fillStyle = glow;
      context.fillRect(centre - 240, 0, 480, 260);
    }
    // Warm wash across the top band so the wall above the chutes is never a
    // flat dark slab.
    const wash = context.createLinearGradient(0, HUD_HEIGHT, 0, 170);
    wash.addColorStop(0, 'rgba(255, 150, 50, 0.10)');
    wash.addColorStop(1, 'rgba(255, 150, 50, 0)');
    context.fillStyle = wash;
    context.fillRect(0, HUD_HEIGHT, FIELD.width, 170 - HUD_HEIGHT);
  }

  /** Wall-mounted braziers burning in the gaps between the chutes. Their
   * flames flicker as a pure function of elapsed time, so staged shots stay
   * deterministic. They fill the top half that used to read as empty wall. */
  function drawBraziers(elapsed) {
    for (const brazier of BRAZIERS) {
      const flicker = 0.8 + 0.2 * Math.sin(elapsed * 9 + brazier.x * 0.7);
      // Glow on the wall behind the flame.
      const glow = context.createRadialGradient(brazier.x, brazier.y - 26, 4, brazier.x, brazier.y - 26, 95);
      glow.addColorStop(0, `rgba(255, 170, 60, ${0.5 * flicker})`);
      glow.addColorStop(1, 'rgba(255, 110, 20, 0)');
      context.fillStyle = glow;
      context.fillRect(brazier.x - 95, brazier.y - 121, 190, 190);
      // Bracket and bowl.
      context.fillStyle = '#241410';
      context.fillRect(brazier.x - 4, brazier.y - 2, 8, 26);
      context.fillStyle = '#3a3f4a';
      context.beginPath();
      context.moveTo(brazier.x - 32, brazier.y - 2);
      context.lineTo(brazier.x + 32, brazier.y - 2);
      context.lineTo(brazier.x + 24, brazier.y + 14);
      context.lineTo(brazier.x - 24, brazier.y + 14);
      context.closePath();
      context.fill();
      // Flame: layered teardrops, swaying with the flicker.
      const sway = Math.sin(elapsed * 7 + brazier.x) * 3;
      const flame = (width, height, color) => {
        context.fillStyle = color;
        context.beginPath();
        context.moveTo(brazier.x + sway, brazier.y - 2 - height);
        context.quadraticCurveTo(brazier.x + width, brazier.y - 2 - height * 0.3, brazier.x, brazier.y - 2);
        context.quadraticCurveTo(brazier.x - width, brazier.y - 2 - height * 0.3, brazier.x + sway, brazier.y - 2 - height);
        context.closePath();
        context.fill();
      };
      flame(15, 34 * flicker, '#ff7a1a');
      flame(10, 25 * flicker, '#ffb347');
      flame(5, 15 * flicker, '#ffe08a');
    }
  }

  /** Chains hanging from the top at the far edges: dark links and a hook. */
  function drawChains() {
    for (const x of CHAINS) {
      context.fillStyle = '#17100d';
      for (let y = 52; y < 118; y += 12) {
        context.fillRect(x - 3, y, 6, 8);
      }
      context.strokeStyle = '#17100d';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(x, 128, 8, Math.PI, Math.PI * 1.5);
      context.stroke();
    }
  }

  function drawChutes(elapsed) {
    for (const centre of CHUTES) {
      const x = centre - CHUTE_WIDTH / 2;
      context.fillStyle = PALETTE.chute;
      context.fillRect(x, CHUTE_TOP, CHUTE_WIDTH, ANVIL_Y - CHUTE_TOP);
      // Furnace mouth: the bright opening the ingots slide out of.
      const mouth = context.createLinearGradient(0, CHUTE_TOP, 0, CHUTE_TOP + 34);
      mouth.addColorStop(0, PALETTE.furnaceCore);
      mouth.addColorStop(1, PALETTE.furnace);
      context.fillStyle = mouth;
      roundRect(x + 6, CHUTE_TOP, CHUTE_WIDTH - 12, 26, 8);
      context.fill();
      // Glowing side rails.
      context.save();
      context.shadowColor = PALETTE.chuteEdge;
      context.shadowBlur = 14;
      context.fillStyle = PALETTE.chuteEdge;
      context.fillRect(x, CHUTE_TOP + 26, 3, ANVIL_Y - CHUTE_TOP - 26);
      context.fillRect(x + CHUTE_WIDTH - 3, CHUTE_TOP + 26, 3, ANVIL_Y - CHUTE_TOP - 26);
      context.restore();
      // Strike-line chevron marking this chute.
      const pulse = 0.55 + 0.35 * Math.sin(elapsed * 4 + centre);
      context.fillStyle = `rgba(255, 209, 102, ${pulse})`;
      context.beginPath();
      context.moveTo(centre - 14, STRIKE_Y - 34);
      context.lineTo(centre + 14, STRIKE_Y - 34);
      context.lineTo(centre, STRIKE_Y - 20);
      context.closePath();
      context.fill();
    }
    // The glowing strike line itself, across all three chutes.
    context.save();
    context.shadowColor = PALETTE.furnace;
    context.shadowBlur = 16;
    context.fillStyle = PALETTE.furnace;
    context.fillRect(36, STRIKE_Y - 2, FIELD.width - 72, 4);
    context.restore();
  }

  function drawAnvil() {
    const top = context.createLinearGradient(0, ANVIL_Y, 0, ANVIL_Y + 58);
    top.addColorStop(0, PALETTE.anvilEdge);
    top.addColorStop(0.25, PALETTE.anvil);
    top.addColorStop(1, PALETTE.anvilDark);
    context.fillStyle = top;
    context.fillRect(56, ANVIL_Y, FIELD.width - 112, 16);
    context.beginPath();
    context.moveTo(420, ANVIL_Y + 16);
    context.lineTo(860, ANVIL_Y + 16);
    context.lineTo(820, ANVIL_Y + 40);
    context.lineTo(460, ANVIL_Y + 40);
    context.closePath();
    context.fill();
    context.fillRect(380, ANVIL_Y + 40, 520, 18);
    // Hot coals glowing under the anvil's edge.
    context.save();
    context.shadowColor = '#ff5a1a';
    context.shadowBlur = 12;
    context.fillStyle = '#ff7a1a';
    for (let index = 0; index < 9; index += 1) {
      const x = 120 + index * 130;
      context.beginPath();
      context.arc(x, FIELD.height - 8, 7, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    context.fillStyle = 'rgba(0, 0, 0, 0.35)';
    context.fillRect(0, FIELD.height - 4, FIELD.width, 4);
  }

  function drawIngot(ingot) {
    const gold = ingot.kind === KIND_GOLD;
    const glow = context.createLinearGradient(0, ingot.y, 0, ingot.y + INGOT.height);
    if (gold) {
      glow.addColorStop(0, PALETTE.goldCore);
      glow.addColorStop(0.55, PALETTE.gold);
      glow.addColorStop(1, '#c98f10');
    } else {
      glow.addColorStop(0, PALETTE.ingotCore);
      glow.addColorStop(0.55, PALETTE.ingot);
      glow.addColorStop(1, '#c74e04');
    }
    context.save();
    context.shadowColor = gold ? PALETTE.gold : PALETTE.ingot;
    context.shadowBlur = 18;
    context.fillStyle = glow;
    roundRect(ingot.x, ingot.y, INGOT.width, INGOT.height, 7);
    context.fill();
    context.restore();
    // Cooling seam down the middle.
    context.fillStyle = 'rgba(60, 10, 0, 0.45)';
    context.fillRect(ingot.x + 8, ingot.y + INGOT.height / 2 - 1, INGOT.width - 16, 2);
    if (gold) {
      // A star stamp on gold ingots.
      const cx = ingot.x + INGOT.width / 2;
      const cy = ingot.y + INGOT.height / 2;
      context.fillStyle = '#fffbe0';
      context.beginPath();
      context.moveTo(cx, cy - 6);
      context.lineTo(cx + 2, cy - 2);
      context.lineTo(cx + 6, cy);
      context.lineTo(cx + 2, cy + 2);
      context.lineTo(cx, cy + 6);
      context.lineTo(cx - 2, cy + 2);
      context.lineTo(cx - 6, cy);
      context.lineTo(cx - 2, cy - 2);
      context.closePath();
      context.fill();
    }
  }

  function drawImp(imp, elapsed) {
    const bob = Math.sin(imp.bob) * 2;
    const x = imp.x;
    const y = imp.y + bob;
    // Hot glow on the anvil under the imp so it reads at contact-sheet size.
    const under = context.createRadialGradient(x, ANVIL_Y + 4, 2, x, ANVIL_Y + 4, 46);
    under.addColorStop(0, 'rgba(229, 72, 77, 0.35)');
    under.addColorStop(1, 'rgba(229, 72, 77, 0)');
    context.fillStyle = under;
    context.fillRect(x - 46, ANVIL_Y - 42, 92, 92);
    context.save();
    context.shadowColor = PALETTE.imp;
    context.shadowBlur = 18;
    context.fillStyle = PALETTE.imp;
    context.beginPath();
    context.arc(x, y, IMP.size / 2, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Horns.
    context.fillStyle = PALETTE.impHorn;
    context.beginPath();
    context.moveTo(x - 12, y - 10);
    context.lineTo(x - 16, y - 20);
    context.lineTo(x - 6, y - 13);
    context.closePath();
    context.moveTo(x + 12, y - 10);
    context.lineTo(x + 16, y - 20);
    context.lineTo(x + 6, y - 13);
    context.closePath();
    context.fill();
    // Grinning eyes.
    context.fillStyle = '#fff3d0';
    context.beginPath();
    context.arc(x - 5, y - 2, 3.4, 0, Math.PI * 2);
    context.arc(x + 5, y - 2, 3.4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1c0e12';
    context.beginPath();
    context.arc(x - 5, y - 2, 1.6, 0, Math.PI * 2);
    context.arc(x + 5, y - 2, 1.6, 0, Math.PI * 2);
    context.fill();
    // Little feet.
    context.fillStyle = PALETTE.impDark;
    context.fillRect(x - 9, y + IMP.size / 2 - 3, 7, 4);
    context.fillRect(x + 2, y + IMP.size / 2 - 3, 7, 4);
  }

  function drawHammer(hammer) {
    // A forge press-hammer: the head rides straight down onto the strike line
    // (swing 1) and lifts back up (swing 0); the handle stays attached to it.
    const headY = STRIKE_Y - 24 - (1 - hammer.swing) * 52;
    const x = hammer.x;
    // Soft shadow on the anvil below the hammer.
    context.fillStyle = 'rgba(0, 0, 0, 0.35)';
    context.beginPath();
    context.ellipse(x, ANVIL_Y + 8, 52, 7, 0, 0, Math.PI * 2);
    context.fill();
    // Handle, rising from the head.
    context.fillStyle = PALETTE.handle;
    roundRect(x - 7, headY - HAMMER.height / 2 - 62, 14, 62, 6);
    context.fill();
    context.fillStyle = '#a06a33';
    context.fillRect(x - 7, headY - HAMMER.height / 2 - 62, 14, 5);
    // Head.
    context.save();
    context.shadowColor = '#000';
    context.shadowBlur = 10;
    const head = context.createLinearGradient(0, headY - HAMMER.height / 2, 0, headY + HAMMER.height / 2);
    head.addColorStop(0, PALETTE.hammerFace);
    head.addColorStop(1, PALETTE.hammerHead);
    context.fillStyle = head;
    roundRect(x - HAMMER.width / 2, headY - HAMMER.height / 2, HAMMER.width, HAMMER.height, 8);
    context.fill();
    context.restore();
    context.fillStyle = 'rgba(255, 255, 255, 0.35)';
    context.fillRect(x - HAMMER.width / 2 + 8, headY - HAMMER.height / 2 + 4, HAMMER.width - 16, 3);
  }

  function drawSparks(state) {
    for (const spark of state.sparks) {
      if (!spark.active) continue;
      context.globalAlpha = Math.max(0, spark.ttl / spark.maxTtl);
      context.fillStyle = spark.color;
      context.fillRect(spark.x - spark.size / 2, spark.y - spark.size / 2, spark.size, spark.size);
    }
    context.globalAlpha = 1;
  }

  function drawPopups(state) {
    for (const item of state.popups) {
      if (!item.active) continue;
      context.globalAlpha = Math.min(1, item.ttl / 0.45);
      text(item.text, item.x, item.y, item.size, item.color, 'center');
    }
    context.globalAlpha = 1;
  }

  /** Ambient embers rising from the forge; a pure function of elapsed time, so deterministic. */
  function drawEmbers(elapsed) {
    for (let index = 0; index < EMBERS; index += 1) {
      const speed = 22 + (index % 3) * 11;
      const x = (index * 137.5 + Math.sin(elapsed * 0.7 + index) * 12) % FIELD.width;
      const y = FIELD.height + 10 - ((elapsed * speed + index * 53) % (FIELD.height + 40));
      const alpha = 0.25 + 0.45 * Math.abs(Math.sin(elapsed * 3 + index * 1.7));
      context.fillStyle = `rgba(255, ${140 + (index % 3) * 30}, 60, ${alpha})`;
      context.beginPath();
      context.arc(x, y, 1.5 + (index % 3), 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawMiniAnvil(x, y, scale, lit) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = lit ? PALETTE.anvilEdge : 'rgba(125, 133, 152, 0.25)';
    context.fillRect(0, 0, 28, 5);
    context.beginPath();
    context.moveTo(6, 5);
    context.lineTo(22, 5);
    context.lineTo(20, 11);
    context.lineTo(8, 11);
    context.closePath();
    context.fill();
    context.fillRect(4, 11, 20, 4);
    context.restore();
  }

  function drawHud(state) {
    context.fillStyle = 'rgba(10, 4, 3, 0.55)';
    context.fillRect(0, 0, FIELD.width, 52);
    context.textBaseline = 'top';
    // Lives as little anvils, top-left.
    text('LIVES', 24, 16, 20, PALETTE.muted, 'left');
    for (let life = 0; life < LIVES; life += 1) {
      drawMiniAnvil(96 + life * 36, 18, 0.9, life < state.lives);
    }
    // Score, top-centre.
    text(scoreLabel(state.score), FIELD.width / 2, 8, 30, PALETTE.text, 'center');
    if (state.combo >= 2) {
      text(`COMBO x${state.multiplier}  (${state.combo} perfect)`, FIELD.width / 2, 38, 15, PALETTE.accent, 'center');
    }
    // Wave, top-right.
    text(waveLabel(state.wave), FIELD.width - 24, 16, 22, PALETTE.text, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.save();
    context.shadowColor = 'rgba(255, 122, 26, 0.5)';
    context.shadowBlur = 30;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.restore();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.furnaceCore, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 22, PALETTE.accent, 'center');
  }

  const TITLE_LINES = [
    'Strike each ingot as it crosses the glowing line.',
    'Perfect strikes build your combo multiplier — up to x5.',
    'Bonk the ember imps before they steal an ingot.',
    'Gold ingots are worth double. A cracked ingot costs a life.',
    'Move: ← → / A D or mouse    Strike: Space or click',
    '',
  ];
  const PAUSED_LINES = ['The forge waits for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the forge, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? Math.sin(state.elapsed * 47) * state.shake * 6 : 0;
    const shakeY = state.shake > 0 ? Math.cos(state.elapsed * 53) * state.shake * 4 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawWall(state.elapsed);
    drawChutes(state.elapsed);
    drawBraziers(state.elapsed);
    drawChains();
    drawAnvil();
    for (const ingot of state.ingots) if (ingot.active) drawIngot(ingot);
    for (const imp of state.imps) if (imp.active) drawImp(imp, state.elapsed);
    drawHammer(state.hammer);
    drawSparks(state);
    drawEmbers(state.elapsed);
    if (screen === SCREEN_TITLE) {
      drawHud(state);
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('EMBER FORGE', TITLE_LINES, 'Press Space or click to start');
    } else {
      drawHud(state);
      if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
      else if (screen === SCREEN_OVER) {
        OVER_LINES[0] = finalLabel(state.score);
        OVER_LINES[1] = bestLabel(best);
        OVER_LINES[2] = `Forged ${state.forged} ingots · ${state.perfects} perfect · ${state.bonks} imp${state.bonks === 1 ? '' : 's'} bonked`;
        drawPanel('GAME OVER', OVER_LINES, 'Press R to restart');
      }
    }
    // Score popups float above everything while playing, so a panel never clips
    // their text; on the game-over screen they are hidden so the final panel
    // stays clean.
    if (screen === SCREEN_PLAY) drawPopups(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
