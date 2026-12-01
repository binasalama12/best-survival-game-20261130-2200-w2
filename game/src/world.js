import { createRng, range, intRange } from "./rng.js";
import { createSnow, stepSnow } from "./weather.js";
import {
  WORLD_W, WORLD_H, VIEW_W, VIEW_H, PLAYER_SPEED, DAY_SECONDS, DUSK_SECONDS,
  NIGHT_SECONDS, CYCLE_SECONDS, HUNGER_DRAIN_PER_SEC, STARVE_HP_PER_SEC,
  WARMTH_NIGHT_DRAIN, WARMTH_DAY_DRAIN, WARMTH_REFILL, FREEZE_HP_PER_SEC,
  EAT_HUNGER, GATHER_RANGE, GATHER_TIME, ATTACK_RANGE, ATTACK_DMG, ATTACK_TIME,
  WOLF_SPEED, WOLF_HP, WOLF_DMG, WOLF_SEEK, FIRE_LIGHT, FIRE_REGEN_RADIUS,
  SHELTER_RADIUS, NODE_COUNTS, COSTS,
} from "./config.js";
import { playChop, playPickup, playHit, playEat, playBuild, playSting } from "./audio.js";

export function phaseOf(state) {
  const t = state.cycleT;
  if (t < DAY_SECONDS) return { name: "day", f: t / DAY_SECONDS };
  if (t < DAY_SECONDS + DUSK_SECONDS) return { name: "dusk", f: (t - DAY_SECONDS) / DUSK_SECONDS };
  return { name: "night", f: (t - DAY_SECONDS - DUSK_SECONDS) / NIGHT_SECONDS };
}
export function isNight(state) { return phaseOf(state).name === "night"; }
export function darknessOf(state) {
  const p = phaseOf(state);
  if (p.name === "day") return 0;
  if (p.name === "dusk") return p.f * 0.82;
  return 0.82;
}

export function createWorld(seed) {
  const rng = createRng(seed * 1000 + 7);
  const nodes = [];
  const kinds = [
    ["pine", NODE_COUNTS.pine, "wood"],
    ["rock", NODE_COUNTS.rock, "stone"],
    ["bush", NODE_COUNTS.bush, "food"],
  ];
  for (const [kind, count, gives] of kinds) {
    for (let i = 0; i < count; i++) {
      nodes.push({
        kind, gives,
        x: range(rng, 70, WORLD_W - 70),
        y: range(rng, 70, WORLD_H - 70),
        left: intRange(rng, 3, 5),
        max: 5, seed: rng(), gatherT: 0,
      });
    }
  }
  return {
    seed, rng, day: 1, cycleT: DAY_SECONDS * 0.3, time: 0,
    player: { x: WORLD_W / 2, y: WORLD_H / 2, hp: 100, hunger: 100, warmth: 100, face: 1, swingT: 0, walkT: 0, hitT: 0, contactT: 0 },
    inv: { wood: 0, stone: 0, food: 1, axe: false },
    nodes, structures: [], creatures: [], particles: [], floaters: [], drops: [],
    snow: createSnow(seed, 90),
    cam: { x: WORLD_W / 2 - VIEW_W / 2, y: WORLD_H / 2 - VIEW_H / 2 },
    over: false, spawnT: 4, message: "",
  };
}

export function nearestNode(state) {
  const p = state.player;
  let best = null, bd = GATHER_RANGE;
  for (const n of state.nodes) {
    if (n.left <= 0) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color || "#17324a", t: 0, life: 1.4 });
}
export function burst(state, x, y, color, n, spread) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y, vx: range(state.rng, -spread, spread), vy: range(state.rng, -spread, -10),
      t: 0, life: range(state.rng, 0.35, 0.8), color, size: range(state.rng, 2, 5),
    });
  }
}

function canAfford(state, kind) {
  const c = COSTS[kind];
  return state.inv.wood >= c.wood && state.inv.stone >= c.stone;
}

export function tryBuild(state, kind) {
  const p = state.player;
  const c = COSTS[kind];
  if (kind === "axe" && state.inv.axe) { addFloater(state, p.x, p.y - 30, "Axe already crafted", "#17324a"); return false; }
  if (!canAfford(state, kind)) {
    addFloater(state, p.x, p.y - 30, "Need more " + (state.inv.wood < c.wood ? "wood" : "stone"), "#b03030");
    return false;
  }
  state.inv.wood -= c.wood; state.inv.stone -= c.stone;
  if (kind === "axe") {
    state.inv.axe = true;
    addFloater(state, p.x, p.y - 30, "Crafted: Stone Axe", "#17324a");
  } else {
    const bx = Math.max(30, Math.min(WORLD_W - 30, p.x + p.face * 46));
    const by = Math.max(30, Math.min(WORLD_H - 30, p.y + 10));
    state.structures.push({ kind, x: bx, y: by, t: 0 });
    addFloater(state, bx, by - 34, "Built: " + c.label, "#17324a");
  }
  playBuild();
  return true;
}

