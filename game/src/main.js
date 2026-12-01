import { createWorld, stepWorld } from "./world.js";
import { createInput } from "./input.js";
import { drawScene, drawTitle, drawGameOver } from "./render.js";
import { stageShot } from "./shots.js";
import { ensureAudio, toggleMute } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get("seed") || "23", 10) || 23;
const shot = params.get("shot");
const input = createInput(canvas);
let world = createWorld(seed);
let started = false;

if (shot) {
  stageShot(shot, world);
  const renderFrozen = () => { drawScene(ctx, world); requestAnimationFrame(renderFrozen); };
  requestAnimationFrame(renderFrozen);
} else {
  let acc = 0, last = performance.now();
  const STEP = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (input.wasPressed("m")) toggleMute();
    if (!started) {
      drawTitle(ctx, world);
      if (input.wasPressed("enter") || input.mouse.clicked) { started = true; ensureAudio(); }
      input.endFrame();
      return;
    }
    if (world.over) {
      drawGameOver(ctx, world);
      if (input.wasPressed("enter")) { world = createWorld(world.seed + 1); }
      input.endFrame();
      return;
    }
    ensureAudio();
    acc += dt;
    while (acc >= STEP) { stepWorld(world, input, STEP); acc -= STEP; }
    drawScene(ctx, world);
    input.endFrame();
  }
  requestAnimationFrame(frame);
}
