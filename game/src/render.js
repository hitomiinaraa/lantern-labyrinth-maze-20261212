// All drawing for Lantern Labyrinth: the moonlit hedge maze, lantern fog,
// the filling minimap, HUD, title and win screens. Canvas 2D, no image assets.
import { NORTH, EAST, SOUTH, WEST } from './maze.js';

export const VIEW = { x: 24, y: 88, w: 828, h: 688 };
export const PANEL = { x: 876, y: 88, w: 380, h: 688 };
export const TILE = 52;
export const BUTTONS = {
  start: { x: 318, y: 566, w: 244, h: 58, label: 'Begin the night walk' },
  next: { x: 318, y: 566, w: 244, h: 58, label: 'Next labyrinth  →' },
  restart: { x: 896, y: 706, w: 108, h: 40, label: 'Restart' },
  pause: { x: 1016, y: 706, w: 108, h: 40, label: 'Pause' },
  sound: { x: 1136, y: 706, w: 100, h: 40, label: 'Sound' },
};

const INK = '#eaf6ff';
const MUTED = '#9db8d2';
const GOLD = '#ffd166';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
}

// Deterministic speckle so hedges look leafy without storing any art.
function speckle(seed) {
  const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawPanelBox(ctx, x, y, w, h) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(18,34,58,0.96)');
  grad.addColorStop(1, 'rgba(10,20,38,0.96)');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(126,200,255,0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawButton(ctx, rect, label, primary, hover) {
  const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  if (primary) { grad.addColorStop(0, hover ? '#ffe29a' : '#ffd166'); grad.addColorStop(1, '#f0a832'); }
  else { grad.addColorStop(0, hover ? '#274b73' : '#1b3557'); grad.addColorStop(1, '#12263f'); }
  ctx.fillStyle = grad;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = primary ? 'rgba(255,240,200,0.9)' : 'rgba(126,200,255,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = primary ? '#3a2403' : INK;
  ctx.font = `700 ${primary ? 20 : 16}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
}

function cameraFor(game) {
  const mazePxW = game.maze.width * TILE;
  const mazePxH = game.maze.height * TILE;
  let camX = game.player.px - VIEW.w / 2;
  let camY = game.player.py - VIEW.h / 2;
  camX = mazePxW <= VIEW.w ? (mazePxW - VIEW.w) / 2 : Math.max(-TILE, Math.min(mazePxW - VIEW.w + TILE, camX));
  camY = mazePxH <= VIEW.h ? (mazePxH - VIEW.h) / 2 : Math.max(-TILE, Math.min(mazePxH - VIEW.h + TILE, camY));
  return { camX, camY };
}

export function screenToCell(game, sx, sy) {
  const { camX, camY } = cameraFor(game);
  return {
    x: Math.floor((sx - VIEW.x + camX) / TILE),
    y: Math.floor((sy - VIEW.y + camY) / TILE),
  };
}

function drawExitGate(ctx, cx, cy, time) {
  const pulse = 0.75 + 0.25 * Math.sin(time * 2.4);
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 78);
  glow.addColorStop(0, `rgba(255,209,102,${0.55 * pulse})`);
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 80, cy - 80, 160, 160);
  // Light pillar so the gate reads as the goal from across the garden.
  const pillar = ctx.createLinearGradient(cx, cy - 150, cx, cy);
  pillar.addColorStop(0, 'rgba(255,209,102,0)');
  pillar.addColorStop(1, `rgba(255,209,102,${0.28 * pulse})`);
  ctx.fillStyle = pillar;
  ctx.fillRect(cx - 13, cy - 150, 26, 150);
  // Arch: two stone pillars, a golden curve, a glowing doorway.
  ctx.fillStyle = '#8a6a2f';
  roundRect(ctx, cx - 21, cy - 16, 9, 34, 4); ctx.fill();
  roundRect(ctx, cx + 12, cy - 16, 9, 34, 4); ctx.fill();
  const door = ctx.createLinearGradient(cx, cy - 24, cx, cy + 18);
  door.addColorStop(0, '#fff3c4');
  door.addColorStop(1, '#f5a623');
  ctx.fillStyle = door;
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy + 18);
  ctx.lineTo(cx - 13, cy - 8);
  ctx.arc(cx, cy - 8, 13, Math.PI, 0);
  ctx.lineTo(cx + 13, cy + 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy - 8, 19, Math.PI, 0);
  ctx.stroke();
  drawStar(ctx, cx, cy - 34, 9, GOLD);
  // EXIT sign pill.
  ctx.fillStyle = 'rgba(58,36,3,0.92)';
  roundRect(ctx, cx - 27, cy + 21, 54, 19, 9);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', cx, cy + 31);
}

export function drawStar(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawFirefly(ctx, cx, cy, time, seed) {
  const bob = Math.sin(time * 3 + seed * 7) * 3;
  const glow = ctx.createRadialGradient(cx, cy + bob, 1, cx, cy + bob, 26);
  glow.addColorStop(0, 'rgba(255,240,170,0.95)');
  glow.addColorStop(0.35, 'rgba(255,209,102,0.45)');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 28, cy + bob - 28, 56, 56);
  ctx.fillStyle = 'rgba(220,245,255,0.75)';
  const flap = Math.sin(time * 18 + seed * 9) * 0.5;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx, cy + bob - 3);
    ctx.rotate(side * (0.7 + flap * 0.4));
    ctx.beginPath();
    ctx.ellipse(side * 6, 0, 5.5, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath();
  ctx.arc(cx, cy + bob, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, game, sx, sy, time) {
  const bob = game.player.moving ? Math.abs(Math.sin(time * 14)) * 3 : Math.sin(time * 2.2) * 1.2;
  const face = game.player.face;
  // Lantern glow first, so it lights the hedges around the bearer.
  const glow = ctx.createRadialGradient(sx, sy, 6, sx, sy, 250);
  glow.addColorStop(0, 'rgba(255,214,120,0.34)');
  glow.addColorStop(0.5, 'rgba(255,190,90,0.13)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 255, sy - 255, 510, 510);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 17, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(sx, sy - 20, sx, sy + 18);
  cloak.addColorStop(0, '#31579e');
  cloak.addColorStop(1, '#16294f');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 21 - bob);
  ctx.quadraticCurveTo(sx + 16, sy - 6 - bob, sx + 13, sy + 17);
  ctx.quadraticCurveTo(sx, sy + 21, sx - 13, sy + 17);
  ctx.quadraticCurveTo(sx - 16, sy - 6 - bob, sx, sy - 21 - bob);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath();
  ctx.arc(sx + face.x * 2, sy - 12 - bob, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#24457e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sx, sy - 12 - bob, 9.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.stroke();
  ctx.fillStyle = '#20304a';
  ctx.beginPath();
  ctx.arc(sx + face.x * 3 - 2.6, sy - 12 - bob, 1.3, 0, Math.PI * 2);
  ctx.arc(sx + face.x * 3 + 2.6, sy - 12 - bob, 1.3, 0, Math.PI * 2);
  ctx.fill();
  // The lantern itself, held out toward the facing direction.
  const lx = sx + face.x * 17 + 8, ly = sy + 4 - bob + face.y * 6;
  ctx.strokeStyle = '#8a6a2f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx + 8, sy - 2 - bob);
  ctx.lineTo(lx, ly - 8);
  ctx.stroke();
  const lampGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 34);
  lampGlow.addColorStop(0, 'rgba(255,246,200,0.95)');
  lampGlow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(lx - 36, ly - 36, 72, 72);
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, lx - 5, ly - 8, 10, 15, 3);
  ctx.fill();
  ctx.strokeStyle = '#7a5518';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawMazeView(ctx, game, time) {
  const { camX, camY } = cameraFor(game);
  ctx.save();
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 16);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, VIEW.y, 0, VIEW.y + VIEW.h);
  sky.addColorStop(0, '#0b1a30');
  sky.addColorStop(1, '#071120');
  ctx.fillStyle = sky;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  // Moon and stars behind the garden.
  ctx.fillStyle = 'rgba(240,248,255,0.9)';
  ctx.beginPath();
  ctx.arc(VIEW.x + VIEW.w - 74, VIEW.y + 58, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(11,26,48,0.85)';
  ctx.beginPath();
  ctx.arc(VIEW.x + VIEW.w - 86, VIEW.y + 50, 20, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 70; i++) {
    const sx = VIEW.x + speckle(i * 3 + 1) * VIEW.w;
    const sy = VIEW.y + speckle(i * 3 + 2) * 190;
    ctx.fillStyle = `rgba(200,230,255,${0.25 + 0.55 * speckle(i * 3 + 3)})`;
    ctx.fillRect(sx, sy, 2, 2);
  }

  const { width, height, walls } = game.maze;
  const x0 = Math.max(0, Math.floor(camX / TILE) - 1);
  const x1 = Math.min(width - 1, Math.ceil((camX + VIEW.w) / TILE) + 1);
  const y0 = Math.max(0, Math.floor(camY / TILE) - 1);
  const y1 = Math.min(height - 1, Math.ceil((camY + VIEW.h) / TILE) + 1);
  const px = game.player.cellX, py = game.player.cellY;

  const brightness = (x, y) => {
    const dist = Math.hypot(x - px, y - py);
    const lantern = Math.max(0, 1 - dist / (game.lanternRadius + 1.6));
    const seen = game.explored[y * width + x] ? 0.62 : 0.16;
    return Math.min(1.25, seen + lantern * 0.75);
  };

  // Stone floor tiles.
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const sx = VIEW.x + x * TILE - camX, sy = VIEW.y + y * TILE - camY;
      const base = (x + y) % 2 === 0 ? '#23465e' : '#1d3d54';
      ctx.fillStyle = shade(base, brightness(x, y));
      ctx.fillRect(sx, sy, TILE, TILE);
      if (game.visited[y * width + x]) {
        ctx.fillStyle = 'rgba(255,209,102,0.16)';
        ctx.beginPath();
        ctx.arc(sx + TILE / 2, sy + TILE / 2, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Start marker.
  {
    const sx = VIEW.x + game.start.x * TILE - camX + TILE / 2;
    const sy = VIEW.y + game.start.y * TILE - camY + TILE / 2;
    ctx.strokeStyle = 'rgba(126,200,255,0.8)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sx, sy, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#a8d8ff';
    ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('START', sx, sy + 24);
  }
  // Hedge walls: thick rounded strokes, dark base then leafy top then highlight.
  const wallSegments = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const w = walls[y * width + x];
      const sx = VIEW.x + x * TILE - camX, sy = VIEW.y + y * TILE - camY;
      if (w & NORTH) wallSegments.push([sx, sy, sx + TILE, sy, x, y]);
      if (w & WEST) wallSegments.push([sx, sy, sx, sy + TILE, x, y]);
      if (y === height - 1 && (w & SOUTH)) wallSegments.push([sx, sy + TILE, sx + TILE, sy + TILE, x, y]);
      if (x === width - 1 && (w & EAST)) wallSegments.push([sx + TILE, sy, sx + TILE, sy + TILE, x, y]);
    }
  }
  ctx.lineCap = 'round';
  for (const pass of [
    { width: 17, color: '#0d2b26' },
    { width: 13, color: '#1c6b52' },
    { width: 6, color: '#2ec4a6' },
  ]) {
    ctx.lineWidth = pass.width;
    for (const [ax, ay, bx, by, cx, cy] of wallSegments) {
      ctx.strokeStyle = shade(pass.color, brightness(cx, cy));
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }
  // Leaf speckles on the hedge tops near the lantern.
  for (const [ax, ay, bx, by, cx, cy] of wallSegments) {
    if (brightness(cx, cy) < 0.55) continue;
    for (let i = 0; i < 3; i++) {
      const t = speckle(cx * 31 + cy * 17 + i * 7);
      const lx = ax + (bx - ax) * t + (speckle(i + cx) - 0.5) * 7;
      const ly = ay + (by - ay) * t + (speckle(i + cy) - 0.5) * 7;
      ctx.fillStyle = i === 0 ? 'rgba(180,255,220,0.5)' : 'rgba(46,196,166,0.55)';
      ctx.beginPath();
      ctx.arc(lx, ly, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Exit gate and fireflies drawn over the hedges so the goal always reads clearly.
  drawExitGate(ctx,
    VIEW.x + game.exit.x * TILE - camX + TILE / 2,
    VIEW.y + game.exit.y * TILE - camY + TILE / 2, time);
  for (const fly of game.fireflies) {
    if (fly.got) continue;
    drawFirefly(ctx,
      VIEW.x + fly.x * TILE - camX + TILE / 2,
      VIEW.y + fly.y * TILE - camY + TILE / 2, time, fly.x * 13 + fly.y * 7);
  }
  // Compass hint: a small gold arrow at the view edge pointing to the gate.
  if (game.state === 'play') {
    const ex = VIEW.x + game.exit.x * TILE - camX + TILE / 2;
    const ey = VIEW.y + game.exit.y * TILE - camY + TILE / 2;
    if (ex < VIEW.x || ex > VIEW.x + VIEW.w || ey < VIEW.y || ey > VIEW.y + VIEW.h) {
      const cxp = Math.max(VIEW.x + 34, Math.min(VIEW.x + VIEW.w - 34, ex));
      const cyp = Math.max(VIEW.y + 34, Math.min(VIEW.y + VIEW.h - 34, ey));
      const ang = Math.atan2(ey - cyp, ex - cxp);
      ctx.save();
      ctx.translate(cxp, cyp);
      ctx.rotate(ang);
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(16, 0); ctx.lineTo(-8, -9); ctx.lineTo(-3, 0); ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = GOLD;
      ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EXIT', cxp, cyp + 26);
    }
  }
  drawPlayer(ctx, game,
    VIEW.x + game.player.px - camX,
    VIEW.y + game.player.py - camY, time);
  // Collect bursts and drifting motes.
  for (const p of game.particles) {
    ctx.fillStyle = `rgba(255,230,150,${Math.max(0, p.life)})`;
    ctx.beginPath();
    ctx.arc(VIEW.x + p.x - camX, VIEW.y + p.y - camY, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 26; i++) {
    const mx = VIEW.x + ((speckle(i * 5 + 1) * VIEW.w + time * 9 * (0.4 + speckle(i))) % VIEW.w);
    const my = VIEW.y + speckle(i * 5 + 2) * VIEW.h + Math.sin(time + i) * 8;
    ctx.fillStyle = 'rgba(255,240,190,0.35)';
    ctx.beginPath();
    ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Gentle vignette to seat the lantern light.
  const vig = ctx.createRadialGradient(
    VIEW.x + game.player.px - camX, VIEW.y + game.player.py - camY, 240,
    VIEW.x + game.player.px - camX, VIEW.y + game.player.py - camY, 640);
  vig.addColorStop(0, 'rgba(2,6,14,0)');
  vig.addColorStop(1, 'rgba(2,6,14,0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  ctx.restore();
  ctx.strokeStyle = 'rgba(126,200,255,0.3)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 16);
  ctx.stroke();
}

function drawMinimap(ctx, game, time) {
  const mapX = PANEL.x + 20, mapY = PANEL.y + 52, mapSize = PANEL.w - 40;
  ctx.fillStyle = INK;
  ctx.font = '800 19px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MAP', mapX, PANEL.y + 26);
  ctx.fillStyle = MUTED;
  ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('fills in as you explore', mapX + 58, PANEL.y + 27);
  const pct = Math.round((game.exploredCount / (game.maze.width * game.maze.height)) * 100);
  ctx.fillStyle = GOLD;
  ctx.font = '800 19px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${pct}% explored`, PANEL.x + PANEL.w - 20, PANEL.y + 26);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#0a1526';
  roundRect(ctx, mapX - 6, mapY - 6, mapSize + 12, mapSize + 12, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(126,200,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const { width, height, walls } = game.maze;
  const cell = mapSize / Math.max(width, height);
  const ox = mapX + (mapSize - cell * width) / 2;
  const oy = mapY + (mapSize - cell * height) / 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const seen = game.explored[y * width + x];
      ctx.fillStyle = seen ? ((x + y) % 2 ? '#2a9d8f' : '#238276') : '#16233c';
      ctx.fillRect(ox + x * cell + 0.5, oy + y * cell + 0.5, cell - 1, cell - 1);
      if (!seen) {
        ctx.fillStyle = 'rgba(126,200,255,0.14)';
        ctx.fillRect(ox + x * cell + cell / 2 - 1, oy + y * cell + cell / 2 - 1, 2, 2);
      }
    }
  }
  // Hedge lines on explored cells.
  ctx.strokeStyle = 'rgba(6,32,28,0.85)';
  ctx.lineWidth = Math.max(2.2, cell * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!game.explored[y * width + x]) continue;
      const w = walls[y * width + x];
      const sx = ox + x * cell, sy = oy + y * cell;
      if (w & NORTH) { ctx.moveTo(sx, sy); ctx.lineTo(sx + cell, sy); }
      if (w & WEST) { ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + cell); }
      if (y === height - 1 && (w & SOUTH)) { ctx.moveTo(sx, sy + cell); ctx.lineTo(sx + cell, sy + cell); }
      if (x === width - 1 && (w & EAST)) { ctx.moveTo(sx + cell, sy); ctx.lineTo(sx + cell, sy + cell); }
    }
  }
  ctx.stroke();
  // Fireflies, exit star, player dot.
  for (const fly of game.fireflies) {
    if (fly.got || !game.explored[fly.y * width + fly.x]) continue;
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath();
    ctx.arc(ox + (fly.x + 0.5) * cell, oy + (fly.y + 0.5) * cell, Math.max(2.4, cell * 0.18), 0, Math.PI * 2);
    ctx.fill();
  }
  const ex = ox + (game.exit.x + 0.5) * cell, ey = oy + (game.exit.y + 0.5) * cell;
  const ring = 9 + Math.sin(time * 3) * 2;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(ex, ey, ring, 0, Math.PI * 2);
  ctx.stroke();
  drawStar(ctx, ex, ey, Math.max(7, cell * 0.42), GOLD);
  ctx.fillStyle = GOLD;
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', ex, ey + ring + 11);
  const px = ox + (game.player.px / TILE) * cell;
  const py = oy + (game.player.py / TILE) * cell;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, Math.max(5, cell * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f0a832';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('YOU', px, py - Math.max(11, cell * 0.55));
  return mapY + mapSize + 18;
}

