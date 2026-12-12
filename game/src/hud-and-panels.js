// HUD and panels: the top counting bar (depth, time, steps, seeds, bell,
// score), the right-hand engine-map card with the one objective line,
// wind-up stamina and controls, plus title / complete / pause panels.
// The objective is stated once, in one place, and never repeated.

import { PALETTE, depthName } from './depth-config.js';
import { chartedFraction, drawEngineMap, roundRect } from './engine-map.js';
import { drawGear, drawExitLabel } from './ivory-renderer.js';
import { bellUrgent } from './bell-and-gates.js';

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

export function drawChrome(ctx, G) {
  drawTopBar(ctx, G);
  drawSideCard(ctx, G);
  if (G.toast && G.animT < G.toast.until) drawToast(ctx, G);
  if (G.mode === 'title') drawTitlePanel(ctx, G);
  if (G.mode === 'complete') drawCompletePanel(ctx, G);
  if (G.mode === 'gameover') drawGameOverPanel(ctx, G);
  if (G.mode === 'paused') drawPausedPanel(ctx, G);
  // Keep the exit label readable even when a panel overlaps the gate.
  if (G.mode === 'title' || G.mode === 'complete') drawExitLabel(ctx, G);
}

function chip(ctx, x, label, value, color) {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(247,240,218,0.75)';
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText(label, x, 26);
  const labelW = ctx.measureText(label).width;
  ctx.fillStyle = color || '#fff8e6';
  ctx.font = '700 27px Georgia, serif';
  ctx.fillText(value, x, 58);
  return x + Math.max(ctx.measureText(value).width, labelW) + 34;
}

