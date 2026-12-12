// The Ivory Engine — main game loop and state.
// A gardener in a clockwork hedge garden: gather seed packets from the
// dead ends, unlock the domed exit gate, and escape before the guard bees
// sting you out — while every bell toll rotates the brass hedges 90°.

import { depthConfig, PALETTE } from './depth-config.js';
import { makeRng } from './seeded-random.js';
import { buildMaze, cellCenter, cellKey, fitView } from './maze-forge.js';
import { makeBell, updateBell } from './bell-and-gates.js';
import { makeGardener, updateGardener } from './gardener-control.js';
import { makeBees, updateBees } from './bee-minds.js';
import { drawWorld } from './ivory-renderer.js';
import { drawChrome } from './hud-and-panels.js';
import { chartedFraction } from './engine-map.js';
import { makeAudio } from './clockwork-audio.js';
import { stageShot } from './shot-staging.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const MAZE_AREA = { x: 24, y: 100, w: 872, h: 592 };
const audio = makeAudio();
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const baseSeed = params.get('seed') || 'ivory-engine';

const G = {
  mode: 'title',
  animT: 0,
  time: 0,
  steps: 0,
  score: 0,
  banked: 0,
  depthScore: 0,
  seedsGot: 0,
  exitOpen: false,
  stings: 0,
  shake: 0,
  explored: new Set(),
  breadcrumbs: [],
  particles: [],
  toast: null,
  cfg: depthConfig(1),
  maze: null,
  view: null,
  bell: null,
  player: null,
  bees: [],
  startDepth,
};

const input = { dx: 0, dy: 0, dash: false, mouseAim: false, mouseX: 0, mouseY: 0 };
const keys = new Set();
let lastTickSecond = -1;
let stepSoundAt = 0;

function startDepth(depth, seedText) {
  G.cfg = depthConfig(depth);
  const rng = makeRng(seedText || `${baseSeed}-depth-${depth}`);
  G.maze = buildMaze(G.cfg, rng);
  G.view = fitView(G.maze, MAZE_AREA);
  G.bell = makeBell(G.cfg);
  G.player = makeGardener(G.view, G.maze);
  G.bees = makeBees(G, rng);
  G.explored = new Set();
  G.breadcrumbs = [];
  G.particles = [];
  G.time = 0;
  G.steps = 0;
  G.seedsGot = 0;
  G.exitOpen = false;
  G.stings = 0;
  G.shake = 0;
  G.toast = null;
  revealAround(G.player.cell, 2);
  updateScore();
}

function revealAround(cell, radius) {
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

function updateScore() {
  G.score = Math.max(0, Math.round(
    G.banked + G.seedsGot * 150 + chartedFraction(G) * 400 - G.time * 1.5 - G.stings * 100,
  ));
}

function toast(text, seconds = 3.2) {
  G.toast = { text, until: G.animT + seconds };
}

function burst(x, y, colors, count = 16, shape = 'dot') {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 130;
    G.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50,
      life: 0.9, max: 0.9, color: colors[i % colors.length],
      size: 3 + Math.random() * 4, shape, rot: a,
    });
  }
}

function plantFlower() {
  if (G.mode !== 'play') return;
  const p = G.player;
  if (G.breadcrumbs.length >= 24) G.breadcrumbs.shift();
  G.breadcrumbs.push({ x: p.x, y: p.y + 6, cx: p.cell.cx, cy: p.cell.cy });
  audio.plant();
  burst(p.x, p.y, ['#e2547a', '#f2a7c3', '#57a86b'], 7, 'petal');
}

function onSting(bee) {
  const p = G.player;
  p.hearts -= 1;
  p.invuln = 2.2;
  G.stings += 1;
  G.time += 5;
  G.shake = 1;
  const dx = p.x - bee.x;
  const dy = p.y - bee.y;
  const d = Math.hypot(dx, dy) || 1;
  p.vx = (dx / d) * G.view.cell * 7;
  p.vy = (dy / d) * G.view.cell * 7;
  audio.sting();
  burst(p.x, p.y, ['#f6c945', '#b3402e'], 18);
  if (p.hearts <= 0) {
    G.mode = 'gameover';
    saveBest();
  } else {
    toast(`Stung! +5s · ${p.hearts} heart${p.hearts === 1 ? '' : 's'} left`);
  }
}

function completeDepth() {
  const parBonus = Math.max(0, Math.round((G.cfg.par - G.time) * 4));
  G.depthScore = 800 + G.seedsGot * 150 + Math.round(chartedFraction(G) * 400) +
    parBonus - G.stings * 100;
  G.banked += G.depthScore;
  G.score = G.banked;
  G.mode = 'complete';
  audio.complete();
  const c = cellCenter(G.view, G.maze.exit.cx, G.maze.exit.cy);
  burst(c.x, c.y, ['#e2547a', '#e8c15a', '#57a86b', '#f2a7c3'], 42, 'petal');
  saveBest();
}

function saveBest() {
  try {
    const best = Number(localStorage.getItem('ivory-engine-best') || 0);
    if (G.score > best) localStorage.setItem('ivory-engine-best', String(G.score));
  } catch { /* storage is a nicety, never a requirement */ }
}

