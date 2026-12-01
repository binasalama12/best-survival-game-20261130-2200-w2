import { createRng, range } from "./rng.js";
import { VIEW_W, VIEW_H } from "./config.js";

export function createSnow(seed, count) {
  const rng = createRng(seed * 977 + 41);
  const flakes = [];
  for (let i = 0; i < count; i++) {
    flakes.push({
      x: range(rng, 0, VIEW_W),
      y: range(rng, 0, VIEW_H),
      r: range(rng, 1, 3.2),
      speed: range(rng, 28, 78),
      sway: range(rng, 0, Math.PI * 2),
      swaySpeed: range(rng, 0.6, 1.8),
    });
  }
  return { flakes, t: 0 };
}

export function stepSnow(state, dt, windT) {
  state.t += dt;
  const wind = Math.sin(windT * 0.4) * 18;
  for (const f of state.flakes) {
    f.y += f.speed * dt;
    f.x += (Math.sin(state.t * f.swaySpeed + f.sway) * 14 + wind) * dt;
    if (f.y > VIEW_H + 4) { f.y = -4; f.x = (f.x * 7 + 131) % VIEW_W; }
    if (f.x > VIEW_W + 4) f.x = -4;
    if (f.x < -4) f.x = VIEW_W + 4;
  }
}

export function drawSnow(ctx, state) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (const f of state.flakes) {
    ctx.globalAlpha = 0.35 + f.r * 0.18;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