export function tryEat(state) {
  const p = state.player;
  if (state.inv.food <= 0) { addFloater(state, p.x, p.y - 30, "No frostberries", "#b03030"); return false; }
  if (p.hunger >= 99) { addFloater(state, p.x, p.y - 30, "Already full", "#17324a"); return false; }
  state.inv.food -= 1;
  p.hunger = Math.min(100, p.hunger + EAT_HUNGER);
  playEat();
  addFloater(state, p.x, p.y - 30, "+Food", "#1d7a3a");
  return true;
}

export function nearWarmth(state) {
  const p = state.player;
  for (const s of state.structures) {
    if (s.kind === "fire" && Math.hypot(s.x - p.x, s.y - p.y) < FIRE_LIGHT) return true;
    if (s.kind === "shelter" && Math.hypot(s.x - p.x, s.y - p.y) < SHELTER_RADIUS) return true;
  }
  return false;
}

function spawnWolf(state) {
  const p = state.player;
  const side = intRange(state.rng, 0, 3);
  let x, y;
  if (side === 0) { x = range(state.rng, 0, WORLD_W); y = 40; }
  else if (side === 1) { x = range(state.rng, 0, WORLD_W); y = WORLD_H - 40; }
  else if (side === 2) { x = 40; y = range(state.rng, 0, WORLD_H); }
  else { x = WORLD_W - 40; y = range(state.rng, 0, WORLD_H); }
  if (Math.hypot(x - p.x, y - p.y) < 300) { x = WORLD_W - x; y = WORLD_H - y; }
  state.creatures.push({ x, y, hp: WOLF_HP, vx: 0, vy: 0, wanderT: 0, wx: x, wy: y, hitT: 0, face: 1 });
}

