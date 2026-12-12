// Maze forging: grows a perfect hedge maze, then plants the clockwork parts —
// rotating turntable hedges, seed packets in dead ends, sprinkler-wet beds,
// and a domed exit gate far from the start. Turntables are only planted where
// the exit and every seed stay reachable in BOTH bell phases, so a route
// always exists; the bell changes which route, never whether there is one.

import { shuffled } from './seeded-random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export const cellKey = (cx, cy) => cx + ',' + cy;

export function buildMaze(cfg, rng) {
  const { cols, rows } = cfg;
  const cells = [];
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      cells.push({ cx, cy, n: true, e: true, s: true, w: true, seen: false });
    }
  }
  const at = (cx, cy) => cells[cy * cols + cx];

  // Recursive-backtracker carve: a perfect maze, one route between any two beds.
  const stack = [at(0, rows - 1)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.cx + d.dx;
      const ny = cur.cy + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !at(nx, ny).seen;
    });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const d = options[Math.floor(rng() * options.length)];
    const nxt = at(cur.cx + d.dx, cur.cy + d.dy);
    cur[d.wall] = false;
    nxt[d.opposite] = false;
    nxt.seen = true;
    stack.push(nxt);
  }
  // Knock out a few extra hedges so loops exist: wrong turns cost time,
  // they do not end the run, and bees get more than one way to reach you.
  const loops = Math.floor(cols * rows * 0.06);
  for (let i = 0; i < loops; i++) {
    const c = cells[Math.floor(rng() * cells.length)];
    const d = DIRS[Math.floor(rng() * DIRS.length)];
    const nx = c.cx + d.dx;
    const ny = c.cy + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    c[d.wall] = false;
    at(nx, ny)[d.opposite] = false;
  }

  const start = { cx: 0, cy: rows - 1 };
  const dist = bfsDistances(cols, rows, at, start, null, 0);
  let exit = { cx: cols - 1, cy: 0 };
  let best = -1;
  for (const c of cells) {
    const d = dist.get(cellKey(c.cx, c.cy)) || 0;
    if (d > best && c.cx > cols * 0.55) {
      best = d;
      exit = { cx: c.cx, cy: c.cy };
    }
  }

  const degree = (c) => DIRS.filter((d) => !c[d.wall]).length;
  const deadEnds = cells.filter(
    (c) => degree(c) === 1 && !(c.cx === start.cx && c.cy === start.cy) &&
      !(c.cx === exit.cx && c.cy === exit.cy),
  );
  const farFirst = deadEnds
    .slice()
    .sort((a, b) => (dist.get(cellKey(b.cx, b.cy)) || 0) - (dist.get(cellKey(a.cx, a.cy)) || 0));
  const seedCells = [];
  for (const c of farFirst) {
    if (seedCells.length >= cfg.seeds + 1) break;
    if (seedCells.some((s) => Math.abs(s.cx - c.cx) + Math.abs(s.cy - c.cy) < 5)) continue;
    seedCells.push({ cx: c.cx, cy: c.cy, taken: false });
  }
  for (const c of shuffled(rng, deadEnds)) {
    if (seedCells.length >= cfg.seeds + 1) break;
    if (!seedCells.some((s) => s.cx === c.cx && s.cy === c.cy)) {
      seedCells.push({ cx: c.cx, cy: c.cy, taken: false });
    }
  }

  // Turntable hedges: a brass-ringed hedge bar across one bed. Horizontal bar
  // lets you pass east-west and blocks north-south; the bell rotates it 90°.
  const reserved = new Set([
    cellKey(start.cx, start.cy),
    cellKey(exit.cx, exit.cy),
    ...seedCells.map((s) => cellKey(s.cx, s.cy)),
  ]);
  const turntables = new Map();
  const candidates = shuffled(
    rng,
    cells.filter((c) => degree(c) >= 2 && !reserved.has(cellKey(c.cx, c.cy))),
  );
  for (const c of candidates) {
    if (turntables.size >= cfg.turntables) break;
    const near = [...turntables.keys()].some((k) => {
      const [tx, ty] = k.split(',').map(Number);
      return Math.abs(tx - c.cx) + Math.abs(ty - c.cy) < 3;
    });
    if (near) continue;
    const trial = new Map(turntables);
    trial.set(cellKey(c.cx, c.cy), rng() < 0.5 ? 'h' : 'v');
    if (allReachable(cols, rows, at, start, exit, seedCells, trial)) {
      turntables.set(cellKey(c.cx, c.cy), trial.get(cellKey(c.cx, c.cy)));
    }
  }

  const wet = new Set();
  const wetCandidates = shuffled(
    rng,
    cells.filter((c) => !reserved.has(cellKey(c.cx, c.cy)) && !turntables.has(cellKey(c.cx, c.cy))),
  );
  for (const c of wetCandidates) {
    if (wet.size >= cfg.wet) break;
    wet.add(cellKey(c.cx, c.cy));
  }
  const sprinklers = [...wet]
    .filter((_, i) => i % 3 === 0)
    .map((k) => {
      const [cx, cy] = k.split(',').map(Number);
      return { cx, cy, phase: rng() * Math.PI * 2 };
    });

  return { cols, rows, cells, at, start, exit, seeds: seedCells, turntables, wet, sprinklers };
}