function drawTopBar(ctx, G) {
  const grad = ctx.createLinearGradient(0, 0, 0, 76);
  grad.addColorStop(0, '#1e5c38');
  grad.addColorStop(1, '#17452f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 76);
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(0, 76, 1280, 3);
  drawGear(ctx, 34, 38, 20, G.animT * 0.4, PALETTE.brassLight);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff8e6';
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText('THE IVORY ENGINE', 64, 40);
  ctx.fillStyle = 'rgba(247,240,218,0.8)';
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText('a clockwork hedge maze — the bell turns the garden', 65, 63);

  let x = 442;
  x = chip(ctx, x, 'DEPTH', String(G.cfg.depth), PALETTE.brassLight);
  x = chip(ctx, x, 'TIME', formatTime(G.time));
  x = chip(ctx, x, 'STEPS', String(G.steps));
  // Seed packets as little icons plus count.
  ctx.fillStyle = 'rgba(247,240,218,0.75)';
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText('SEED PACKETS', x, 26);
  for (let i = 0; i < G.cfg.seeds; i++) {
    const px = x + i * 24;
    ctx.fillStyle = i < G.seedsGot ? PALETTE.seedPink : 'rgba(255,248,230,0.28)';
    roundRect(ctx, px, 34, 19, 24, 3);
    ctx.fill();
    ctx.fillStyle = i < G.seedsGot ? '#fff8e6' : 'rgba(255,248,230,0.5)';
    ctx.beginPath();
    ctx.arc(px + 9.5, 47, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff8e6';
  ctx.font = '700 27px Georgia, serif';
  ctx.fillText(`${G.seedsGot}/${G.cfg.seeds}`, x + G.cfg.seeds * 24 + 8, 58);
  x += G.cfg.seeds * 24 + 72;

  // Bell countdown ring: the next turn of the garden, always visible.
  const urgent = bellUrgent(G.bell);
  ctx.fillStyle = 'rgba(247,240,218,0.75)';
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText('BELL IN', x, 26);
  const ringX = x + 22;
  const ringY = 46;
  ctx.strokeStyle = 'rgba(255,248,230,0.3)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(ringX, ringY, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = urgent ? '#ff7a5c' : PALETTE.brassLight;
  ctx.beginPath();
  ctx.arc(ringX, ringY, 15, -Math.PI / 2,
    -Math.PI / 2 + (G.bell.countdown / G.bell.period) * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = urgent ? '#ffb59f' : '#fff8e6';
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(G.bell.countdown)), ringX, ringY + 6);
  ctx.textAlign = 'left';
  x += 78;
  chip(ctx, x, 'SCORE', String(G.score), PALETTE.brassLight);
}

function drawSideCard(ctx, G) {
  const x = 920;
  const y = 92;
  const w = 344;
  const h = 608;
  ctx.fillStyle = PALETTE.parchment;
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 21px Georgia, serif';
  ctx.fillText('ENGINE MAP', x + 20, y + 34);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hedgeDark;
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(`${Math.round(chartedFraction(G) * 100)}% charted`, x + w - 20, y + 34);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(33,57,42,0.72)';
  ctx.font = 'italic 13.5px Georgia, serif';
  ctx.fillText(`Depth ${G.cfg.depth} · ${depthName(G.cfg.depth)} · map inks as you walk`,
    x + 20, y + 56);

  drawEngineMap(ctx, G, x + 18, y + 68, w - 36, 230);

  // The one objective line.
  const oy = y + 310;
  ctx.fillStyle = G.exitOpen ? PALETTE.exitGreen : PALETTE.ink;
  roundRect(ctx, x + 18, oy, w - 36, 44, 12);
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.font = '700 16px Georgia, serif';
  ctx.textAlign = 'center';
  const objective = G.exitOpen
    ? 'The gate is open — reach the EXIT!'
    : `Gather ${G.cfg.seeds} seeds → reach the EXIT gate`;
  ctx.fillText(objective, x + w / 2, oy + 28);

  // Hearts and wind-up stamina.
  const hy = oy + 68;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText('HEARTS', x + 20, hy);
  for (let i = 0; i < 3; i++) {
    drawHeart(ctx, x + 34 + i * 34, hy + 22, 13,
      i < G.player.hearts ? '#d6455a' : 'rgba(33,57,42,0.18)');
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('WIND-UP DASH (SHIFT)', x + 150, hy);
  ctx.fillStyle = 'rgba(33,57,42,0.15)';
  roundRect(ctx, x + 150, hy + 10, w - 188, 16, 8);
  ctx.fill();
  ctx.fillStyle = G.player.stamina > 25 ? PALETTE.brass : PALETTE.exitRed;
  roundRect(ctx, x + 150, hy + 10, Math.max(10, (w - 188) * G.player.stamina / 100), 16, 8);
  ctx.fill();
  drawGear(ctx, x + 138, hy + 18, 9, G.animT * (G.player.dashing ? 9 : 1), PALETTE.brass);

  // Bell bar: how long until the hedges turn.
  const by = hy + 56;
  const urgent = bellUrgent(G.bell);
  ctx.fillStyle = urgent ? PALETTE.exitRed : PALETTE.ink;
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText(urgent
    ? `BELL IN ${Math.ceil(G.bell.countdown)} — HEDGES TURN!`
    : `Bell turns the hedges in ${Math.ceil(G.bell.countdown)}s`, x + 20, by);
  ctx.fillStyle = 'rgba(33,57,42,0.15)';
  roundRect(ctx, x + 20, by + 10, w - 40, 12, 6);
  ctx.fill();
  ctx.fillStyle = urgent ? PALETTE.exitRed : PALETTE.hedge;
  roundRect(ctx, x + 20, by + 10,
    Math.max(8, (w - 40) * G.bell.countdown / G.bell.period), 12, 6);
  ctx.fill();

  ctx.fillStyle = 'rgba(33,57,42,0.85)';
  ctx.font = '14.5px Georgia, serif';
  const lines = [
    'WASD / arrows — walk (you slide on hedges)',
    'Mouse aims · click plants a flower marker',
    'Shift — wind-up dash · Space — plant flower',
    'Brass rings turn 90° at the bell — arrows warn',
    'Wet sprinkler beds slow you · bees sting!',
    'P pause · R restart depth · M mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 20, by + 46 + i * 20));
}

function drawHeart(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.9);
  ctx.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.7, -r * 1.2, 0, -r * 0.45);
  ctx.bezierCurveTo(r * 0.7, -r * 1.2, r * 1.5, -r * 0.1, 0, r * 0.9);
  ctx.fill();
  ctx.restore();
}

function drawToast(ctx, G) {
  ctx.font = '700 18px Georgia, serif';
  const tw = ctx.measureText(G.toast.text).width + 44;
  const x = 460 - tw / 2;
  const y = 648;
  ctx.fillStyle = 'rgba(23,69,47,0.94)';
  ctx.strokeStyle = PALETTE.brassLight;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, tw, 40, 20);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff8e6';
  ctx.textAlign = 'center';
  ctx.fillText(G.toast.text, 460, y + 27);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(251,246,231,0.96)';
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 3.5;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.stroke();
  drawGear(ctx, x + 30, y + 32, 17, 0.4, 'rgba(201,151,47,0.8)');
  drawGear(ctx, x + w - 30, y + h - 32, 17, 1.1, 'rgba(201,151,47,0.8)');
}

function drawTitlePanel(ctx, G) {
  panel(ctx, 76, 150, 520, 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 46px Georgia, serif';
  ctx.font = '700 42px Georgia, serif';
  ctx.fillText('THE IVORY ENGINE', 336, 224);
  ctx.fillStyle = PALETTE.brassDark;
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('a clockwork hedge maze in the sun', 336, 254);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '17.5px Georgia, serif';
  const lines = [
    'Gather seed packets from the dead ends to',
    'unlock the domed EXIT gate, then escape.',
    '',
    'At every bell the brass hedges turn 90° —',
    'the curved arrows show which way.',
    'Guard bees patrol and sting. Wet beds slow you.',
    'Click to plant flower markers on your route.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 336, 300 + i * 27));
  ctx.fillStyle = PALETTE.hedgeDark;
  roundRect(ctx, 176, 492, 320, 54, 27);
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.font = '700 21px Georgia, serif';
  ctx.fillText('▶  START GARDENING (Enter)', 336, 527);
}

function drawCompletePanel(ctx, G) {
  panel(ctx, 76, 150, 500, 440);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hedgeDark;
  ctx.font = '700 42px Georgia, serif';
  ctx.fillText(`DEPTH ${G.cfg.depth} ESCAPED!`, 326, 222);
  ctx.fillStyle = PALETTE.brassDark;
  ctx.font = 'italic 16.5px Georgia, serif';
  ctx.fillText('The gate sighs open. Below, the engine turns another garden…', 326, 252);
  const rows = [
    [`Time (par ${formatTime(G.cfg.par)})`, formatTime(G.time)],
    ['Steps taken', String(G.steps)],
    ['Seed packets gathered', `${G.seedsGot} / ${G.cfg.seeds}`],
    ['Engine map charted', `${Math.round(chartedFraction(G) * 100)}%`],
    ['Bell tolls survived', String(G.bell.tolls)],
    ['Bee stings', String(G.stings)],
    ['Depth score', String(G.depthScore)],
    ['Total score', String(G.score)],
  ];
  ctx.font = '18px Georgia, serif';
  rows.forEach(([label, value], i) => {
    const y = 296 + i * 31;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(33,57,42,0.85)';
    ctx.fillText(label, 120, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 19px Georgia, serif';
    ctx.fillText(value, 532, y);
    ctx.font = '18px Georgia, serif';
    ctx.strokeStyle = 'rgba(201,151,47,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(120, y + 8);
    ctx.lineTo(532, y + 8);
    ctx.stroke();
  });
  ctx.fillStyle = PALETTE.hedgeDark;
  roundRect(ctx, 156, 516, 340, 52, 26);
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.font = '700 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`▼  DESCEND TO DEPTH ${G.cfg.depth + 1} (Enter)`, 326, 549);
}

function drawGameOverPanel(ctx, G) {
  panel(ctx, 146, 190, 460, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.exitRed;
  ctx.font = '700 42px Georgia, serif';
  ctx.fillText('STUNG OUT!', 376, 268);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '18px Georgia, serif';
  ctx.fillText('The guard bees win this garden.', 376, 308);
  ctx.fillText(`Depth ${G.cfg.depth} · ${formatTime(G.time)} · ${G.steps} steps`, 376, 344);
  ctx.fillText(`Score ${G.score}`, 376, 376);
  ctx.fillStyle = PALETTE.hedgeDark;
  roundRect(ctx, 216, 420, 320, 52, 26);
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText('↻  TRY AGAIN (Enter)', 376, 453);
}

function drawPausedPanel(ctx, G) {
  panel(ctx, 236, 250, 380, 200);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 38px Georgia, serif';
  ctx.fillText('PAUSED', 426, 330);
  ctx.font = '17px Georgia, serif';
  ctx.fillText('The bell waits for no gardener… except now.', 426, 366);
  ctx.fillText('P or Enter to resume', 426, 398);
}
