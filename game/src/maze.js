// Maze generation and pathfinding for Lantern Labyrinth.
// A maze is a grid of cells; each cell stores a wall bitmask (N=1, E=2, S=4, W=8).
// Generation is a seeded recursive backtracker, then a few walls are braided away
// so the labyrinth has loops and shortcuts instead of only dead ends.

export const NORTH = 1, EAST = 2, SOUTH = 4, WEST = 8;
export const DIRS = [
  { dx: 0, dy: -1, wall: NORTH, opposite: SOUTH, name: 'north' },
  { dx: 1, dy: 0, wall: EAST, opposite: WEST, name: 'east' },
  { dx: 0, dy: 1, wall: SOUTH, opposite: NORTH, name: 'south' },
  { dx: -1, dy: 0, wall: WEST, opposite: EAST, name: 'west' },
];

// Small deterministic PRNG so every seed rebuilds the same labyrinth.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateMaze(width, height, seed) {
  const rng = makeRng(seed);
  const walls = new Uint8Array(width * height).fill(NORTH | EAST | SOUTH | WEST);
  const visited = new Uint8Array(width * height);
  const stack = [{ x: 0, y: height - 1 }];
  visited[(height - 1) * width] = 1;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < width && ny < height && !visited[ny * width + nx];
    });
    if (options.length === 0) { stack.pop(); continue; }
    const dir = options[Math.floor(rng() * options.length)];
    const nx = cell.x + dir.dx, ny = cell.y + dir.dy;
    walls[cell.y * width + cell.x] &= ~dir.wall;
    walls[ny * width + nx] &= ~dir.opposite;
    visited[ny * width + nx] = 1;
    stack.push({ x: nx, y: ny });
  }
  // Braid: knock through some interior walls to create loops worth exploring.
  const braids = Math.floor(width * height * 0.13);
  for (let i = 0; i < braids; i++) {
    const x = 1 + Math.floor(rng() * (width - 2));
    const y = 1 + Math.floor(rng() * (height - 2));
    const dir = DIRS[Math.floor(rng() * 4)];
    const nx = x + dir.dx, ny = y + dir.dy;
    walls[y * width + x] &= ~dir.wall;
    walls[ny * width + nx] &= ~dir.opposite;
  }
  return { width, height, walls, seed };
}

export function canMove(maze, x, y, dir) {
  return (maze.walls[y * maze.width + x] & dir.wall) === 0;
}

// Breadth-first shortest path; used for the solution, par time and click-to-walk.
export function findPath(maze, fromX, fromY, toX, toY) {
  const { width, height } = maze;
  const prev = new Int32Array(width * height).fill(-2);
  const queue = [fromY * width + fromX];
  prev[fromY * width + fromX] = -1;
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head];
    if (at === toY * width + toX) break;
    const x = at % width, y = Math.floor(at / width);
    for (const dir of DIRS) {
      if (!canMove(maze, x, y, dir)) continue;
      const next = (y + dir.dy) * width + (x + dir.dx);
      if (prev[next] === -2) { prev[next] = at; queue.push(next); }
    }
  }
  const target = toY * width + toX;
  if (prev[target] === -2) return [];
  const path = [];
  for (let at = target; at !== -1; at = prev[at]) {
    path.push({ x: at % width, y: Math.floor(at / width) });
  }
  return path.reverse();
}

// Distance of every cell from a start cell; fireflies hide in the far corners.
export function distanceField(maze, fromX, fromY) {
  const { width, height } = maze;
  const dist = new Int32Array(width * height).fill(-1);
  const queue = [fromY * width + fromX];
  dist[fromY * width + fromX] = 0;
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head];
    const x = at % width, y = Math.floor(at / width);
    for (const dir of DIRS) {
      if (!canMove(maze, x, y, dir)) continue;
      const next = (y + dir.dy) * width + (x + dir.dx);
      if (dist[next] === -1) { dist[next] = dist[at] + 1; queue.push(next); }
    }
  }
  return dist;
}
