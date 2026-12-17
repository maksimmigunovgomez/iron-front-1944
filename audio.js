import { random } from "./sim.js";
export function engineAudio() {
  let ctx,
    volume,
    voices,
    noise,
    rumble,
    clatter,
    enabled = true;
  function unlock() {
    if (!enabled) return;
    if (ctx) {
      if (ctx.state !== "running") ctx.resume();
      return;
    }
    ctx = new AudioContext();
    const gain = (n, dest) => {
      const a = ctx.createGain();
      a.gain.value = n;
      a.connect(dest);
      return a;
    };
    const compressor = ctx.createDynamicsCompressor();
    compressor.connect(ctx.destination);
    volume = gain(0.44, compressor);
    const filter = ctx.createBiquadFilter();
    filter.frequency.value = 290;
    filter.connect(volume);
    voices = [1, 2, 3, 4, 6, 9].map((k, i) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = 34 * k;
      osc.type = i < 2 ? "triangle" : "sine";
      osc.connect(gain([0.31, 0.2, 0.125, 0.11, 0.07, 0.07][i], filter));
      osc.start();
      return osc;
    });
    const rng = random(),
      buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
      data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = rng() * 2 - 1;
    function band(hz, amp) {
      const src = ctx.createBufferSource(),
        node = ctx.createBiquadFilter();
      src.buffer = buffer;
      src.loop = true;
      node.type = "bandpass";
      node.frequency.value = hz;
      node.Q.value = 0.7;
      src.connect(node);
      node.connect(amp);
      src.start();
    }
    noise = gain(0.01, volume);
    rumble = gain(0.2, volume);
    clatter = gain(0.01, volume);
    band(160, rumble);
    band(1430, noise);
    band(800, clatter);
    band(390, gain(0.047, volume));
  }
  let lastGear = 1;
  function update(sim, paused) {
    if (!ctx) return;
    const t = ctx.currentTime,
      rate = sim.rpm / 20,
      load = sim.engine,
      speed = Math.abs(sim.speed);
    volume.gain.setTargetAtTime(enabled && !paused ? 0.45 : 0, t, 0.06);
    voices.forEach((v, i) =>
      v.frequency.setTargetAtTime(
        rate *
          [1, 2.01, 2.996, 4, 6.01, 8.97][i] *
          (1 + 0.008 * Math.sin(t * 21)),
        t,
        0.048,
      ),
    );
    rumble.gain.setTargetAtTime(0.32 + 0.45 * load, t, 0.08);
    noise.gain.setTargetAtTime(0.017 + speed * 0.01, t, 0.06);
    if (lastGear !== sim.gear) {
      lastGear = sim.gear;
      clatter.gain.setValueAtTime(0.56, t);
    }
    clatter.gain.setTargetAtTime(
      Math.min(0.27, speed * 0.08) * (0.6 + 0.4 * Math.sin(sim.travel[0] * 41)),
      t,
      0.022,
    );
  }
  return {
    unlock,
    update,
    toggle() {
      enabled = !enabled;
      if (enabled) unlock();
      else if (volume) volume.gain.value = 0;
      return enabled;
    },
  };
}
