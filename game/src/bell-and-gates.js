// The bell and the rotating gates. Every bellSec the great bell tolls and
// every turntable hedge swings 90 degrees, so the route you memorised is
// only good until the next toll. The countdown and the curved preview
// arrows on each turntable tell you exactly when and which way it will turn.

export function makeBell(cfg) {
  return { phase: 0, countdown: cfg.bellSec, period: cfg.bellSec, swing: 1, tolls: 0 };
}

// Advances the bell; returns true on the frame it tolls.
export function updateBell(bell, dt) {
  bell.countdown -= dt;
  bell.swing = Math.min(1, bell.swing + dt / 0.65);
  if (bell.countdown <= 0) {
    bell.countdown += bell.period;
    bell.phase = bell.phase === 0 ? 1 : 0;
    bell.swing = 0;
    bell.tolls += 1;
    return true;
  }
  return false;
}

// Bar angle in radians for a turntable whose resting bar is `base` ('h'/'v').
// During the swing the bar eases through the diagonal, shoving nobody:
// collision follows the drawn bar, so what you see is what blocks you.
export function barAngle(bell, base) {
  const rest = (base === 'h') !== (bell.phase === 1) ? 0 : Math.PI / 2;
  if (bell.swing >= 1) return rest;
  const t = bell.swing;
  const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  return rest - (Math.PI / 2) * (1 - ease);
}

export function bellUrgent(bell) {
  return bell.countdown <= 3;
}
