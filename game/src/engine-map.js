// The engine map: a parchment panel that inks in only the beds you have
// actually walked near. Unexplored beds stay blank hatched paper, explored
// corridors draw as green paths with their hedge walls, and the gardener,
// the exit star, seed packets and nearby bees are marked on top.

import { cellKey } from './maze-forge.js';
import { PALETTE } from './depth-config.js';

export function chartedFraction(G) {
  return G.explored.size / (G.maze.cols * G.maze.rows);
}

export function drawEngineMap(ctx, G, x, y, w, h) {
  const { maze } = G;
  const cell = Math.min(w / maze.cols, h / maze.rows);
  const ox = x + (w - cell * maze.cols) / 2;
  const oy = y + (h - cell * maze.rows) / 2;

  ctx.save();
  ctx.fillStyle = '#f3e8c8';
  ctx.strokeStyle = PALETTE.brassDark;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.clip();

  // Blank hatched paper where you have not been.
  ctx.strokeStyle = 'rgba(138,100,20,0.16)';
  ctx.lineWidth = 1;
  for (let i = -h; i < w; i += 9) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + h, y);
    ctx.stroke();
  }

  for (const c of maze.cells) {
    if (!G.explored.has(cellKey(c.cx, c.cy))) continue;
    const px = ox + c.cx * cell;
    const py = oy + c.cy * cell;
    ctx.fillStyle = maze.wet.has(cellKey(c.cx, c.cy)) ? '#cfe8ee' : '#fdf8e9';
    ctx.fillRect(px, py, cell, cell);
    if (maze.turntables.has(cellKey(c.cx, c.cy))) {
      ctx.fillStyle = 'rgba(201,151,47,0.45)';
      ctx.beginPath();
      ctx.arc(px + cell / 2, py + cell / 2, cell * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Hedge walls of explored beds.
  ctx.strokeStyle = PALETTE.hedgeDark;
  ctx.lineWidth = Math.max(2.4, cell * 0.3);
  ctx.lineCap = 'round';
  for (const c of maze.cells) {
    if (!G.explored.has(cellKey(c.cx, c.cy))) continue;
    const px = ox + c.cx * cell;
    const py = oy + c.cy * cell;
    ctx.beginPath();
    if (c.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (c.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (c.cy === maze.rows - 1 && c.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    if (c.cx === maze.cols - 1 && c.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    ctx.stroke();
  }

  // Seed packets you have seen.
  for (const s of maze.seeds) {
    if (s.taken || !G.explored.has(cellKey(s.cx, s.cy))) continue;
    ctx.fillStyle = PALETTE.seedPink;
    ctx.beginPath();
    ctx.arc(ox + (s.cx + 0.5) * cell, oy + (s.cy + 0.5) * cell, Math.max(3, cell * 0.22), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Breadcrumb flowers.
  ctx.fillStyle = '#e8873a';
  for (const b of G.breadcrumbs) {
    ctx.beginPath();
    ctx.arc(ox + (b.cx + 0.5) * cell, oy + (b.cy + 0.5) * cell, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bees on charted ground.
  for (const bee of G.bees) {
    if (!G.explored.has(cellKey(bee.cell.cx, bee.cell.cy))) continue;
    ctx.fillStyle = '#b3402e';
    ctx.beginPath();
    ctx.arc(ox + (bee.cell.cx + 0.5) * cell, oy + (bee.cell.cy + 0.5) * cell, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Exit star is always charted: the way out is worth finding from minute one.
  const ex = ox + (maze.exit.cx + 0.5) * cell;
  const ey = oy + (maze.exit.cy + 0.5) * cell;
  drawStar(ctx, ex, ey, Math.max(7, cell * 0.55), G.exitOpen ? PALETTE.exitGreen : PALETTE.brass);
  ctx.font = '700 11px Georgia, serif';
  ctx.textAlign = 'center';
  const label = G.exitOpen ? 'EXIT OPEN' : 'EXIT';
  const tw = ctx.measureText(label).width + 12;
  const lx = Math.max(x + tw / 2 + 3, Math.min(x + w - tw / 2 - 3, ex));
  const ly = Math.max(y + 12, ey - cell * 0.85);
  ctx.fillStyle = G.exitOpen ? PALETTE.exitGreen : PALETTE.ink;
  roundRect(ctx, lx - tw / 2, ly - 9, tw, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.fillText(label, lx, ly + 4);

  // Gardener dot with a pulsing ring.
  const gx = ox + (G.player.cell.cx + 0.5) * cell;
  const gy = oy + (G.player.cell.cy + 0.5) * cell;
  const pulse = 5 + Math.sin(G.animT * 5) * 1.6;
  ctx.strokeStyle = PALETTE.seedPink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(gx, gy, pulse + 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.seedPink;
  ctx.beginPath();
  ctx.arc(gx, gy, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.restore();
}

export function drawStar(ctx, x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#fff8e6';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
