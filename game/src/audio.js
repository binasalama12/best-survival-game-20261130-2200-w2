let ctx = null;
let muted = false;
export function ensureAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
  } catch (e) { /* silent */ }
  return ctx;
}
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }
function tone(freq, dur, type, gain, slideTo) {
  try {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain || 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur);
  } catch (e) { /* silent */ }
}
export function playChop() { tone(180, 0.09, "square", 0.06, 90); }
export function playPickup() { tone(520, 0.1, "sine", 0.07, 780); }
export function playHit() { tone(120, 0.14, "sawtooth", 0.09, 60); }
export function playEat() { tone(340, 0.16, "sine", 0.07, 500); }
export function playBuild() { tone(240, 0.12, "triangle", 0.08, 360); setTimeout(() => tone(360, 0.12, "triangle", 0.08), 60); }
export function playSting() { tone(660, 0.3, "sawtooth", 0.06, 220); }