function drawSidePanel(ctx, game, time, hover) {
  drawPanelBox(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  const belowMap = drawMinimap(ctx, game, time);
  const x = PANEL.x + 20;
  let y = belowMap + 8;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = GOLD;
  ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('★  Find the golden EXIT gate', x, y);
  y += 26;
  ctx.fillStyle = MUTED;
  ctx.font = '600 14.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Catch fireflies to widen your lantern.', x, y);
  y += 24;
  ctx.fillText('Beat par time and walk few steps for 3 stars.', x, y);
  y += 38;
  ctx.fillStyle = INK;
  ctx.font = '700 14.5px "Segoe UI", system-ui, sans-serif';
  const rows = [
    ['Move', 'WASD / arrow keys'],
    ['Walk to', 'click a corridor'],
    ['Pause · Restart', 'P · R'],
    ['Sound', 'M'],
  ];
  for (const [key, value] of rows) {
    ctx.fillStyle = '#7ec8ff';
    ctx.fillText(key, x, y);
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'right';
    ctx.fillText(value, PANEL.x + PANEL.w - 20, y);
    ctx.textAlign = 'left';
    y += 23;
  }
  drawButton(ctx, BUTTONS.restart, 'Restart', false, hover === 'restart');
  drawButton(ctx, BUTTONS.pause, game.state === 'pause' ? 'Resume' : 'Pause', false, hover === 'pause');
  drawButton(ctx, BUTTONS.sound, game.muted ? 'Muted' : 'Sound', false, hover === 'sound');
}