// Can you step from cell A into adjacent cell B in this bell phase?
// A turntable bed only admits passage along its bar's open axis.
export function passable(maze, from, to, phase) {
  const dx = to.cx - from.cx;
  const dy = to.cy - from.cy;
  const d = DIRS.find((dir) => dir.dx === dx && dir.dy === dy);
  if (!d) return false;
  if (maze.at(from.cx, from.cy)[d.wall]) return false;
  for (const cell of [from, to]) {
    const bar = maze.turntables.get(cellKey(cell.cx, cell.cy));
    if (!bar) continue;
    const horizontal = (bar === 'h') !== (phase === 1);
    if (horizontal && dy !== 0) return false;
    if (!horizontal && dx !== 0) return false;
  }
  return true;
}

export function bfsPath(maze, from, to, phase) {
  const prev = new Map([[cellKey(from.cx, from.cy), null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.cx === to.cx && cur.cy === to.cy) break;
    for (const d of DIRS) {
      const nx = cur.cx + d.dx;
      const ny = cur.cy + d.dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      const key = cellKey(nx, ny);
      if (prev.has(key)) continue;
      if (!passable(maze, cur, { cx: nx, cy: ny }, phase)) continue;
      prev.set(key, cur);
      queue.push({ cx: nx, cy: ny });
    }
  }
  if (!prev.has(cellKey(to.cx, to.cy))) return null;
  const path = [];
  let cur = to;
  while (cur) {
    path.unshift(cur);
    cur = prev.get(cellKey(cur.cx, cur.cy));
  }
  return path;
}

function bfsDistances(cols, rows, at, start, turntables, phase) {
  const maze = { cols, rows, at, turntables: turntables || new Map() };
  const dist = new Map([[cellKey(start.cx, start.cy), 0]]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    for (const d of DIRS) {
      const nx = cur.cx + d.dx;
      const ny = cur.cy + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const key = cellKey(nx, ny);
      if (dist.has(key)) continue;
      if (!passable(maze, cur, { cx: nx, cy: ny }, phase)) continue;
      dist.set(key, dist.get(cellKey(cur.cx, cur.cy)) + 1);
      queue.push({ cx: nx, cy: ny });
    }
  }
  return dist;
}

function allReachable(cols, rows, at, start, exit, seedCells, turntables) {
  for (const phase of [0, 1]) {
    const dist = bfsDistances(cols, rows, at, start, turntables, phase);
    if (!dist.has(cellKey(exit.cx, exit.cy))) return false;
    for (const s of seedCells) {
      if (!dist.has(cellKey(s.cx, s.cy))) return false;
    }
  }
  return true;
}

// Screen geometry: the whole maze always fits the play area, so the exit,
// the bees and every turntable are on screen at once — planning is the game.
export function fitView(maze, area) {
  const cell = Math.floor(Math.min(area.w / maze.cols, area.h / maze.rows));
  return {
    cell,
    ox: area.x + (area.w - cell * maze.cols) / 2,
    oy: area.y + (area.h - cell * maze.rows) / 2,
    w: cell * maze.cols,
    h: cell * maze.rows,
  };
}

export function cellCenter(view, cx, cy) {
  return { x: view.ox + (cx + 0.5) * view.cell, y: view.oy + (cy + 0.5) * view.cell };
}

export function cellAt(view, maze, x, y) {
  const cx = Math.floor((x - view.ox) / view.cell);
  const cy = Math.floor((y - view.oy) / view.cell);
  return {
    cx: Math.max(0, Math.min(maze.cols - 1, cx)),
    cy: Math.max(0, Math.min(maze.rows - 1, cy)),
  };
}
