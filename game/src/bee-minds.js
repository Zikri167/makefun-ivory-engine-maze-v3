// Guard-bee minds. Bees patrol between flower beds; spot the gardener
// within five beds and they chase along real maze routes (re-planned when
// the bell swings the turntables). A sting costs a heart, five seconds,
// and knocks you back down the corridor — a wrong turn has teeth.

import { bfsPath, cellAt, cellCenter } from './maze-forge.js';

export function makeBees(G, rng) {
  const bees = [];
  const far = G.maze.cells.filter((c) => {
    const d = Math.abs(c.cx - G.maze.start.cx) + Math.abs(c.cy - G.maze.start.cy);
    return d > G.maze.cols * 0.7;
  });
  for (let i = 0; i < G.cfg.bees; i++) {
    const home = far[Math.floor(rng() * far.length)] || G.maze.exit;
    const c = cellCenter(G.view, home.cx, home.cy);
    bees.push({
      x: c.x, y: c.y, cell: { cx: home.cx, cy: home.cy },
      path: null, pathAt: 0, mode: 'patrol', wing: rng() * 10,
      face: 0, stingCooldown: 0, rng,
    });
  }
  return bees;
}

function planTo(G, bee, target) {
  bee.path = bfsPath(G.maze, bee.cell, target, G.bell.phase);
  bee.pathAt = 0;
}

export function updateBees(G, dt, onSting) {
  const p = G.player;
  for (const bee of G.bees) {
    bee.wing += dt * 42;
    bee.stingCooldown = Math.max(0, bee.stingCooldown - dt);
    bee.cell = cellAt(G.view, G.maze, bee.x, bee.y);
    const distCells = Math.hypot(bee.cell.cx - p.cell.cx, bee.cell.cy - p.cell.cy);
    const sees = distCells <= 5;
    bee.mode = sees ? 'chase' : 'patrol';
    bee.replan = (bee.replan || 0) - dt;
    if (!bee.path || bee.pathAt >= bee.path.length || bee.replan <= 0) {
      bee.replan = sees ? 0.45 : 2.5;
      if (sees) {
        planTo(G, bee, p.cell);
      } else {
        const t = G.maze.cells[Math.floor(bee.rng() * G.maze.cells.length)];
        planTo(G, bee, { cx: t.cx, cy: t.cy });
      }
    }
    if (bee.path && bee.pathAt < bee.path.length) {
      const next = bee.path[bee.pathAt];
      const c = cellCenter(G.view, next.cx, next.cy);
      const dx = c.x - bee.x;
      const dy = c.y - bee.y;
      const dist = Math.hypot(dx, dy);
      const speed = G.view.cell * (bee.mode === 'chase' ? 3.1 : 1.9);
      if (dist < 4) {
        bee.pathAt += 1;
      } else {
        bee.x += (dx / dist) * speed * dt;
        bee.y += (dy / dist) * speed * dt;
        bee.face = Math.atan2(dy, dx);
      }
    }
    const hitDist = Math.hypot(bee.x - p.x, bee.y - p.y);
    if (hitDist < G.view.cell * 0.62 && p.invuln <= 0 && bee.stingCooldown <= 0) {
      bee.stingCooldown = 2.5;
      onSting(bee);
    }
  }
}
