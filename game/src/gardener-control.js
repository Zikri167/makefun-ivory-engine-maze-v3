// Gardener control: smooth acceleration, wall sliding against hedge
// segments and rotating turntable bars, wind-up dash stamina, and the
// sprinkler beds that slow your boots. Collision follows the drawn hedges.

import { cellAt, cellCenter, cellKey } from './maze-forge.js';
import { barAngle } from './bell-and-gates.js';

export function makeGardener(view, maze) {
  const c = cellCenter(view, maze.start.cx, maze.start.cy);
  return {
    x: c.x, y: c.y, vx: 0, vy: 0, r: Math.max(11, view.cell * 0.30),
    face: -Math.PI / 2, walkPhase: 0, moving: false,
    stamina: 100, dashing: false, invuln: 0, hearts: 3,
    cell: { ...maze.start },
  };
}

function hedgeSegments(G) {
  const { maze, view, bell } = G;
  const segs = [];
  const pc = cellAt(view, maze, G.player.x, G.player.y);
  for (let cy = pc.cy - 1; cy <= pc.cy + 1; cy++) {
    for (let cx = pc.cx - 1; cx <= pc.cx + 1; cx++) {
      if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) continue;
      const cell = maze.at(cx, cy);
      const x0 = view.ox + cx * view.cell;
      const y0 = view.oy + cy * view.cell;
      const x1 = x0 + view.cell;
      const y1 = y0 + view.cell;
      if (cell.n) segs.push([x0, y0, x1, y0, 7]);
      if (cell.s) segs.push([x0, y1, x1, y1, 7]);
      if (cell.w) segs.push([x0, y0, x0, y1, 7]);
      if (cell.e) segs.push([x1, y0, x1, y1, 7]);
      const bar = maze.turntables.get(cellKey(cx, cy));
      if (bar) {
        const c = cellCenter(view, cx, cy);
        const a = barAngle(bell, bar);
        const half = view.cell * 0.52;
        segs.push([
          c.x - Math.cos(a) * half, c.y - Math.sin(a) * half,
          c.x + Math.cos(a) * half, c.y + Math.sin(a) * half, 8,
        ]);
      }
    }
  }
  return segs;
}

function pushOutOfSegment(p, seg) {
  const [ax, ay, bx, by, halfThick] = seg;
  const abx = bx - ax;
  const aby = by - ay;
  const len2 = abx * abx + aby * aby || 1;
  let t = ((p.x - ax) * abx + (p.y - ay) * aby) / len2;
  t = Math.max(0, Math.min(1, t));
  const qx = ax + abx * t;
  const qy = ay + aby * t;
  let dx = p.x - qx;
  let dy = p.y - qy;
  const dist = Math.hypot(dx, dy);
  const minDist = p.r + halfThick;
  if (dist >= minDist) return;
  if (dist < 0.001) {
    dx = -aby;
    dy = abx;
    const n = Math.hypot(dx, dy) || 1;
    dx /= n;
    dy /= n;
    p.x = qx + dx * minDist;
    p.y = qy + dy * minDist;
    return;
  }
  p.x = qx + (dx / dist) * minDist;
  p.y = qy + (dy / dist) * minDist;
}

export function updateGardener(G, dt, input) {
  const p = G.player;
  const cell = cellAt(G.view, G.maze, p.x, p.y);
  const onWet = G.maze.wet.has(cellKey(cell.cx, cell.cy));
  const wantDash = input.dash && p.stamina > 1 && (input.dx !== 0 || input.dy !== 0);
  p.dashing = wantDash;
  if (wantDash) p.stamina = Math.max(0, p.stamina - 42 * dt);
  else p.stamina = Math.min(100, p.stamina + 20 * dt);

  const speed = G.view.cell * 4.6 * (onWet ? 0.55 : 1) * (wantDash ? 1.75 : 1);
  const accel = 14;
  p.vx += (input.dx * speed - p.vx) * Math.min(1, accel * dt);
  p.vy += (input.dy * speed - p.vy) * Math.min(1, accel * dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  for (let pass = 0; pass < 3; pass++) {
    for (const seg of hedgeSegments(G)) pushOutOfSegment(p, seg);
  }
  p.moving = Math.hypot(p.vx, p.vy) > 12;
  if (p.moving) {
    p.walkPhase += dt * Math.hypot(p.vx, p.vy) * 0.09;
    if (!input.mouseAim) p.face = Math.atan2(p.vy, p.vx);
  }
  if (input.mouseAim) {
    p.face = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);
  }
  p.invuln = Math.max(0, p.invuln - dt);
  p.onWet = onWet;

  const nowCell = cellAt(G.view, G.maze, p.x, p.y);
  const entered = nowCell.cx !== p.cell.cx || nowCell.cy !== p.cell.cy;
  p.cell = nowCell;
  return entered;
}
