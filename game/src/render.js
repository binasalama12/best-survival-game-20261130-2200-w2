import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, PALETTE, COSTS, FIRE_LIGHT, SHELTER_RADIUS } from "./config.js";
import { phaseOf, darknessOf, nearestNode } from "./world.js";
import { drawSnow } from "./weather.js";
import { createRng } from "./rng.js";

function lerp(a, b, f) { return a + (b - a) * f; }
function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function mix(h1, h2, f) {
  const a = hexRgb(h1), b = hexRgb(h2);
  return `rgb(${Math.round(lerp(a[0], b[0], f))},${Math.round(lerp(a[1], b[1], f))},${Math.round(lerp(a[2], b[2], f))})`;
}
function skyColor(state) {
  const p = phaseOf(state);
  if (p.name === "day") return PALETTE.skyDay;
  if (p.name === "dusk") return mix("#e8915a", PALETTE.skyDusk, p.f);
  return PALETTE.skyNight;
}

let driftCache = null;
function getDrifts() {
  if (driftCache) return driftCache;
  const rng = createRng(4242);
  driftCache = [];
  for (let i = 0; i < 90; i++) driftCache.push({ x: rng() * WORLD_W, y: rng() * WORLD_H, r: 30 + rng() * 90, a: 0.10 + rng() * 0.14 });
  for (let i = 0; i < 500; i++) driftCache.push({ x: rng() * WORLD_W, y: rng() * WORLD_H, r: 1.5 + rng() * 2, speck: true, a: 0.25 });
  return driftCache;
}

