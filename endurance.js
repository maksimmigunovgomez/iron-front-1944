import { Drive, ready, dt, random, height } from "./sim.js";
import assert from "node:assert/strict";
await ready;
const sim = new Drive(),
  rand = random();
for (let i = 0; i < 960; i++) {
  const x = (rand() - 0.5) * 460,
    z = (rand() - 0.5) * 460;
  if (Math.hypot(x, z) > 15)
    sim.obstacle(x, height(x, z) + 3, z, 0.32, 4, 0.32);
}
const started = performance.now(),
  frames = 1200 / dt,
  costs = [];
let peak = 0,
  travel = 0,
  corrections = 0;
for (let i = 0; i < frames; i++) {
  const elapsed = i * dt;
  sim.gear = elapsed % 46 < 4 ? -1 : 1 + (Math.floor(elapsed / 12) % 8);
  const before = performance.now();
  sim.step(0.91, Math.sin(0.19 * elapsed) * 0.81, elapsed % 46 > 44);
  costs.push(performance.now() - before);
  const pos = sim.body.translation();
  assert.ok(Number.isFinite(pos.x + pos.y + pos.z + sim.speed + sim.rpm));
  if (Math.hypot(pos.x - sim.prev.x, pos.z - sim.prev.z) > 5) corrections++;
  peak = Math.max(peak, Math.abs(sim.speed));
  travel += Math.abs(sim.speed) * dt;
  if (i % 3600 === 0)
    console.log(
      i * dt,
      Math.round(process.memoryUsage().heapUsed / 1024),
      "KiB",
    );
}
costs.sort((a, b) => a - b);
console.log({
  seconds: frames * dt,
  frames,
  peak,
  travel,
  corrections,
  cpuMs: performance.now() - started,
  p95: costs[Math.floor(0.95 * frames)],
  p99: costs[Math.floor(0.99 * frames)],
  colliders: sim.world.colliders.len(),
});
sim.world.free();
