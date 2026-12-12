// Lantern Labyrinth — game state, input and the main loop.
// You are the lantern-bearer in a moonlit hedge labyrinth: walk the maze,
// fill in the map as you explore, catch fireflies to widen your light, and
// reach the golden EXIT gate against the clock and your own step count.
import { generateMaze, findPath, distanceField, canMove, DIRS, makeRng } from './maze.js';
import { levelSpec, parSeconds, starRating } from './levels.js';
import { drawGame, screenToCell, BUTTONS, VIEW, TILE } from './render.js';
import { playStep, playBump, playFirefly, playGateOpen, playClick, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || 20261212;
const STEP_SECONDS = 0.135;

const game = {
  state: 'title',
  level: Math.max(1, Number(params.get('level')) || 1),
  seed: baseSeed,
  spec: null,
  maze: null,
  start: { x: 0, y: 0 },
  exit: { x: 0, y: 0 },
  fireflies: [],
  firefliesGot: 0,
  explored: null,
  exploredCount: 0,
  visited: null,
  player: { cellX: 0, cellY: 0, px: 0, py: 0, fromX: 0, fromY: 0, toX: 0, toY: 0, t: 1, moving: false, face: { x: 1, y: 0 } },
  steps: 0,
  elapsed: 0,
  timerRunning: false,
  frozen: false,
  par: 0,
  solutionSteps: 0,
  solution: [],
  lanternRadius: 4.6,
  particles: [],
  stars: 0,
  winAt: 0,
  muted: false,
  walkQueue: [],
};
window.__lantern = game; // handy for automated play-testing

function markExplored(cx, cy) {
  const { width, height } = game.maze;
  const r = Math.ceil(game.lanternRadius);
  for (let y = Math.max(0, cy - r); y <= Math.min(height - 1, cy + r); y++) {
    for (let x = Math.max(0, cx - r); x <= Math.min(width - 1, cx + r); x++) {
      if (Math.hypot(x - cx, y - cy) <= game.lanternRadius && !game.explored[y * width + x]) {
        game.explored[y * width + x] = 1;
        game.exploredCount++;
      }
    }
  }
}

function burst(cellX, cellY) {
  for (let i = 0; i < 22; i++) {
    const angle = (i / 22) * Math.PI * 2;
    game.particles.push({
      x: (cellX + 0.5) * TILE, y: (cellY + 0.5) * TILE,
      vx: Math.cos(angle) * (30 + Math.random() * 55),
      vy: Math.sin(angle) * (30 + Math.random() * 55) - 18,
      r: 2 + Math.random() * 2.6, life: 1,
    });
  }
}

function arriveAt(x, y) {
  game.player.cellX = x;
  game.player.cellY = y;
  game.visited[y * game.maze.width + x] = 1;
  markExplored(x, y);
  for (const fly of game.fireflies) {
    if (!fly.got && fly.x === x && fly.y === y) {
      fly.got = true;
      game.firefliesGot++;
      game.lanternRadius = Math.min(6.4, game.lanternRadius + 0.35);
      markExplored(x, y);
      burst(x, y);
      playFirefly(game.firefliesGot);
    }
  }
  if (x === game.exit.x && y === game.exit.y && game.state === 'play') {
    game.state = 'win';
    game.timerRunning = false;
    game.winAt = performance.now() / 1000;
    game.stars = starRating(game.elapsed, game.steps, game.solutionSteps,
      game.firefliesGot, game.fireflies.length, game.par);
    burst(x, y);
    playGateOpen();
  }
}

function setupLevel(level) {
  game.level = level;
  game.spec = levelSpec(level);
  game.seed = baseSeed + (level - 1) * 7919;
  const size = game.spec.size;
  game.maze = generateMaze(size, size, game.seed);
  game.start = { x: 0, y: size - 1 };
  const dist = distanceField(game.maze, game.start.x, game.start.y);
  // The gate stands at the farthest cell from the start: worth finding.
  let far = 0;
  for (let i = 0; i < dist.length; i++) if (dist[i] > dist[far]) far = i;
  game.exit = { x: far % size, y: Math.floor(far / size) };
  game.solution = findPath(game.maze, game.start.x, game.start.y, game.exit.x, game.exit.y);
  game.solutionSteps = Math.max(1, game.solution.length - 1);
  game.par = parSeconds(game.solutionSteps);
  // Fireflies hide in far, spread-out cells so detours pay off in light.
  const rng = makeRng(game.seed ^ 0x9e3779b9);
  const candidates = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = dist[y * size + x];
      if (d > game.solutionSteps * 0.35 && !(x === game.exit.x && y === game.exit.y)) {
        candidates.push({ x, y, score: d + rng() * size * 0.9 });
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  game.fireflies = [];
  for (const c of candidates) {
    if (game.fireflies.length >= game.spec.fireflies) break;
    if (game.fireflies.every((f) => Math.hypot(f.x - c.x, f.y - c.y) >= size * 0.22)) {
      game.fireflies.push({ x: c.x, y: c.y, got: false });
    }
  }
  game.firefliesGot = 0;
  game.explored = new Uint8Array(size * size);
  game.exploredCount = 0;
  game.visited = new Uint8Array(size * size);
  game.lanternRadius = game.spec.lantern;
  game.steps = 0;
  game.elapsed = 0;
  game.timerRunning = false;
  game.frozen = false;
  game.stars = 0;
  game.particles = [];
  game.walkQueue = [];
  const p = game.player;
  p.cellX = game.start.x; p.cellY = game.start.y;
  p.px = (game.start.x + 0.5) * TILE; p.py = (game.start.y + 0.5) * TILE;
  p.moving = false; p.t = 1; p.face = { x: 1, y: 0 };
  markExplored(p.cellX, p.cellY);
  game.visited[p.cellY * size + p.cellX] = 1;
}

// ---- movement -------------------------------------------------------------
const heldDirs = [];
function tryStep(dir) {
  const p = game.player;
  if (p.moving || game.state !== 'play') return false;
  p.face = { x: dir.dx, y: dir.dy };
  if (!canMove(game.maze, p.cellX, p.cellY, dir)) { playBump(); return false; }
  p.fromX = p.cellX; p.fromY = p.cellY;
  p.toX = p.cellX + dir.dx; p.toY = p.cellY + dir.dy;
  p.t = 0;
  p.moving = true;
  game.timerRunning = true;
  playStep();
  return true;
}

function stepToward(cell) {
  const p = game.player;
  const dir = DIRS.find((d) => p.cellX + d.dx === cell.x && p.cellY + d.dy === cell.y);
  return dir ? tryStep(dir) : false;
}

function update(dt) {
  if (game.timerRunning && !game.frozen && game.state === 'play') game.elapsed += dt;
  const p = game.player;
  if (p.moving) {
    p.t += dt / STEP_SECONDS;
    const t = Math.min(1, p.t);
    const ease = t * t * (3 - 2 * t);
    p.px = (p.fromX + 0.5 + (p.toX - p.fromX) * ease) * TILE;
    p.py = (p.fromY + 0.5 + (p.toY - p.fromY) * ease) * TILE;
    if (t >= 1) {
      p.moving = false;
      game.steps++;
      arriveAt(p.toX, p.toY);
    }
  } else if (game.state === 'play') {
    if (game.walkQueue.length > 0) {
      const next = game.walkQueue[0];
      if (stepToward(next)) game.walkQueue.shift();
      else game.walkQueue = [];
    } else if (heldDirs.length > 0) {
      tryStep(heldDirs[heldDirs.length - 1]);
    }
  }
  for (const particle of game.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy -= 26 * dt;
    particle.life -= dt * 0.9;
  }
  game.particles = game.particles.filter((particle) => particle.life > 0);
}

// ---- input ----------------------------------------------------------------
const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

function startPlay() {
  if (game.state === 'title') { game.state = 'play'; playClick(); }
}
function nextLevel() {
  setupLevel(game.level + 1);
  game.state = 'play';
  playClick();
}
function restartLevel() {
  const level = game.level;
  setupLevel(level);
  game.state = 'play';
  playClick();
}

window.addEventListener('keydown', (event) => {
  const dir = KEY_DIRS[event.code];
  if (dir) {
    event.preventDefault();
    game.walkQueue = [];
    if (!heldDirs.includes(dir)) heldDirs.push(dir);
    if (game.state === 'title') startPlay();
    return;
  }
  if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault();
    if (game.state === 'title') startPlay();
    else if (game.state === 'win') nextLevel();
  } else if (event.code === 'KeyP' || event.code === 'Escape') {
    if (game.state === 'play') game.state = 'pause';
    else if (game.state === 'pause') game.state = 'play';
  } else if (event.code === 'KeyR') {
    if (game.state !== 'title') restartLevel();
  } else if (event.code === 'KeyM') {
    game.muted = toggleMute();
  }
});
window.addEventListener('keyup', (event) => {
  const dir = KEY_DIRS[event.code];
  if (dir) {
    const at = heldDirs.indexOf(dir);
    if (at >= 0) heldDirs.splice(at, 1);
  }
});

let hover = null;
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 1280,
    y: ((event.clientY - rect.top) / rect.height) * 800,
  };
}
function buttonAt(point) {
  for (const [name, rect] of Object.entries(BUTTONS)) {
    if (point.x >= rect.x && point.x <= rect.x + rect.w &&
        point.y >= rect.y && point.y <= rect.y + rect.h) return name;
  }
  return null;
}
canvas.addEventListener('mousemove', (event) => { hover = buttonAt(canvasPoint(event)); });
canvas.addEventListener('click', (event) => {
  const point = canvasPoint(event);
  const button = buttonAt(point);
  if (button === 'start' && game.state === 'title') return startPlay();
  if (button === 'next' && game.state === 'win') return nextLevel();
  if (button === 'restart' && game.state !== 'title') return restartLevel();
  if (button === 'pause') {
    if (game.state === 'play') game.state = 'pause';
    else if (game.state === 'pause') game.state = 'play';
    return;
  }
  if (button === 'sound') { game.muted = toggleMute(); return; }
  if (game.state === 'title') return startPlay();
  if (game.state !== 'play') return;
  if (point.x < VIEW.x || point.x > VIEW.x + VIEW.w || point.y < VIEW.y || point.y > VIEW.y + VIEW.h) return;
  const cell = screenToCell(game, point.x, point.y);
  const { width, height } = game.maze;
  if (cell.x < 0 || cell.y < 0 || cell.x >= width || cell.y >= height) return;
  const p = game.player;
  const adjacent = Math.abs(cell.x - p.cellX) + Math.abs(cell.y - p.cellY) === 1;
  if (!adjacent && !game.explored[cell.y * width + cell.x]) { playBump(); return; }
  const path = findPath(game.maze, p.cellX, p.cellY, cell.x, cell.y);
  if (path.length > 1) {
    game.walkQueue = path.slice(1);
    game.timerRunning = true;
    playClick();
  }
});