function drawPine(ctx, n) {
  const { x, y } = n;
  ctx.fillStyle = "#6b4a2a"; ctx.fillRect(x - 4, y - 6, 8, 16);
  const tiers = [[30, -18], [24, -34], [17, -48]];
  ctx.fillStyle = PALETTE.pine;
  for (const [w, ty] of tiers) {
    ctx.beginPath(); ctx.moveTo(x - w, y + ty + 18); ctx.lineTo(x + w, y + ty + 18); ctx.lineTo(x, y + ty - 8); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (const [w, ty] of tiers) {
    ctx.beginPath(); ctx.moveTo(x - w * 0.55, y + ty + 10); ctx.lineTo(x + w * 0.55, y + ty + 10); ctx.lineTo(x, y + ty - 6); ctx.closePath(); ctx.fill();
  }
  if (n.left <= 0) { ctx.fillStyle = "rgba(20,60,55,0.35)"; ctx.beginPath(); ctx.arc(x, y - 20, 26, 0, 7); ctx.fill(); }
}
function drawRock(ctx, n) {
  const { x, y } = n;
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 8); ctx.lineTo(x - 14, y - 20); ctx.lineTo(x + 6, y - 30); ctx.lineTo(x + 24, y - 8); ctx.lineTo(x + 20, y + 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#cfe3f5";
  ctx.beginPath(); ctx.moveTo(x - 14, y - 20); ctx.lineTo(x + 6, y - 30); ctx.lineTo(x + 16, y - 16); ctx.lineTo(x - 4, y - 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.ellipse(x + 1, y - 27, 12, 5, 0, 0, 7); ctx.fill();
}
function drawBush(ctx, n) {
  const { x, y } = n;
  ctx.fillStyle = "#2e6b5e";
  ctx.beginPath(); ctx.arc(x - 12, y, 14, 0, 7); ctx.arc(x + 12, y, 14, 0, 7); ctx.arc(x, y - 8, 16, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.beginPath(); ctx.ellipse(x, y - 18, 15, 5, 0, 0, 7); ctx.fill();
  if (n.left > 0) {
    ctx.fillStyle = PALETTE.berry;
    const pts = [[-12, -6], [0, -14], [12, -4], [-4, 2], [8, -12]];
    for (const [dx, dy] of pts) { ctx.beginPath(); ctx.arc(x + dx, y + dy, 3.6, 0, 7); ctx.fill(); }
  }
}
function drawFire(ctx, s, dark) {
  const flick = Math.sin(s.t * 11) * 3 + Math.sin(s.t * 23) * 2;
  const g = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, FIRE_LIGHT);
  g.addColorStop(0, "rgba(255,179,71,0.5)"); g.addColorStop(1, "rgba(255,179,71,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, FIRE_LIGHT, 0, 7); ctx.fill();
  ctx.fillStyle = "#8fa0ae";
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * 16, s.y + Math.sin(a) * 8, 5, 0, 7); ctx.fill(); }
  ctx.fillStyle = "#5a4632"; ctx.fillRect(s.x - 12, s.y - 2, 24, 4);
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath(); ctx.moveTo(s.x - 9, s.y + 2); ctx.quadraticCurveTo(s.x, s.y - 24 - flick, s.x + 9, s.y + 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.fire;
  ctx.beginPath(); ctx.moveTo(s.x - 5, s.y + 2); ctx.quadraticCurveTo(s.x, s.y - 14 - flick, s.x + 5, s.y + 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(200,200,200,0.35)";
  ctx.beginPath(); ctx.arc(s.x + Math.sin(s.t * 2) * 4, s.y - 34 - (s.t * 9 % 22), 5, 0, 7); ctx.fill();
}
function drawWall(ctx, s) {
  ctx.fillStyle = "#eef4fa"; ctx.strokeStyle = "#b9cfe2"; ctx.lineWidth = 2;
  ctx.fillRect(s.x - 22, s.y - 18, 44, 22); ctx.strokeRect(s.x - 22, s.y - 18, 44, 22);
  ctx.beginPath(); ctx.moveTo(s.x, s.y - 18); ctx.lineTo(s.x, s.y + 4); ctx.moveTo(s.x - 22, s.y - 7); ctx.lineTo(s.x + 22, s.y - 7); ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(s.x, s.y - 18, 22, 5, 0, 0, 7); ctx.fill();
}
function drawShelter(ctx, s) {
  ctx.fillStyle = "rgba(168,220,245,0.18)";
  ctx.beginPath(); ctx.arc(s.x, s.y, SHELTER_RADIUS, 0, 7); ctx.fill();
  ctx.fillStyle = "#eef4fa"; ctx.strokeStyle = "#b9cfe2"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(s.x, s.y + 6, 34, Math.PI, 0); ctx.lineTo(s.x + 34, s.y + 6); ctx.lineTo(s.x - 34, s.y + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#233448";
  ctx.beginPath(); ctx.arc(s.x, s.y + 6, 11, Math.PI, 0); ctx.lineTo(s.x + 11, s.y + 6); ctx.lineTo(s.x - 11, s.y + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(s.x, s.y - 28, 20, 6, 0, 0, 7); ctx.fill();
}
function drawWolf(ctx, c, night) {
  const f = c.face || 1;
  ctx.save(); ctx.translate(c.x, c.y); ctx.scale(f, 1);
  ctx.fillStyle = c.hitT > 0 ? "#ffffff" : PALETTE.wolf;
  ctx.beginPath(); ctx.ellipse(0, -12, 24, 11, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(24, -18, 10, 7, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(18, -24); ctx.lineTo(21, -32); ctx.lineTo(24, -24); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(26, -24); ctx.lineTo(29, -32); ctx.lineTo(32, -24); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.wolfShade; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-22, -14); ctx.quadraticCurveTo(-34, -20, -36, -8); ctx.stroke();
  ctx.strokeStyle = c.hitT > 0 ? "#ffffff" : PALETTE.wolf; ctx.lineWidth = 4;
  for (const lx of [-14, -4, 10, 18]) { ctx.beginPath(); ctx.moveTo(lx, -4); ctx.lineTo(lx, 6); ctx.stroke(); }
  ctx.restore();
  if (night) {
    ctx.fillStyle = "#5ff2ff";
    ctx.beginPath(); ctx.arc(c.x + (c.face || 1) * 27, c.y - 19, 2.4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(c.x + (c.face || 1) * 21, c.y - 19, 2.4, 0, 7); ctx.fill();
  }
  ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(c.x - 16, c.y - 42, 32, 5);
  ctx.fillStyle = "#e8453c"; ctx.fillRect(c.x - 16, c.y - 42, 32 * Math.max(0, c.hp / 30), 5);
}
function drawPlayer(ctx, p, state) {
  const bob = Math.sin(p.walkT) * 2;
  ctx.save(); ctx.translate(p.x, p.y + bob * 0.3);
  ctx.fillStyle = "rgba(60,90,120,0.3)"; ctx.beginPath(); ctx.ellipse(0, 12, 14, 5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#3a2c22";
  ctx.fillRect(-8, 4, 6, 10); ctx.fillRect(3, 4, 6, 10);
  ctx.fillStyle = "#2e6f8e";
  ctx.beginPath(); ctx.moveTo(-11, 6); ctx.lineTo(-9, -12); ctx.quadraticCurveTo(0, -16, 9, -12); ctx.lineTo(11, 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#f2e6d5"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-9, -10); ctx.lineTo(9, -10); ctx.stroke();
  ctx.fillStyle = "#eec39a"; ctx.beginPath(); ctx.arc(0, -18, 8, 0, 7); ctx.fill();
  ctx.fillStyle = "#f7f2e8";
  ctx.beginPath(); ctx.arc(0, -19, 10, Math.PI, 0); ctx.fill();
  ctx.fillRect(-10, -21, 20, 4);
  ctx.fillStyle = "#17324a";
  ctx.beginPath(); ctx.arc(3 * p.face, -18, 1.6, 0, 7); ctx.fill();
  if (p.swingT > 0) {
    const f = 1 - p.swingT / 0.28;
    const a = -1.1 + f * 1.9;
    ctx.strokeStyle = "#8a6a44"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(p.face * 10, -6);
    ctx.lineTo(p.face * (10 + Math.cos(a) * 26), -6 + Math.sin(a) * 26); ctx.stroke();
    ctx.fillStyle = "#9fb2c4";
    ctx.beginPath(); ctx.arc(p.face * (10 + Math.cos(a) * 30), -6 + Math.sin(a) * 30, 6, 0, 7); ctx.fill();
  }
  if (p.hitT > 0) { ctx.fillStyle = "rgba(232,69,60,0.3)"; ctx.beginPath(); ctx.arc(0, -8, 20, 0, 7); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = "#17324a"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("Sella", p.x, p.y - 36);
}

export function drawScene(ctx, state) {
  const cam = state.cam;
  const dark = darknessOf(state);
  // sky band + ground
  ctx.fillStyle = skyColor(state);
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = PALETTE.snow;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  for (const d of getDrifts()) {
    if (d.x < cam.x - 120 || d.x > cam.x + VIEW_W + 120 || d.y < cam.y - 120 || d.y > cam.y + VIEW_H + 120) continue;
    ctx.fillStyle = d.speck ? `rgba(140,170,200,${d.a})` : `rgba(150,180,215,${d.a})`;
    ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.speck ? d.r : d.r * 0.45, 0, 0, 7); ctx.fill();
  }
  // sun / moon
  const p = phaseOf(state);
  ctx.restore();
  if (p.name === "day") {
    ctx.fillStyle = "#fff3b0"; ctx.beginPath(); ctx.arc(1120, 84, 30, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(255,243,176,0.3)"; ctx.beginPath(); ctx.arc(1120, 84, 46, 0, 7); ctx.fill();
  } else if (p.name === "night") {
    ctx.fillStyle = "#eef2ff"; ctx.beginPath(); ctx.arc(1120, 84, 22, 0, 7); ctx.fill();
    ctx.fillStyle = skyColor(state); ctx.beginPath(); ctx.arc(1132, 76, 19, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffffff";
    const srng = createRng(99);
    for (let i = 0; i < 60; i++) { ctx.globalAlpha = 0.4 + srng() * 0.6; ctx.fillRect(srng() * VIEW_W, srng() * 200, 2, 2); }
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = "#ffb347"; ctx.beginPath(); ctx.arc(1120, 110, 26, 0, 7); ctx.fill();
  }
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  const items = [];
  for (const n of state.nodes) items.push({ y: n.y, fn: () => (n.kind === "pine" ? drawPine(ctx, n) : n.kind === "rock" ? drawRock(ctx, n) : drawBush(ctx, n)) });
  for (const s of state.structures) items.push({ y: s.y, fn: () => (s.kind === "fire" ? drawFire(ctx, s, dark) : s.kind === "wall" ? drawWall(ctx, s) : drawShelter(ctx, s)) });
  for (const d of state.drops) items.push({ y: d.y, fn: () => { ctx.fillStyle = PALETTE.berry; ctx.beginPath(); ctx.arc(d.x, d.y, 5, 0, 7); ctx.fill(); } });
  for (const c of state.creatures) items.push({ y: c.y, fn: () => drawWolf(ctx, c, p.name === "night") });
  items.push({ y: state.player.y, fn: () => drawPlayer(ctx, state.player, state) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.fn();
  // gather ring
  const node = nearestNode(state);
  if (node && node.gatherT > 0) {
    ctx.strokeStyle = "#17324a"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(node.x, node.y - 30, 13, -Math.PI / 2, -Math.PI / 2 + (node.gatherT / 0.55) * Math.PI * 2); ctx.stroke();
  }
  for (const pt of state.particles) {
    ctx.globalAlpha = 1 - pt.t / pt.life; ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // night overlay with light cut-outs
  if (dark > 0.02) {
    ctx.save();
    ctx.fillStyle = `rgba(6,12,28,${dark})`;
    ctx.beginPath(); ctx.rect(0, 0, VIEW_W, VIEW_H);
    for (const s of state.structures) if (s.kind === "fire") { ctx.moveTo(s.x - cam.x + FIRE_LIGHT, s.y - cam.y); ctx.arc(s.x - cam.x, s.y - cam.y, FIRE_LIGHT, 0, 7); }
    ctx.moveTo(state.player.x - cam.x + 62, state.player.y - cam.y);
    ctx.arc(state.player.x - cam.x, state.player.y - cam.y, 62, 0, 7);
    ctx.fill("evenodd");
    ctx.restore();
  }
  drawSnow(ctx, state.snow);
  // floaters
  ctx.save(); ctx.translate(-cam.x, -cam.y);
  ctx.font = "bold 16px sans-serif"; ctx.textAlign = "center";
  for (const f of state.floaters) {
    ctx.globalAlpha = 1 - f.t / f.life;
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
  // frost vignette
  if (state.player.warmth < 35) {
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 240, VIEW_W / 2, VIEW_H / 2, 640);
    g.addColorStop(0, "rgba(180,225,255,0)"); g.addColorStop(1, `rgba(180,225,255,${0.55 * (1 - state.player.warmth / 35)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.strokeStyle = "rgba(230,245,255,0.7)"; ctx.lineWidth = 10; ctx.strokeRect(0, 0, VIEW_W, VIEW_H);
  }
  drawHud(ctx, state);
}

function bar(ctx, x, y, w, val, color, label) {
  ctx.fillStyle = "rgba(10,20,35,0.72)"; ctx.fillRect(x - 6, y - 16, w + 12, 24);
  ctx.fillStyle = "#2a3646"; ctx.fillRect(x, y - 5, w, 10);
  ctx.fillStyle = color; ctx.fillRect(x, y - 5, w * Math.max(0, Math.min(1, val / 100)), 10);
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "left";
  ctx.fillText(label + " " + Math.ceil(val), x, y - 8 + 0);
  ctx.fillText("", x, y);
}

export function drawHud(ctx, state) {
  const p = state.player;
  bar(ctx, 18, 30, 190, p.hp, PALETTE.health, "HEALTH");
  bar(ctx, 18, 62, 190, p.hunger, PALETTE.hunger, "HUNGER");
  bar(ctx, 18, 94, 190, p.warmth, PALETTE.warmth, "WARMTH");
  // day disc top-right
  const ph = phaseOf(state);
  ctx.fillStyle = "rgba(10,20,35,0.72)"; ctx.beginPath(); ctx.arc(1196, 52, 36, 0, 7); ctx.fill();
  ctx.fillStyle = ph.name === "night" ? "#eef2ff" : ph.name === "dusk" ? "#ffb347" : "#fff3b0";
  ctx.beginPath(); ctx.arc(1196, 46, 15, 0, 7); ctx.fill();
  if (ph.name === "night") { ctx.fillStyle = "rgba(10,20,35,0.72)"; ctx.beginPath(); ctx.arc(1203, 41, 12, 0, 7); ctx.fill(); }
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 14px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("Day " + state.day, 1196, 82);
  // inventory slots bottom-center
  const slots = [
    { label: "Wood", n: state.inv.wood, key: "", color: "#a97c50" },
    { label: "Stone", n: state.inv.stone, key: "", color: "#9fb2c4" },
    { label: "Food", n: state.inv.food, key: "Q eat", color: PALETTE.berry },
    { label: "Fire Pit", n: COSTS.fire.wood + "w " + COSTS.fire.stone + "s", key: "1", color: PALETTE.fire },
    { label: "Wall", n: COSTS.wall.wood + "w", key: "2", color: "#eef4fa" },
    { label: "Shelter/Axe", n: state.inv.axe ? "AXE OK" : "3 / 4", key: "3-4", color: "#cfe3f5" },
  ];
  const sw = 92, total = slots.length * (sw + 8) - 8, sx = (VIEW_W - total) / 2, sy = VIEW_H - 74;
  slots.forEach((s, i) => {
    const x = sx + i * (sw + 8);
    ctx.fillStyle = "rgba(10,20,35,0.78)"; ctx.fillRect(x, sy, sw, 62);
    ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1; ctx.strokeRect(x, sy, sw, 62);
    ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(x + sw / 2, sy + 20, 9, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(String(s.n), x + sw / 2, sy + 46);
    ctx.font = "10px sans-serif"; ctx.fillStyle = "#cfe0ee";
    ctx.fillText(s.label + (s.key ? " [" + s.key + "]" : ""), x + sw / 2, sy + 58);
  });
  ctx.fillStyle = "rgba(10,20,35,0.65)"; ctx.fillRect(12, VIEW_H - 104, 330, 24);
  ctx.fillStyle = "#e8f2fa"; ctx.font = "12px sans-serif"; ctx.textAlign = "left";
  ctx.fillText("WASD move - E gather - J/click attack - Q eat - M mute", 18, VIEW_H - 88);
  // contextual survival warnings so new players react before meters empty out
  ctx.textAlign = "center"; ctx.font = "bold 17px sans-serif";
  if (p.warmth < 35) {
    ctx.fillStyle = "rgba(10,20,35,0.7)"; ctx.fillRect(VIEW_W / 2 - 190, 118, 380, 30);
    ctx.fillStyle = "#a8dcf5"; ctx.fillText("FREEZING - get to a fire or shelter!", VIEW_W / 2, 139);
  } else if (p.hunger < 30) {
    ctx.fillStyle = "rgba(10,20,35,0.7)"; ctx.fillRect(VIEW_W / 2 - 170, 118, 340, 30);
    ctx.fillStyle = "#f0b26a"; ctx.fillText("HUNGRY - press Q to eat frostberries", VIEW_W / 2, 139);
  } else if (nearestNode(state)) {
    ctx.fillStyle = "rgba(10,20,35,0.7)"; ctx.fillRect(VIEW_W / 2 - 130, 118, 260, 30);
    ctx.fillStyle = "#ffffff"; ctx.fillText("Hold E to gather", VIEW_W / 2, 139);
  }
}

export function drawTitle(ctx, state) {
  drawScene(ctx, state);
  ctx.fillStyle = "rgba(6,12,28,0.62)"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
  ctx.font = "bold 64px sans-serif"; ctx.fillText("Frostfall Reach", VIEW_W / 2, 268);
  ctx.font = "20px sans-serif"; ctx.fillStyle = "#cfe6f7";
  ctx.fillText("Sella the trapper must survive the frozen tundra.", VIEW_W / 2, 312);
  ctx.fillText("Gather wood, stone and frostberries. Build fire, walls and shelter.", VIEW_W / 2, 342);
  ctx.fillText("Stay warm at night - ice wolves hunt in the dark.", VIEW_W / 2, 372);
  ctx.font = "bold 24px sans-serif"; ctx.fillStyle = "#ffb347";
  ctx.fillText("Press Enter or click to start", VIEW_W / 2, 440);
}

export function drawGameOver(ctx, state) {
  drawScene(ctx, state);
  ctx.fillStyle = "rgba(6,12,28,0.72)"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
  ctx.font = "bold 56px sans-serif"; ctx.fillText("The cold takes another", VIEW_W / 2, 300);
  ctx.font = "22px sans-serif"; ctx.fillStyle = "#cfe6f7";
  ctx.fillText("Sella survived " + state.day + (state.day === 1 ? " day" : " days") + " in Frostfall Reach.", VIEW_W / 2, 350);
  ctx.font = "bold 22px sans-serif"; ctx.fillStyle = "#ffb347";
  ctx.fillText("Press Enter to try again", VIEW_W / 2, 410);
}