export function stepWorld(state, input, dt) {
  if (state.over) return;
  const p = state.player;
  state.time += dt;
  state.cycleT += dt;
  if (state.cycleT >= CYCLE_SECONDS) { state.cycleT -= CYCLE_SECONDS; state.day += 1; }

  // movement
  let mx = 0, my = 0;
  if (input.isDown("w", "arrowup")) my -= 1;
  if (input.isDown("s", "arrowdown")) my += 1;
  if (input.isDown("a", "arrowleft")) mx -= 1;
  if (input.isDown("d", "arrowright")) mx += 1;
  const ml = Math.hypot(mx, my) || 1;
  if (mx !== 0 || my !== 0) {
    p.x = Math.max(20, Math.min(WORLD_W - 20, p.x + (mx / ml) * PLAYER_SPEED * dt));
    p.y = Math.max(20, Math.min(WORLD_H - 20, p.y + (my / ml) * PLAYER_SPEED * dt));
    if (mx !== 0) p.face = mx > 0 ? 1 : -1;
    p.walkT += dt * 9;
  }
  state.cam.x = Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2));
  state.cam.y = Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2));

  // gather
  const node = nearestNode(state);
  const gatherNeed = GATHER_TIME * (state.inv.axe ? 0.5 : 1);
  if (input.isDown("e") && node) {
    node.gatherT += dt;
    if (node.gatherT >= gatherNeed) {
      node.gatherT = 0; node.left -= 1;
      state.inv[node.gives] += 1;
      const label = node.gives === "wood" ? "+1 Wood" : node.gives === "stone" ? "+1 Stone" : "+1 Frostberries";
      addFloater(state, node.x, node.y - 44, label, "#17324a");
      burst(state, node.x, node.y - 10, node.gives === "wood" ? "#7a5a34" : node.gives === "stone" ? "#8fa8bd" : "#39d6e8", 5, 60);
      playChop();
    }
  } else if (node) { node.gatherT = Math.max(0, node.gatherT - dt * 2); }

  // attack
  if ((input.wasPressed("j") || input.mouse.clicked) && p.swingT <= 0) {
    p.swingT = ATTACK_TIME;
    for (const c of state.creatures) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < ATTACK_RANGE + 16) {
        c.hp -= ATTACK_DMG; c.hitT = 0.2;
        c.x += ((c.x - p.x) / (d || 1)) * 22; c.y += ((c.y - p.y) / (d || 1)) * 22;
        playHit();
        burst(state, c.x, c.y, "#ffffff", 4, 70);
      }
    }
  }
  if (p.swingT > 0) p.swingT -= dt;
  if (p.hitT > 0) p.hitT -= dt;

  // build + eat keys
  if (input.wasPressed("1")) tryBuild(state, "fire");
  if (input.wasPressed("2")) tryBuild(state, "wall");
  if (input.wasPressed("3")) tryBuild(state, "shelter");
  if (input.wasPressed("4")) tryBuild(state, "axe");
  if (input.wasPressed("q")) tryEat(state);

  // creatures
  const night = isNight(state);
  if (night) {
    state.spawnT -= dt;
    const cap = 3 + state.day;
    if (state.spawnT <= 0 && state.creatures.length < cap) { spawnWolf(state); state.spawnT = 3.5; }
  }
  for (const c of state.creatures) {
    if (c.hitT > 0) c.hitT -= dt;
    const d = Math.hypot(p.x - c.x, p.y - c.y);
    let tx = c.wx, ty = c.wy;
    if (d < WOLF_SEEK) { tx = p.x; ty = p.y; }
    else {
      c.wanderT -= dt;
      if (c.wanderT <= 0) { c.wanderT = range(state.rng, 1.5, 3.5); c.wx = Math.max(30, Math.min(WORLD_W - 30, c.x + range(state.rng, -220, 220))); c.wy = Math.max(30, Math.min(WORLD_H - 30, c.y + range(state.rng, -220, 220))); }
    }
    // avoid fires, walls, shelters
    let blocked = false;
    for (const s of state.structures) {
      const sd = Math.hypot(s.x - c.x, s.y - c.y);
      if (s.kind === "fire" && sd < 60) blocked = true;
      if (s.kind === "shelter" && sd < SHELTER_RADIUS && Math.hypot(s.x - p.x, s.y - p.y) < SHELTER_RADIUS) blocked = true;
      if (s.kind === "wall" && sd < 30) blocked = true;
    }
    if (!blocked) {
      const dd = Math.hypot(tx - c.x, ty - c.y) || 1;
      c.x += ((tx - c.x) / dd) * WOLF_SPEED * dt;
      c.y += ((ty - c.y) / dd) * WOLF_SPEED * dt;
      if (tx - c.x !== 0) c.face = tx - c.x > 0 ? 1 : -1;
    }
    if (d < 30) {
      p.contactT -= dt;
      if (p.contactT <= 0) { p.hp -= WOLF_DMG; p.hitT = 0.25; p.contactT = 0.8; playSting(); }
    }
  }
  state.creatures = state.creatures.filter((c) => {
    if (c.hp <= 0) {
      const n = intRange(state.rng, 1, 2);
      for (let i = 0; i < n; i++) state.drops.push({ x: c.x + range(state.rng, -14, 14), y: c.y + range(state.rng, -10, 10), kind: "food" });
      burst(state, c.x, c.y, "#d7dde2", 8, 80);
      return false;
    }
    return true;
  });
  // drops pickup
  for (const dr of state.drops) {
    if (Math.hypot(dr.x - p.x, dr.y - p.y) < 24) { dr.taken = true; state.inv.food += 1; playPickup(); addFloater(state, p.x, p.y - 28, "+1 Frostberries", "#1d7a3a"); }
  }
  state.drops = state.drops.filter((d) => !d.taken);

  // meters
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN_PER_SEC * dt);
  if (p.hunger <= 0) p.hp -= STARVE_HP_PER_SEC * dt;
  const warm = nearWarmth(state);
  if (warm) p.warmth = Math.min(100, p.warmth + WARMTH_REFILL * dt);
  else p.warmth = Math.max(0, p.warmth - (night ? WARMTH_NIGHT_DRAIN : WARMTH_DAY_DRAIN) * dt);
  if (p.warmth <= 0) p.hp -= FREEZE_HP_PER_SEC * dt;
  if (warm && p.hunger > 50) {
    for (const s of state.structures) {
      if (s.kind === "fire" && Math.hypot(s.x - p.x, s.y - p.y) < FIRE_REGEN_RADIUS) p.hp = Math.min(100, p.hp + dt);
    }
  }
  if (p.hp <= 0) { p.hp = 0; state.over = true; }

  // particles, floaters, structures, snow
  for (const s of state.structures) s.t += dt;
  for (const pt of state.particles) { pt.t += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 160 * dt; }
  state.particles = state.particles.filter((pt) => pt.t < pt.life);
  for (const f of state.floaters) { f.t += dt; f.y -= 26 * dt; }
  state.floaters = state.floaters.filter((f) => f.t < f.life);
  const snowCount = night ? 170 : 90;
  if (state.snow.flakes.length !== snowCount) state.snow = createSnow(state.seed + state.day, snowCount);
  stepSnow(state.snow, dt, state.time);
}