function advance() {
  audio.unlock();
  if (G.mode === 'title') {
    startDepth(1);
    G.mode = 'play';
    toast('Gather seed packets from the dead ends');
  } else if (G.mode === 'complete') {
    startDepth(G.cfg.depth + 1);
    G.mode = 'play';
    toast(`Depth ${G.cfg.depth} — the bell tolls faster here`);
  } else if (G.mode === 'gameover') {
    G.banked = 0;
    startDepth(G.cfg.depth);
    G.mode = 'play';
  } else if (G.mode === 'paused') {
    G.mode = 'play';
  }
}

function readInput() {
  input.dx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) -
    (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  input.dy = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) -
    (keys.has('w') || keys.has('arrowup') ? 1 : 0);
  const len = Math.hypot(input.dx, input.dy);
  if (len > 1) {
    input.dx /= len;
    input.dy /= len;
  }
  input.dash = keys.has('shift');
}

function update(dt) {
  G.animT += dt;
  G.shake = Math.max(0, G.shake - dt * 2.4);
  for (const pt of G.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 130 * dt;
  }
  G.particles = G.particles.filter((pt) => pt.life > 0);
  if (G.mode !== 'play') return;

  G.time += dt;
  readInput();
  if (updateBell(G.bell, dt)) {
    audio.bell();
    G.shake = Math.max(G.shake, 0.35);
    for (const bee of G.bees) bee.replan = 0;
    toast('The bell tolls — the brass hedges turn!', 2.2);
  }
  const bellSecond = Math.ceil(G.bell.countdown);
  if (bellSecond <= 3 && bellSecond !== lastTickSecond) {
    lastTickSecond = bellSecond;
    audio.tick();
  }

  const wasDashing = G.player.dashing;
  const entered = updateGardener(G, dt, input);
  if (G.player.dashing && !wasDashing) audio.dash();
  if (entered) {
    G.steps += 1;
    revealAround(G.player.cell, 2);
    if (G.animT - stepSoundAt > 0.24) {
      stepSoundAt = G.animT;
      audio.step();
    }
  }
  updateBees(G, dt, onSting);
  if (G.bees.some((b) => b.mode === 'chase') && Math.random() < dt * 2.2) audio.buzz();

  // Seed packets.
  for (const s of G.maze.seeds) {
    if (s.taken) continue;
    const c = cellCenter(G.view, s.cx, s.cy);
    if (Math.hypot(c.x - G.player.x, c.y - G.player.y) < G.view.cell * 0.55) {
      s.taken = true;
      G.seedsGot += 1;
      audio.seed();
      burst(c.x, c.y, ['#e2547a', '#f2a7c3', '#e8c15a'], 20, 'petal');
      if (G.seedsGot >= G.cfg.seeds && !G.exitOpen) {
        G.exitOpen = true;
        audio.gateOpen();
        toast('The EXIT gate swings open — go!');
      } else {
        toast(`Seed packet ${G.seedsGot} of ${G.cfg.seeds} — ` +
          `${G.cfg.seeds - G.seedsGot} more unlocks the gate`);
      }
    }
  }
  // Escape through the open gate.
  if (G.exitOpen) {
    const c = cellCenter(G.view, G.maze.exit.cx, G.maze.exit.cy);
    if (Math.hypot(c.x - G.player.x, c.y - G.player.y) < G.view.cell * 0.45) {
      completeDepth();
    }
  }
  updateScore();
}

function draw() {
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillRect(0, 0, 1280, 720);
  drawWorld(ctx, G);
  // Mouse aim ring inside the garden.
  if (input.mouseAim && G.mode === 'play') {
    ctx.strokeStyle = 'rgba(180,64,46,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(input.mouseX, input.mouseY, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(input.mouseX - 13, input.mouseY);
    ctx.lineTo(input.mouseX - 5, input.mouseY);
    ctx.moveTo(input.mouseX + 5, input.mouseY);
    ctx.lineTo(input.mouseX + 13, input.mouseY);
    ctx.stroke();
  }
  drawChrome(ctx, G);
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k === ' ' ? 'space' : k);
  audio.unlock();
  if (k === 'enter') advance();
  if (k === ' ') plantFlower();
  if (k === 'p' && (G.mode === 'play' || G.mode === 'paused')) {
    G.mode = G.mode === 'play' ? 'paused' : 'play';
  }
  if (k === 'r' && G.mode === 'play') {
    startDepth(G.cfg.depth);
    toast('Depth restarted — fresh hedges, same bell');
  }
  if (k === 'm') toast(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.6);
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k === ' ' ? 'space' : k);
});
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  input.mouseX = (e.clientX - rect.left) * (1280 / rect.width);
  input.mouseY = (e.clientY - rect.top) * (720 / rect.height);
  input.mouseAim = true;
});
canvas.addEventListener('mousedown', () => {
  audio.unlock();
  if (G.mode === 'play') plantFlower();
  else advance();
});

startDepth(1);
G.mode = 'title';
if (shotName) stageShot(G, shotName);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotName) update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
