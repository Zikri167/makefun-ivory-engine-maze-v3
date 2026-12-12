// Screenshot staging: ?shot=cover|title|deep|complete builds a real,
// deterministic mid-game state through the game's own maze, pathfinding
// and reveal rules, then freezes the clock so the frame is reproducible.
// Nothing here draws anything; it only places the gardener, bees, seeds,
// breadcrumbs and explored map where honest play would have put them.

import { bfsPath, cellCenter, cellKey } from './maze-forge.js';

function reveal(G, cell, radius) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > radius) continue;
      const cx = cell.cx + dx;
      const cy = cell.cy + dy;
      if (cx >= 0 && cy >= 0 && cx < G.maze.cols && cy < G.maze.rows) {
        G.explored.add(cellKey(cx, cy));
      }
    }
  }
}

function walkTheRoute(G, fraction, radius) {
  const path = bfsPath(G.maze, G.maze.start, G.maze.exit, 0) || [G.maze.start];
  const upto = Math.max(2, Math.floor(path.length * fraction));
  for (let i = 0; i < upto; i++) reveal(G, path[i], radius);
  // Detours to seed packets ink in their dead ends too.
  for (const s of G.maze.seeds.slice(0, 2)) {
    const detour = bfsPath(G.maze, G.maze.start, s, 0);
    if (detour) for (let i = 0; i < detour.length; i += 3) reveal(G, detour[i], 0);
  }
  return { path, upto };
}

function placePlayer(G, cell) {
  const c = cellCenter(G.view, cell.cx, cell.cy);
  G.player.x = c.x;
  G.player.y = c.y;
  G.player.cell = { ...cell };
  G.player.face = -0.6;
  reveal(G, cell, 2);
}

function placeBee(G, index, cell, mode) {
  const bee = G.bees[index % G.bees.length];
  const c = cellCenter(G.view, cell.cx, cell.cy);
  bee.x = c.x;
  bee.y = c.y;
  bee.cell = { ...cell };
  bee.mode = mode;
  bee.face = 0.7;
  reveal(G, cell, 1);
}

function plantTrail(G, path, upto) {
  G.breadcrumbs = [];
  for (let i = 4; i < upto; i += 6) {
    const c = cellCenter(G.view, path[i].cx, path[i].cy);
    G.breadcrumbs.push({ x: c.x + 8, y: c.y + 10, cx: path[i].cx, cy: path[i].cy });
  }
}

function petalBurst(G, cell, count) {
  const c = cellCenter(G.view, cell.cx, cell.cy);
  const colors = ['#e2547a', '#e8c15a', '#57a86b', '#f2a7c3'];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    G.particles.push({
      x: c.x + Math.cos(a) * (18 + (i % 5) * 13),
      y: c.y + Math.sin(a) * (14 + (i % 4) * 11) - 16,
      vx: 0, vy: 0, life: 2, max: 2,
      color: colors[i % colors.length], size: 6, shape: 'petal', rot: a,
    });
  }
}

export function stageShot(G, name) {
  G.animT = 12.4;
  if (name === 'title') {
    G.startDepth(1, 'ivory-title-garden');
    const { path, upto } = walkTheRoute(G, 0.42, 1);
    placePlayer(G, path[Math.floor(upto * 0.7)]);
    plantTrail(G, path, upto);
    G.mode = 'title';
    G.score = 0;
    G.time = 0;
    G.steps = 0;
    G.bell.countdown = 12;
    return;
  }
  if (name === 'deep') {
    G.startDepth(3, 'ivory-bee-belfry');
    const { path, upto } = walkTheRoute(G, 0.7, 1);
    for (let i = 0; i < upto; i += 2) reveal(G, path[i], 2);
    const here = path[Math.floor(upto * 0.82)];
    placePlayer(G, here);
    plantTrail(G, path, upto);
    G.maze.seeds.forEach((s, i) => { s.taken = i < 3; });
    G.seedsGot = 3;
    G.player.hearts = 2;
    G.player.stamina = 46;
    G.time = 164;
    G.steps = 342;
    G.score = 2180;
    G.stings = 1;
    G.bell.countdown = 1;
    G.bell.tolls = 11;
    placeBee(G, 0, path[Math.max(0, Math.floor(upto * 0.82) - 3)], 'chase');
    placeBee(G, 1, path[Math.min(path.length - 1, upto + 4)], 'chase');
    placeBee(G, 2, { cx: 3, cy: 3 }, 'patrol');
    placeBee(G, 3, { cx: G.maze.cols - 4, cy: G.maze.rows - 4 }, 'patrol');
    G.toast = { text: 'Stung! +5s — the bees guard the deep beds', until: 99 };
    G.mode = 'play';
    return;
  }
  if (name === 'complete') {
    G.startDepth(2, 'ivory-conservatory-done');
    for (const c of G.maze.cells) G.explored.add(cellKey(c.cx, c.cy));
    // A few uncharted corners keep the map honest.
    for (const c of G.maze.cells) {
      if ((c.cx * 7 + c.cy * 13) % 17 === 0) G.explored.delete(cellKey(c.cx, c.cy));
    }
    const path = bfsPath(G.maze, G.maze.start, G.maze.exit, 0) || [G.maze.start];
    placePlayer(G, path[path.length - 2]);
    plantTrail(G, path, path.length - 1);
    G.maze.seeds.forEach((s) => { s.taken = true; });
    G.seedsGot = G.cfg.seeds;
    G.exitOpen = true;
    G.time = 132;
    G.steps = 286;
    G.stings = 1;
    G.bell.tolls = 9;
    G.bell.countdown = 8;
    G.depthScore = 2140;
    G.score = 2140;
    petalBurst(G, G.maze.exit, 26);
    G.mode = 'complete';
    return;
  }
  // Cover: mid-run in the Brass Conservatory — two seeds gathered, a bee
  // on your heels, the bell about to turn every brass hedge.
  G.startDepth(2, 'ivory-conservatory-cover');
  const { path, upto } = walkTheRoute(G, 0.66, 1);
  const hereAt = Math.floor(upto * 0.78);
  placePlayer(G, path[hereAt]);
  plantTrail(G, path, hereAt);
  G.maze.seeds.forEach((s, i) => { s.taken = i < 2; });
  G.seedsGot = 2;
  G.player.stamina = 72;
  G.time = 107;
  G.steps = 214;
  G.score = 1240;
  G.bell.countdown = 4;
  G.bell.tolls = 6;
  placeBee(G, 0, path[Math.max(0, hereAt - 5)], 'chase');
  placeBee(G, 1, { cx: G.maze.cols - 3, cy: 2 }, 'patrol');
  petalBurst(G, path[hereAt], 10);
  G.toast = { text: 'Seed packet 2 of 3 — one more unlocks the gate', until: 99 };
  G.mode = 'play';
}
