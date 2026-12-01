export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2560;
export const WORLD_H = 1440;
export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 14;
export const DAY_SECONDS = 150;
export const DUSK_SECONDS = 30;
export const NIGHT_SECONDS = 90;
export const CYCLE_SECONDS = DAY_SECONDS + DUSK_SECONDS + NIGHT_SECONDS;
export const HUNGER_FULL = 100;
export const HUNGER_DRAIN_PER_SEC = 100 / 240;
export const STARVE_HP_PER_SEC = 2;
export const WARMTH_FULL = 100;
export const WARMTH_NIGHT_DRAIN = 100 / 120;
export const WARMTH_DAY_DRAIN = 100 / 300;
export const WARMTH_REFILL = 12;
export const FREEZE_HP_PER_SEC = 1.5;
export const EAT_HUNGER = 38;
export const GATHER_RANGE = 46;
export const GATHER_TIME = 0.55;
export const ATTACK_RANGE = 74;
export const ATTACK_DMG = 12;
export const ATTACK_TIME = 0.28;
export const WOLF_SPEED = 98;
export const WOLF_HP = 30;
export const WOLF_DMG = 9;
export const WOLF_SEEK = 460;
export const FIRE_LIGHT = 195;
export const FIRE_REGEN_RADIUS = 95;
export const SHELTER_RADIUS = 135;
export const NODE_COUNTS = { pine: 46, rock: 30, bush: 26 };
export const COSTS = {
  fire: { wood: 5, stone: 3, label: "Fire Pit" },
  wall: { wood: 2, stone: 0, label: "Snow Wall" },
  shelter: { wood: 12, stone: 8, label: "Snow Shelter" },
  axe: { wood: 3, stone: 2, label: "Stone Axe" },
};
export const PALETTE = {
  snow: "#dfe9f2",
  snowShadow: "#b9cfe2",
  pine: "#14524a",
  pineDark: "#0c3a35",
  skyDay: "#a8cdea",
  skyDusk: "#7a6aa8",
  skyNight: "#0c1424",
  fire: "#ffb347",
  fireCore: "#ff7a2a",
  wolf: "#d7dde2",
  wolfShade: "#9aa7b1",
  berry: "#39d6e8",
  rock: "#a9bdd0",
  health: "#e8453c",
  hunger: "#f08a24",
  warmth: "#a8dcf5",
};
export const NAMES = {
  wood: "Wood",
  stone: "Stone",
  food: "Frostberries",
  title: "Frostfall Reach",
  hero: "Sella",
};
