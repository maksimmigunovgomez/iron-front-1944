import { atmosphere } from "./atmosphere.js";
import * as T from "three";
import { Drive, ready, height, dt } from "./sim.js";
import { tiger } from "./tiger.js";
import { alps } from "./alps.js";
import { controls } from "./controls.js";
async function start() {
  await ready;
  const sim = new Drive(),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(46, 1, 0.12, 1330);
  const renderer = new T.WebGLRenderer({
    antialias: false,
    powerPreference: "high-performance",
  });
  document.body.prepend(renderer.domElement);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const tank = tiger(sim);
  scene.add(tank.root);
  const env = await alps(scene, sim);
  atmosphere(scene);
  const pad = controls(sim),
    stats = (window.telemetry = { frames: 0, fps: 0, ms: 0, scale: 1 });
  const limit = () =>
    Math.min(
      devicePixelRatio,
      1.35,
      Math.sqrt(1650000 / (innerWidth * innerHeight)),
    );
  let activeSeconds = 0,
    measuredFrames = 0;
  let ratio = limit(),
    low = false,
    fast = 0;
  const samples = [],
    touch = [],
    orientation = new T.Quaternion();
  pad.sampleInput = (t) => {
    if (!stats.inputTime) stats.inputTime = t;
  };
  const percentile = (a, q) =>
    a.length
      ? a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * q)]
      : 0;
  function profile(time, real) {
    if (!mark) {
      mark = time;
      n = 0;
      return;
    }
    n++;
    activeSeconds += real;
    measuredFrames++;
    samples.push(real * 1000);
    if (time - mark < 2000) return;
    const ms = (time - mark) / n;
    Object.assign(stats, {
      ms,
      fps: 1000 / ms,
      average: measuredFrames / activeSeconds,
      activeSeconds,
      p95: percentile(samples, 0.95),
      input: percentile(touch, 0.5),
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      ...renderer.info.memory,
    });
    mark = time;
    n = 0;
    samples.length = 0;
    if (!pad.auto) return;
    fast = ms < 18 ? fast + 1 : 0;
    if (ms > 38 && !low) low = true;
    else if (ms > 38 && ratio > 0.6) {
      ratio = Math.max(0.6, ratio - 0.16);
      resize();
    } else if (fast >= 4) {
      if (ratio < limit()) {
        ratio = Math.min(limit(), ratio + 0.08);
        resize();
      } else low = false;
      fast = 0;
    }
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight);
    stats.scale = ratio;
  }
  pad.setRatio = (value) => {
    ratio = pad.auto ? limit() : value;
    low = value <= 0.65;
    resize();
  };
  onresize = () => {
    if (pad.auto) ratio = Math.min(ratio, limit());
    resize();
  };
  resize();
  for (let i = 0; i < 90; i++) sim.step(0, 0, true);
  let previous = 0,
    acc = 0,
    mark = 0,
    n = 0,
    elapsed = 0;
  const position = new T.Vector3(),
    offset = new T.Vector3(),
    focus = new T.Vector3(),
    heading = new T.Vector3();
  function frame(time) {
    const real = previous ? (time - previous) * 0.001 : 0;
    previous = time;
    const delta = Math.min(real, 0.1667);
    if (pad.paused) {
      mark = 0;
      stats.inputTime = 0;
      samples.length = 0;
      requestAnimationFrame(frame);
      return;
    }
    if (stats.inputTime) {
      touch.push(performance.now() - stats.inputTime);
      if (touch.length > 80) touch.shift();
      stats.inputTime = 0;
    }
    {
      acc += delta;
      elapsed += delta;
      while (acc >= dt) {
        sim.step(pad.gas, pad.steer, pad.brake);
        acc -= dt;
      }
      const b = sim.body;
      position.lerpVectors(sim.prev, b.translation(), acc / dt);
      tank.root.position.copy(position);
      tank.root.quaternion
        .copy(sim.rot)
        .slerp(orientation.copy(b.rotation()), acc / dt);
      tank.update();
      heading.set(0, 0, 1).applyQuaternion(tank.root.quaternion);
      let yaw = Math.atan2(heading.x, heading.z);
      if (Math.abs(sim.speed) > 0.5 && !pad.looking) {
        pad.angle *= Math.exp(-delta * 0.85);
        pad.pitch += (0.31 - pad.pitch) * (1 - Math.exp(-delta * 0.84));
      }
      const angle = yaw + pad.angle;
      offset
        .set(Math.sin(angle), Math.tan(pad.pitch), Math.cos(angle))
        .multiplyScalar(pad.zoom);
      focus.copy(position);
      focus.y += 0.86;
      camera.position.copy(focus).add(offset);
      for (let j = 2; j <= 18; j++) {
        const fraction = j / 18,
          limit =
            height(
              focus.x + offset.x * fraction,
              focus.z + offset.z * fraction,
            ) + 0.62;
        camera.position.y = Math.max(
          camera.position.y,
          focus.y + (limit - focus.y) / fraction,
        );
      }
      env.wind.value = elapsed;
      env.update(position.x, position.z, low);
      camera.lookAt(focus);
      env.underTank.value.set(
        position.x,
        position.z,
        Math.cos(yaw),
        Math.sin(yaw),
      );
      const { light } = env;
      light.target.position.copy(position);
      light.position.copy(position).add(offset.set(19, 31, -48));
      renderer.render(scene, camera);
      stats.frames++;
      if (!stats.load) {
        stats.load = performance.now();
        document.querySelector("#loading").remove();
      }
      profile(time, real);
      Object.assign(stats, {
        gas: pad.gas,
        pitch: pad.pitch,
        speed: sim.speed,
        gear: sim.gear,
        x: position.x,
        z: position.z,
        yaw,
        elapsed,
      });
      pad.draw(stats, delta);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
start().catch((e) => {
  document.querySelector("#loading").textContent =
    "Error de carga · " + e.message;
  console.error(e);
});
