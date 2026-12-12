// Ivory renderer: draws the sunlit clockwork garden — stone beds, thick
// green hedges you can read at a glance, brass turntables with preview
// arrows, the domed exit gate, guard bees and the little gardener.
// Everything is canvas shapes; there are no image assets to load.

import { cellCenter, cellKey } from './maze-forge.js';
import { barAngle, bellUrgent } from './bell-and-gates.js';
import { PALETTE } from './depth-config.js';
import { roundRect } from './engine-map.js';

function hash2(a, b) {
  let h = (a * 374761393 + b * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function drawWorld(ctx, G) {
  const { view, maze } = G;
  ctx.save();
  if (G.shake > 0) {
    const s = G.shake * 7;
    ctx.translate((hash2(Math.floor(G.animT * 40), 3) - 0.5) * s,
      (hash2(7, Math.floor(G.animT * 40)) - 0.5) * s);
  }
  drawGardenFrame(ctx, G);
  drawBeds(ctx, G);
  drawWetBeds(ctx, G);
  drawBreadcrumbs(ctx, G);
  drawStartShed(ctx, G);
  drawExitGate(ctx, G);
  for (const s of maze.seeds) if (!s.taken) drawSeedPacket(ctx, G, s);
  drawHedges(ctx, G);
  drawTurntables(ctx, G);
  drawSprinklers(ctx, G);
  for (const bee of G.bees) drawBee(ctx, G, bee);
  drawGardener(ctx, G);
  drawParticles(ctx, G);
  drawExitLabel(ctx, G);
  if (G.bell.swing < 1) drawBellRing(ctx, G);
  ctx.restore();
}

function drawGardenFrame(ctx, G) {
  const { view } = G;
  ctx.fillStyle = '#e7d9b4';
  roundRect(ctx, view.ox - 14, view.oy - 14, view.w + 28, view.h + 28, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Corner gears of the great engine, turning slowly behind the frame.
  for (const [gx, gy] of [
    [view.ox - 14, view.oy - 14], [view.ox + view.w + 14, view.oy - 14],
    [view.ox - 14, view.oy + view.h + 14], [view.ox + view.w + 14, view.oy + view.h + 14],
  ]) {
    drawGear(ctx, gx, gy, 21, G.animT * 0.25, 'rgba(201,151,47,0.85)');
  }
}

export function drawGear(ctx, x, y, r, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(r * 0.72, -r * 0.16, r * 0.42, r * 0.32);
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f7f0da';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBeds(ctx, G) {
  const { view, maze } = G;
  for (const c of maze.cells) {
    const x = view.ox + c.cx * view.cell;
    const y = view.oy + c.cy * view.cell;
    const explored = G.explored.has(cellKey(c.cx, c.cy));
    ctx.fillStyle = (c.cx + c.cy) % 2 === 0 ? PALETTE.stoneA : PALETTE.stoneB;
    if (!explored) ctx.fillStyle = (c.cx + c.cy) % 2 === 0 ? '#ece0c2' : '#e3d3ab';
    ctx.fillRect(x, y, view.cell, view.cell);
    // Pebbles and tiny sprouts, fixed per bed.
    const r1 = hash2(c.cx, c.cy);
    if (r1 > 0.55) {
      ctx.fillStyle = 'rgba(120,140,90,0.5)';
      const px = x + view.cell * (0.2 + r1 * 0.6);
      const py = y + view.cell * (0.25 + hash2(c.cy, c.cx) * 0.5);
      ctx.beginPath();
      ctx.ellipse(px, py, 3.2, 1.8, r1 * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWetBeds(ctx, G) {
  const { view, maze } = G;
  for (const key of maze.wet) {
    const [cx, cy] = key.split(',').map(Number);
    const x = view.ox + cx * view.cell;
    const y = view.oy + cy * view.cell;
    ctx.fillStyle = 'rgba(110,190,220,0.42)';
    roundRect(ctx, x + 3, y + 3, view.cell - 6, view.cell - 6, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,150,190,0.55)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const wy = y + view.cell * (0.3 + i * 0.2);
      ctx.beginPath();
      ctx.moveTo(x + 7, wy);
      ctx.quadraticCurveTo(x + view.cell / 2, wy - 4, x + view.cell - 7, wy);
      ctx.stroke();
    }
  }
}

function drawBreadcrumbs(ctx, G) {
  const colors = ['#e2547a', '#e8873a', '#8a5fc0', '#e8c15a'];
  G.breadcrumbs.forEach((b, i) => {
    ctx.strokeStyle = PALETTE.hedgeDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y + 7);
    ctx.lineTo(b.x, b.y - 2);
    ctx.stroke();
    ctx.fillStyle = colors[i % colors.length];
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + i;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 5, b.y - 5 + Math.sin(a) * 5, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(b.x, b.y - 5, 3, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawStartShed(ctx, G) {
  const base = cellCenter(G.view, G.maze.start.cx, G.maze.start.cy);
  const c = { x: base.x + G.view.cell * 0.2, y: base.y - G.view.cell * 0.18 };
  const s = G.view.cell;
  ctx.fillStyle = 'rgba(138,100,20,0.25)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + s * 0.34, s * 0.34, s * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a9743c';
  roundRect(ctx, c.x - s * 0.3, c.y - s * 0.08, s * 0.6, s * 0.42, 4);
  ctx.fill();
  ctx.fillStyle = '#7c4f24';
  ctx.beginPath();
  ctx.moveTo(c.x - s * 0.38, c.y - s * 0.06);
  ctx.lineTo(c.x, c.y - s * 0.42);
  ctx.lineTo(c.x + s * 0.38, c.y - s * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.font = `700 ${Math.max(8, s * 0.19)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('START', c.x, c.y + s * 0.16);
}

function drawExitGate(ctx, G) {
  const c = cellCenter(G.view, G.maze.exit.cx, G.maze.exit.cy);
  const s = G.view.cell;
  const open = G.exitOpen;
  const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, s * 1.15);
  glow.addColorStop(0, open ? 'rgba(90,220,140,0.55)' : 'rgba(232,193,90,0.5)');
  glow.addColorStop(1, 'rgba(232,193,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c.x, c.y, s * 1.15, 0, Math.PI * 2);
  ctx.fill();
  // Domed brass arch.
  ctx.strokeStyle = PALETTE.brassDark;
  ctx.lineWidth = Math.max(4, s * 0.11);
  ctx.beginPath();
  ctx.arc(c.x, c.y + s * 0.08, s * 0.42, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.brassLight;
  ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.beginPath();
  ctx.arc(c.x, c.y + s * 0.08, s * 0.42, Math.PI, 0);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = PALETTE.brass;
    roundRect(ctx, c.x + side * s * 0.42 - s * 0.07, c.y - s * 0.05, s * 0.14, s * 0.5, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(c.x + side * s * 0.42, c.y - s * 0.1, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // Finial star.
  ctx.fillStyle = open ? PALETTE.exitGreen : PALETTE.brass;
  ctx.beginPath();
  ctx.arc(c.x, c.y - s * 0.44, s * 0.11, 0, Math.PI * 2);
  ctx.fill();
  if (open) {
    // Doors swung wide, light spilling out.
    ctx.fillStyle = 'rgba(255,248,210,0.85)';
    roundRect(ctx, c.x - s * 0.3, c.y - s * 0.28, s * 0.6, s * 0.72, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(c.x + side * s * 0.3, c.y - s * 0.24);
      ctx.lineTo(c.x + side * s * 0.52, c.y + s * 0.02);
      ctx.lineTo(c.x + side * s * 0.3, c.y + s * 0.42);
      ctx.stroke();
    }
  } else {
    // Locked bars and a padlock.
    ctx.strokeStyle = '#5d4a1f';
    ctx.lineWidth = Math.max(3, s * 0.07);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(c.x + i * s * 0.15, c.y - s * 0.3);
      ctx.lineTo(c.x + i * s * 0.15, c.y + s * 0.44);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.exitRed;
    roundRect(ctx, c.x - s * 0.16, c.y + s * 0.02, s * 0.32, s * 0.3, 5);
    ctx.fill();
    ctx.strokeStyle = PALETTE.exitRed;
    ctx.lineWidth = Math.max(3, s * 0.07);
    ctx.beginPath();
    ctx.arc(c.x, c.y + s * 0.02, s * 0.12, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#fff8e6';
    ctx.beginPath();
    ctx.arc(c.x, c.y + s * 0.17, s * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawExitLabel(ctx, G) {
  const c = cellCenter(G.view, G.maze.exit.cx, G.maze.exit.cy);
  const open = G.exitOpen;
  const text = open
    ? 'EXIT OPEN — GO!'
    : `EXIT LOCKED · ${G.seedsGot}/${G.cfg.seeds} SEEDS`;
  ctx.font = '700 15px Georgia, serif';
  const tw = ctx.measureText(text).width + 26;
  const lx = Math.max(G.view.ox + tw / 2 + 4,
    Math.min(G.view.ox + G.view.w - tw / 2 - 4, c.x));
  let ly = c.y - G.view.cell * 1.3;
  if (ly < G.view.oy + 16) ly = c.y + G.view.cell * 1.3;
  ctx.fillStyle = open ? PALETTE.exitGreen : PALETTE.exitRed;
  ctx.strokeStyle = '#fff8e6';
  ctx.lineWidth = 2;
  roundRect(ctx, lx - tw / 2, ly - 14, tw, 28, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff8e6';
  ctx.textAlign = 'center';
  ctx.fillText(text, lx, ly + 5);
}

function drawSeedPacket(ctx, G, s) {
  const c = cellCenter(G.view, s.cx, s.cy);
  const bob = Math.sin(G.animT * 3 + s.cx * 1.7 + s.cy) * 3;
  const size = G.view.cell * 0.52;
  const glow = ctx.createRadialGradient(c.x, c.y + bob, 2, c.x, c.y + bob, size);
  glow.addColorStop(0, 'rgba(226,84,122,0.4)');
  glow.addColorStop(1, 'rgba(226,84,122,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c.x, c.y + bob, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  ctx.rotate(Math.sin(s.cx * 3.1 + s.cy) * 0.14);
  ctx.fillStyle = '#fdf3d8';
  ctx.strokeStyle = PALETTE.seedPink;
  ctx.lineWidth = 2.4;
  roundRect(ctx, -size / 2, -size * 0.38, size, size * 0.76, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.seedPink;
  ctx.fillRect(-size / 2, -size * 0.38, size, size * 0.2);
  // Sprout on the packet.
  ctx.strokeStyle = PALETTE.hedgeDark;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.26);
  ctx.quadraticCurveTo(0, size * 0.02, 0, -size * 0.08);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hedgeLight;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * size * 0.13, -size * 0.1, size * 0.14, size * 0.08, side * -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTurntables(ctx, G) {
  const { view, maze, bell } = G;
  const urgent = bellUrgent(bell);
  for (const [key, base] of maze.turntables) {
    const [cx, cy] = key.split(',').map(Number);
    const c = cellCenter(view, cx, cy);
    const r = view.cell * 0.46;
    ctx.fillStyle = 'rgba(201,151,47,0.20)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = urgent ? PALETTE.exitRed : PALETTE.brass;
    ctx.lineWidth = urgent ? 3.4 : 2.6;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.stroke();
    // Preview arrow: which way the bar will swing at the next bell.
    const a = barAngle(bell, base);
    const pulse = urgent ? 0.75 + Math.sin(G.animT * 10) * 0.25 : 0.85;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = urgent ? PALETTE.exitRed : PALETTE.brassDark;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 3;
    const startA = a + 0.5;
    const endA = a + Math.PI / 2 - 0.25;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * 0.78, startA, endA);
    ctx.stroke();
    const hx = c.x + Math.cos(endA) * r * 0.78;
    const hy = c.y + Math.sin(endA) * r * 0.78;
    const tangent = endA + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(hx + Math.cos(tangent) * 8, hy + Math.sin(tangent) * 8);
    ctx.lineTo(hx + Math.cos(tangent + 2.5) * 7, hy + Math.sin(tangent + 2.5) * 7);
    ctx.lineTo(hx + Math.cos(tangent - 2.5) * 7, hy + Math.sin(tangent - 2.5) * 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // The hedge bar itself, with brass caps and a gear hub.
    const half = view.cell * 0.52;
    const x1 = c.x - Math.cos(a) * half;
    const y1 = c.y - Math.sin(a) * half;
    const x2 = c.x + Math.cos(a) * half;
    const y2 = c.y + Math.sin(a) * half;
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.hedgeDark;
    ctx.lineWidth = view.cell * 0.34;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.hedge;
    ctx.lineWidth = view.cell * 0.24;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.brassLight;
    for (const [ex, ey] of [[x1, y1], [x2, y2]]) {
      ctx.beginPath();
      ctx.arc(ex, ey, view.cell * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.brassDark;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    drawGear(ctx, c.x, c.y, view.cell * 0.17, a * 2, PALETTE.brass);
  }
}

function drawHedges(ctx, G) {
  const { view, maze } = G;
  const segs = [];
  for (const c of maze.cells) {
    const x0 = view.ox + c.cx * view.cell;
    const y0 = view.oy + c.cy * view.cell;
    const x1 = x0 + view.cell;
    const y1 = y0 + view.cell;
    if (c.n) segs.push([x0, y0, x1, y0]);
    if (c.w) segs.push([x0, y0, x0, y1]);
    if (c.cy === maze.rows - 1 && c.s) segs.push([x0, y1, x1, y1]);
    if (c.cx === maze.cols - 1 && c.e) segs.push([x1, y0, x1, y1]);
  }
  ctx.lineCap = 'round';
  const passes = [
    [PALETTE.hedgeDark, view.cell * 0.36],
    [PALETTE.hedge, view.cell * 0.27],
    [PALETTE.hedgeLight, view.cell * 0.12],
  ];
  for (const [color, width] of passes) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of segs) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();
  }
  // Leaf flecks and the odd hedge flower.
  for (const [x0, y0, x1, y1] of segs) {
    const r = hash2(Math.round(x0), Math.round(y0));
    if (r > 0.62) {
      const t = 0.25 + r * 0.5;
      const px = x0 + (x1 - x0) * t;
      const py = y0 + (y1 - y0) * t;
      ctx.fillStyle = r > 0.9 ? '#f2a7c3' : 'rgba(190,230,170,0.85)';
      ctx.beginPath();
      ctx.arc(px, py, r > 0.9 ? 3.4 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSprinklers(ctx, G) {
  for (const sp of G.maze.sprinklers) {
    const c = cellCenter(G.view, sp.cx, sp.cy);
    const baseA = sp.phase + G.animT * 1.4;
    ctx.strokeStyle = 'rgba(90,170,215,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a = baseA + (i - 2) * 0.22;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.quadraticCurveTo(
        c.x + Math.cos(a) * G.view.cell * 0.55,
        c.y + Math.sin(a) * G.view.cell * 0.55 - 8,
        c.x + Math.cos(a) * G.view.cell * 0.95,
        c.y + Math.sin(a) * G.view.cell * 0.95,
      );
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.stroke();
  }
}

function drawBee(ctx, G, bee) {
  const s = G.view.cell;
  ctx.fillStyle = 'rgba(60,50,20,0.22)';
  ctx.beginPath();
  ctx.ellipse(bee.x, bee.y + s * 0.3, s * 0.3, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(bee.x, bee.y + Math.sin(bee.wing * 0.5) * 2);
  ctx.rotate(bee.face);
  // Wings.
  const flap = Math.sin(bee.wing) * 0.5;
  ctx.fillStyle = 'rgba(220,240,255,0.85)';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.7 + flap * 0.4));
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.26, s * 0.13, s * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Striped body.
  ctx.fillStyle = PALETTE.beeYellow;
  ctx.strokeStyle = '#8a6414';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.34, s * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#33302a';
  for (const off of [-0.16, 0.02, 0.2]) {
    ctx.fillRect(s * off - s * 0.05, -s * 0.3, s * 0.1, s * 0.6);
  }
  ctx.restore();
  // Stinger and angry face.
  ctx.fillStyle = '#33302a';
  ctx.beginPath();
  ctx.moveTo(-s * 0.34, 0);
  ctx.lineTo(-s * 0.52, -s * 0.07);
  ctx.lineTo(-s * 0.52, s * 0.07);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(s * 0.2, -s * 0.1, s * 0.09, 0, Math.PI * 2);
  ctx.arc(s * 0.2, s * 0.1, s * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = bee.mode === 'chase' ? PALETTE.exitRed : '#33302a';
  ctx.beginPath();
  ctx.arc(s * 0.24, -s * 0.1, s * 0.045, 0, Math.PI * 2);
  ctx.arc(s * 0.24, s * 0.1, s * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (bee.mode === 'chase') {
    ctx.fillStyle = PALETTE.exitRed;
    ctx.beginPath();
    ctx.arc(bee.x + s * 0.34, bee.y - s * 0.44, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff8e6';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff8e6';
    ctx.font = '700 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', bee.x + s * 0.34, bee.y - s * 0.44 + 5);
  }
}

function drawGardener(ctx, G) {
  const p = G.player;
  const s = G.view.cell;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(G.animT * 2.4) * 1.2;
  ctx.fillStyle = 'rgba(60,50,20,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + s * 0.36, s * 0.3, s * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  if (p.invuln > 0 && Math.floor(G.animT * 10) % 2 === 0) ctx.globalAlpha = 0.55;
  const fx = Math.cos(p.face);
  const fy = Math.sin(p.face);
  // Boots.
  ctx.fillStyle = '#6b4a2a';
  const step = p.moving ? Math.sin(p.walkPhase) * s * 0.14 : 0;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(
      p.x - fy * side * s * 0.14 + fx * step * side,
      p.y + s * 0.34 + fx * side * s * 0.05,
      s * 0.11, s * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Overalls body.
  ctx.fillStyle = '#2e6f8e';
  ctx.strokeStyle = '#1d4c63';
  ctx.lineWidth = 2;
  roundRect(ctx, p.x - s * 0.24, p.y - s * 0.12 - bob, s * 0.48, s * 0.5, s * 0.16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e8c15a';
  ctx.fillRect(p.x - s * 0.24, p.y + s * 0.08 - bob, s * 0.48, s * 0.07);
  // Wind-up key on the back, spinning while dashing.
  const keyA = p.dashing ? G.animT * 14 : G.animT * 1.2;
  ctx.save();
  ctx.translate(p.x - fx * s * 0.3, p.y - fy * s * 0.3 - bob);
  ctx.rotate(keyA);
  ctx.strokeStyle = PALETTE.brassDark;
  ctx.fillStyle = PALETTE.brassLight;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-s * 0.16, 0);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(-s * 0.24, side * s * 0.11, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  // Arms and watering can toward the facing direction.
  ctx.strokeStyle = '#e8b48c';
  ctx.lineWidth = s * 0.13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - bob);
  ctx.lineTo(p.x + fx * s * 0.36, p.y + fy * s * 0.36 - bob);
  ctx.stroke();
  const canX = p.x + fx * s * 0.48;
  const canY = p.y + fy * s * 0.48 - bob;
  ctx.fillStyle = '#57a86b';
  ctx.strokeStyle = PALETTE.hedgeDark;
  ctx.lineWidth = 2;
  roundRect(ctx, canX - s * 0.15, canY - s * 0.13, s * 0.3, s * 0.28, 4);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(canX + fx * s * 0.14, canY);
  ctx.lineTo(canX + fx * s * 0.34, canY + fy * s * 0.1 - s * 0.08);
  ctx.stroke();
  // Head and straw hat.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(p.x, p.y - s * 0.3 - bob, s * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33302a';
  ctx.beginPath();
  ctx.arc(p.x + fx * s * 0.1 - fy * s * 0.07, p.y - s * 0.3 - bob + fy * s * 0.1 + fx * s * 0.07, 2.2, 0, Math.PI * 2);
  ctx.arc(p.x + fx * s * 0.1 + fy * s * 0.07, p.y - s * 0.3 - bob + fy * s * 0.1 - fx * s * 0.07, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c15a';
  ctx.strokeStyle = PALETTE.brassDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - s * 0.42 - bob, s * 0.36, s * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - s * 0.5 - bob, s * 0.2, s * 0.13, 0, Math.PI, 0);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.seedPink;
  ctx.fillRect(p.x - s * 0.2, p.y - s * 0.46 - bob, s * 0.4, s * 0.06);
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, G) {
  for (const pt of G.particles) {
    const t = Math.max(0, pt.life / pt.max);
    ctx.globalAlpha = t;
    ctx.fillStyle = pt.color;
    if (pt.shape === 'petal') {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot + G.animT * 3);
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * t + 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Drifting pollen in the sunlight.
  ctx.fillStyle = 'rgba(255,240,190,0.8)';
  for (let i = 0; i < 26; i++) {
    const px = G.view.ox + ((hash2(i, 11) * G.view.w + G.animT * 14 * (0.4 + hash2(i, 12))) % G.view.w);
    const py = G.view.oy + ((hash2(i, 13) * G.view.h + Math.sin(G.animT + i) * 9 + G.view.h) % G.view.h);
    ctx.beginPath();
    ctx.arc(px, py, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBellRing(ctx, G) {
  const t = G.bell.swing;
  const cx = G.view.ox + G.view.w / 2;
  const cy = G.view.oy + 26;
  ctx.strokeStyle = `rgba(201,151,47,${0.75 * (1 - t)})`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 30 + t * 190, 0, Math.PI * 2);
  ctx.stroke();
}