function drawHud(ctx, game) {
  drawPanelBox(ctx, 24, 16, 1232, 60);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '800 21px Georgia, "Times New Roman", serif';
  ctx.fillText('LANTERN LABYRINTH', 44, 47);
  ctx.fillStyle = MUTED;
  ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`LEVEL ${game.level} · ${game.spec.name}`, 44, 68 - 4);
  const stats = [
    ['TIME', formatTime(game.elapsed)],
    ['STEPS', String(game.steps)],
    ['FIREFLIES', `${game.firefliesGot} / ${game.fireflies.length}`],
    ['PAR', formatTime(game.par)],
    ['SEED', String(game.seed)],
  ];
  let x = 470;
  for (const [label, value] of stats) {
    ctx.fillStyle = '#7ec8ff';
    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(label, x, 34);
    ctx.fillStyle = INK;
    ctx.font = '800 25px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(value, x, 59);
    x += label === 'FIREFLIES' ? 168 : 150;
  }
}

function drawTitle(ctx, game, time, hover) {
  ctx.fillStyle = 'rgba(4,10,22,0.62)';
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 16);
  ctx.fill();
  const cx = VIEW.x + VIEW.w / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawStar(ctx, cx, 196, 17, GOLD);
  ctx.fillStyle = '#fff7d6';
  ctx.font = '800 64px Georgia, "Times New Roman", serif';
  ctx.shadowColor = 'rgba(255,209,102,0.55)';
  ctx.shadowBlur = 26;
  ctx.fillText('Lantern Labyrinth', cx, 262);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#a8d8ff';
  ctx.font = '600 20px Georgia, serif';
  ctx.fillText('A moonlit hedge maze. One lantern. One golden gate.', cx, 308);
  const lines = [
    'Walk with WASD or the arrow keys — or click a corridor to stroll there.',
    'Your lantern lights the hedges nearby; the map fills in as you explore.',
    'Catch fireflies to widen your light. Reach the EXIT gate fast,',
    'in few steps, against the par time — that earns three stars.',
  ];
  ctx.fillStyle = INK;
  ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, cx, 366 + i * 30));
  ctx.fillStyle = MUTED;
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`Level 1 · ${game.spec.name} · ${game.maze.width}×${game.maze.height} maze · seed ${game.seed}`, cx, 522);
  drawButton(ctx, BUTTONS.start, BUTTONS.start.label, true, hover === 'start');
  ctx.fillStyle = MUTED;
  ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('or press Enter', cx, 652);
}

