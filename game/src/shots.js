import { createWorld } from "./world.js";
import { createSnow } from "./weather.js";
import { DAY_SECONDS, DUSK_SECONDS, VIEW_W, VIEW_H, WORLD_W, WORLD_H } from "./config.js";

function placeCluster(world) {
  const px = world.player.x, py = world.player.y;
  const spots = [
    ["pine", px - 120, py - 90], ["pine", px + 130, py - 110], ["pine", px - 200, py + 40],
    ["rock", px + 90, py + 60], ["bush", px - 80, py + 80], ["bush", px + 190, py - 30],
    ["rock", px - 240, py - 60],
  ];
  spots.forEach(([kind, x, y], i) => {
    const n = world.nodes[i];
    n.kind = kind; n.gives = kind === "pine" ? "wood" : kind === "rock" ? "stone" : "food";
    n.x = x; n.y = y; n.left = 5;
  });
  world.cam.x = Math.max(0, Math.min(WORLD_W - VIEW_W, px - VIEW_W / 2));
  world.cam.y = Math.max(0, Math.min(WORLD_H - VIEW_H, py - VIEW_H / 2));
}

function setMeters(world, hp, hunger, warmth, wood, stone, food) {
  world.player.hp = hp; world.player.hunger = hunger; world.player.warmth = warmth;
  world.inv.wood = wood; world.inv.stone = stone; world.inv.food = food;
}

export function stageShot(name, world) {
  const fresh = createWorld(world.seed);
  Object.assign(world, fresh);
  world.day = 1;
  placeCluster(world);
  if (name === "cover") {
    world.cycleT = DAY_SECONDS * 0.3;
    setMeters(world, 96, 78, 88, 6, 2, 3);
    world.snow = createSnow(world.seed, 70);
  } else if (name === "gather") {
    world.cycleT = DAY_SECONDS * 0.68;
    setMeters(world, 92, 66, 74, 9, 3, 4);
    world.player.swingT = 0.16; world.player.face = -1;
    const pine = world.nodes[0];
    world.player.x = pine.x + 34; world.player.y = pine.y + 6;
    pine.gatherT = 0.3;
    world.cam.x = Math.max(0, Math.min(WORLD_W - VIEW_W, world.player.x - VIEW_W / 2));
    world.cam.y = Math.max(0, Math.min(WORLD_H - VIEW_H, world.player.y - VIEW_H / 2));
    for (let i = 0; i < 6; i++) {
      world.particles.push({ x: pine.x + (i - 3) * 7, y: pine.y - 26 + (i % 3) * 8, vx: 0, vy: 0, t: 0, life: 9, color: i % 2 ? "#7a5a34" : "#dfe9f2", size: 4 });
    }
    world.floaters.push({ x: pine.x, y: pine.y - 70, text: "+1 Wood", color: "#17324a", t: 0, life: 9 });
    world.snow = createSnow(world.seed, 80);
  } else if (name === "built") {
    world.cycleT = DAY_SECONDS + DUSK_SECONDS * 0.55;
    setMeters(world, 88, 54, 63, 3, 1, 5);
    const px = world.player.x, py = world.player.y;
    world.structures.push(
      { kind: "fire", x: px + 70, y: py + 24, t: 2.4 },
      { kind: "shelter", x: px - 150, y: py - 40, t: 0 },
      { kind: "wall", x: px + 150, y: py - 60, t: 0 },
      { kind: "wall", x: px + 150, y: py + 70, t: 0 },
    );
    world.floaters.push({ x: px + 70, y: py - 30, text: "Built: Fire Pit", color: "#17324a", t: 0, life: 9 });
    world.snow = createSnow(world.seed, 90);
  } else if (name === "night") {
    world.cycleT = DAY_SECONDS + DUSK_SECONDS + 45;
    setMeters(world, 57, 31, 26, 2, 0, 2);
    const px = world.player.x, py = world.player.y;
    world.structures.push({ kind: "fire", x: px - 90, y: py + 30, t: 3.1 });
    world.creatures.push(
      { x: px + 240, y: py - 20, hp: 30, vx: 0, vy: 0, wanderT: 1, wx: px, wy: py, hitT: 0, face: -1 },
      { x: px + 430, y: py - 150, hp: 30, vx: 0, vy: 0, wanderT: 1, wx: px, wy: py, hitT: 0, face: -1 },
    );
    world.snow = createSnow(world.seed, 170);
  }
  world.cam.x = Math.max(0, Math.min(WORLD_W - VIEW_W, world.player.x - VIEW_W / 2));
  world.cam.y = Math.max(0, Math.min(WORLD_H - VIEW_H, world.player.y - VIEW_H / 2));
  return world;
}