// ---- screenshot staging ---------------------------------------------------
// ?shot=cover|explore|title|win walks the bearer along real routes through the
// game's own movement rules, so screenshots show genuine explored maps.
function walkRouteInstantly(waypoints, stopShortOfExit = 0) {
  game.state = 'play';
  let route = [];
  let from = { x: game.player.cellX, y: game.player.cellY };
  for (const target of waypoints) {
    const leg = findPath(game.maze, from.x, from.y, target.x, target.y);
    route = route.concat(leg.slice(1));
    from = target;
  }
  if (stopShortOfExit > 0) route = route.slice(0, Math.max(0, route.length - stopShortOfExit));
  for (const cell of route) {
    game.player.face = { x: Math.sign(cell.x - game.player.cellX), y: Math.sign(cell.y - game.player.cellY) };
    game.steps++;
    game.player.px = (cell.x + 0.5) * TILE;
    game.player.py = (cell.y + 0.5) * TILE;
    arriveAt(cell.x, cell.y);
    if (game.state === 'win') break;
  }
  game.elapsed = game.steps * 0.72;
  game.timerRunning = game.state === 'play';
  game.frozen = true;
}

function stageShot(kind) {
  // Prefer fireflies that cost the smallest detour from the true solution.
  const detour = (fly) =>
    findPath(game.maze, game.start.x, game.start.y, fly.x, fly.y).length +
    findPath(game.maze, fly.x, fly.y, game.exit.x, game.exit.y).length;
  const flies = [...game.fireflies].sort((a, b) => detour(a) - detour(b));
  if (kind === 'title') {
    game.state = 'title';
  } else if (kind === 'cover') {
    walkRouteInstantly([flies[0], game.exit], 4);
  } else if (kind === 'explore') {
    const mid = game.solution[Math.floor(game.solution.length * 0.4)];
    walkRouteInstantly([flies[0], mid]);
  } else if (kind === 'win') {
    walkRouteInstantly([flies[0], flies[1], flies[2], flies[3], game.exit]);
    game.elapsed = Math.round(game.par * 0.92 * 10) / 10;
    game.stars = starRating(game.elapsed, game.steps, game.solutionSteps,
      game.firefliesGot, game.fireflies.length, game.par);
    game.winAt = performance.now() / 1000 - 2;
  }
}

// ---- boot and loop ----------------------------------------------------------
setupLevel(game.level);
const shot = params.get('shot');
if (shot) stageShot(shot);
game.muted = isMuted();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawGame(ctx, game, now / 1000, hover);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