function drawWin(ctx, game, time, hover) {
  ctx.fillStyle = 'rgba(4,10,22,0.55)';
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 16);
  ctx.fill();
  const box = { x: 188, y: 168, w: 500, h: 472 };
  drawPanelBox(ctx, box.x, box.y, box.w, box.h);
  const cx = box.x + box.w / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff7d6';
  ctx.font = '800 44px Georgia, "Times New Roman", serif';
  ctx.shadowColor = 'rgba(255,209,102,0.55)';
  ctx.shadowBlur = 20;
  ctx.fillText('Gate Found!', cx, box.y + 62);
  ctx.shadowBlur = 0;
  ctx.fillStyle = MUTED;
  ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`Level ${game.level} · ${game.spec.name} complete`, cx, box.y + 102);
  for (let i = 0; i < 3; i++) {
    const sx = cx + (i - 1) * 76, sy = box.y + 162;
    const earned = i < game.stars;
    const pop = earned ? 1 + Math.max(0, Math.sin(Math.min(1, (time - game.winAt) * 2 - i * 0.25) * Math.PI)) * 0.25 : 1;
    drawStar(ctx, sx, sy, 30 * pop, earned ? GOLD : 'rgba(120,150,185,0.35)');
  }
  const rows = [
    ['Your time', formatTime(game.elapsed), `par ${formatTime(game.par)}`],
    ['Steps walked', String(game.steps), `shortest ${game.solutionSteps}`],
    ['Fireflies caught', `${game.firefliesGot} / ${game.fireflies.length}`, 'half earns a star'],
    ['Map explored', `${Math.round((game.exploredCount / (game.maze.width * game.maze.height)) * 100)}%`, `seed ${game.seed}`],
  ];
  let y = box.y + 228;
  for (const [label, value, note] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = MUTED;
    ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(label, box.x + 52, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = INK;
    ctx.font = '800 21px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(value, box.x + box.w - 176, y);
    ctx.fillStyle = '#7ec8ff';
    ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(note, box.x + box.w - 158, y);
    y += 42;
  }
  drawButton(ctx, BUTTONS.next, BUTTONS.next.label, true, hover === 'next');
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(4,10,22,0.55)';
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 16);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff7d6';
  ctx.font = '800 44px Georgia, serif';
  ctx.fillText('Paused', VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2 - 24);
  ctx.fillStyle = MUTED;
  ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press P to keep walking', VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2 + 24);
}

export function drawGame(ctx, game, time, hover) {
  const bg = ctx.createLinearGradient(0, 0, 0, 800);
  bg.addColorStop(0, '#0a1830');
  bg.addColorStop(1, '#050c1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 800);
  drawHud(ctx, game);
  drawMazeView(ctx, game, time);
  drawSidePanel(ctx, game, time, hover);
  if (game.state === 'title') drawTitle(ctx, game, time, hover);
  if (game.state === 'win') drawWin(ctx, game, time, hover);
  if (game.state === 'pause') drawPause(ctx);
}
