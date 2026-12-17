import { Drive, ready, dt } from "./sim.js";
import assert from "node:assert/strict";
await ready;
for (const type of [
  "road",
  "grass",
  "ice",
  "mud",
  "hill",
  "down",
  "trench",
  "pivot",
  "collision",
  "reverse",
  "fast",
]) {
  let sim = new Drive(
    (x, z) =>
      type == "hill"
        ? -z * 0.12
        : type == "down"
          ? z * 0.12
          : type == "trench" && x > 0
            ? -0.38 * Math.exp(-((z + 7) ** 2) / 1.8)
            : 0,
    () => (["grass", "mud", "ice"].includes(type) ? type : "road"),
  );
  if (type == "collision") sim.obstacle(0, 1, -12, 5, 2, 0.5);
  sim.gear = type == "reverse" ? -1 : type == "fast" ? 8 : 4;
  let split = 0;
  for (let j = 0; j < 360; j++) {
    sim.step(type == "pivot" ? 0 : 1, type == "pivot" ? 1 : 0);
    split = Math.max(split, Math.abs(sim.wheels[1].y - sim.wheels[9].y));
  }
  const { x, z } = sim.body.translation();
  assert.ok(Number.isFinite(sim.speed));
  console.log(type, "m", -z, "m/s", sim.speed);
  assert.ok(
    {
      road: Math.abs(x) < 0.01 && -z > 27,
      grass: -z < 27 && -z > 24,
      ice: -z < 18,
      mud: -z < 24 && -z > 18,
      hill: -z > 18 && -z < 22,
      down: -z > 29,
      trench: split > 0.15 && -z > 16,
      pivot: Math.abs(sim.body.rotation().y) > 0.6 && Math.hypot(x, z) < 0.5,
      collision: -z < 8.6 && -z > 8,
      reverse: z > 12,
      fast: sim.speed > 10,
    }[type],
    type,
  );
  for (let j = 0; j < 180; j++) sim.step(0, 0, true);
  assert.ok(type === "ice" ? sim.speed > 1 : Math.abs(sim.speed) < 0.25);
  sim.world.free();
}
import { PlaneGeometry } from "three";
import { terrainIndices } from "./lod.js";
const ground = new PlaneGeometry(480, 480, 480, 480);
ground.rotateX(-Math.PI / 2);
const positions = ground.attributes.position;
for (let i = 0; i < positions.count; i++)
  positions.setY(i, positions.getX(i) * 0.28 + positions.getZ(i) * 0.31);
const update = terrainIndices(ground, 240);
for (const reduced of [true, false]) {
  for (const center of [-238, 0, 77, 229]) {
    const sample = update(center, center, reduced);
    assert.ok(ground.drawRange.count < ground.index.count);
    for (let x = -239; x < 239; x += 0.31) {
      const z = 150 * Math.sin(0.07 * x);
      assert.ok(Math.abs(sample(x, z) - 0.28 * x - 0.31 * z) < 0.0001);
    }
  }
}
console.log("LOD · triangle interpolation OK");
