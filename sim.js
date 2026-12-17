import R from "@dimforge/rapier3d-compat";
import { Vector3 as V, Quaternion } from "three";
export const ready = R.init(),
  dt = 1 / 60,
  mass = 57000,
  size = 240;
export function random(seed = 1944) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const { sin, cos, abs, min, max } = Math;
export const clamp = (n, a, b) => max(a, min(b, n));
export const road = (z) =>
  18 * sin(z * 0.036) - 0.65 * z * Math.exp((-z * z) / 800);
export const distance = (x, z) => abs(x - road(z));
export function height(x, z) {
  const off = clamp((distance(x, z) - 3.4) / 9, 0, 1);
  return (
    (3 * sin(z * 0.041) +
      1.4 * sin(0.068 * x + 0.026 * z) +
      0.13 * sin(z * 0.49) +
      0.03 * cos(x * 2)) *
      (1 - Math.exp(-(x * x + z * z) / 270)) +
    off *
      (1.3 * sin(x * 0.13) * cos(z * 0.1) +
        0.14 * sin(z * 0.8 + x) +
        max(0, abs(x) - 36) *
          (0.14 + 0.072 * sin(z * 0.06) + 0.034 * sin(x * 0.13 + z * 0.09))) -
    1.05 * Math.exp(-((z + 49) ** 2) / 3) * off
  );
}
export function surface(x, z) {
  return distance(x, z) < 3.8
    ? "road"
    : z < -40 && z > -56
      ? "mud"
      : z > 44 && z < 76
        ? "ice"
        : "grass";
}
export const terrain = {
  road: [0.87, 0.022],
  grass: [0.64, 0.045],
  mud: [0.32, 0.11],
  ice: [0.095, 0.012],
};
export const speeds = [-3.1, 0, 1.8, 3.2, 4.7, 6, 7.4, 8.6, 10, 11.8];
export class Drive {
  constructor(h = height, ground = surface) {
    this.h = h;
    this.ground = ground;
    this.world = new R.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = dt;
    this.body = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic().setAngularDamping(0.6).setLinearDamping(0.03),
    );
    this.world.createCollider(
      R.ColliderDesc.cuboid(1.69, 0.55, 3.02).setMass(mass),
      this.body,
    );
    this.wheels = [];
    for (const side of [-1, 1])
      for (let i = 0; i < 8; i++)
        this.wheels.push({
          side,
          x: side * 1.41,
          z: (i - 3.5) * 0.64,
          y: -0.68,
        });
    this.reset();
  }
  obstacle(x, y, z, w, h, d) {
    return this.world.createCollider(
      R.ColliderDesc.cuboid(w, h, d).setTranslation(x, y, z),
    );
  }
  reset(x = 0, z = 0) {
    this.body.setTranslation(new V(x, this.h(x, z) + 1.16, z), true);
    this.body.setRotation(new Quaternion(), true);
    this.body.setLinvel(new V(), true);
    this.body.setAngvel(new V(), true);
    this.gear = 1;
    this.rpm = 680;
    this.speed = 0;
    this.engine = 0;
    this.travel = [0, 0];
    this.track = [0, 0];
    this.turn = 0;
    this.before();
  }
  before() {
    this.prev = new V().copy(this.body.translation());
    this.rot = new Quaternion().copy(this.body.rotation());
  }
  step(throttle = 0, turn = 0, brake = false) {
    this.before();
    const b = this.body,
      p = this.prev,
      q = this.rot,
      f = new V(0, 0, -1).applyQuaternion(q),
      r = new V(1, 0, 0).applyQuaternion(q),
      up = new V(0, 1, 0).applyQuaternion(q);
    this.speed = f.dot(b.linvel());
    this.turn += (turn - this.turn) * 0.075;
    this.engine += (throttle - this.engine) * 0.05;
    const limit = speeds[this.gear + 1],
      demand = limit * this.engine,
      steer = this.turn * (1.14 + abs(this.speed) * 0.12);
    this.rpm +=
      (680 +
        clamp(
          abs(this.speed / (limit || 30)) * 0.8 +
            this.engine * (limit ? 0.32 : 1) +
            abs(this.turn) * 0.27,
          0,
          1,
        ) *
          1900 -
        this.rpm) *
      0.07;
    const impulses = [];
    for (const w of this.wheels) {
      const i = w.side > 0 ? 1 : 0,
        target = brake ? 0 : demand - w.side * steer;
      const contact = p
        .clone()
        .addScaledVector(r, w.x)
        .addScaledVector(f, -w.z);
      const { x, z } = contact,
        floor = this.h(x, z);
      w.y = clamp((floor - contact.y + 0.41) / max(0.4, up.y), -0.9, -0.35);
      contact.y = floor;
      const v = new V().copy(b.velocityAtPoint(contact));
      const [grip, drag] = terrain[this.ground(x, z)];
      const compression = 1.36 - (p.y + r.y * w.x - f.y * w.z - floor);
      if (compression <= 0) continue;
      const n = new V(
        this.h(x - 0.2, z) - this.h(x + 0.2, z),
        0.4,
        this.h(x, z - 0.2) - this.h(x, z + 0.2),
      ).normalize();
      const normal = clamp(compression * 39 - 2.85 * v.dot(n), 0, 44);
      const forward = f.clone().projectOnPlane(n).normalize(),
        right = forward.clone().cross(n);
      const speed = v.dot(forward);
      const drive = brake
        ? -speed * 22 + 9.81 * forward.y
        : limit || abs(steer) > 0.01
          ? clamp(
              (target - speed) * 2.5,
              -(target < 0 ? 2.7 : 2.1),
              target > 0 ? 2.7 : 2.1,
            )
          : 0;
      const fx = clamp(
        drive - Math.tanh(speed * 3) * drag * 9.81,
        -grip * normal,
        grip * normal,
      );
      const side =
        clamp(
          brake ? -v.dot(right) * 17 + 9.81 * right.y : -v.dot(right) * 3.2,
          -grip * normal,
          grip * normal,
        ) *
        (1 - 0.88 * abs(this.turn));
      const force = n
        .multiplyScalar(normal)
        .addScaledVector(forward, fx)
        .addScaledVector(right, side);
      impulses.push([force.multiplyScalar((mass * dt) / 16), contact]);

      const track =
        speed +
        (target - speed) *
          (brake ? 0.88 : limit || turn ? 0.06 + 0.55 * (1 - grip) ** 3 : 0);
      this.travel[i] += (track * dt) / 8;
      this.track[i] += (track - this.track[i]) * 0.05;
    }
    for (const [impulse, point] of impulses)
      b.applyImpulseAtPoint(impulse, point, true);
    this.world.step();
    if (abs(p.x) > size - 4 || abs(p.z) > size - 4 || up.y < 0.15) this.reset();
  }
}
