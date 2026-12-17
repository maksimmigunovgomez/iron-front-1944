import "./style.css";
import { clamp } from "./sim.js";
import { engineAudio } from "./audio.js";
const $ = (id) => document.getElementById(id);
const paths = {
  sound: "M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
  mute: "M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6",
  pause: "M7 5h3v14H7z M15 5h3v14h-3z",
  gas: "M5 18l7-7 7 7 M5 11l7-7 7 7",
  brake:
    "M4 5q-5 7 0 14 M20 5q5 7 0 14 M12 9v4 M12 15v.1 M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0",
  more: "M6 15l6-6 6 6",
  less: "M6 9l6 6 6-6",
  center:
    "M3 8V4h5 M16 4h5v4 M21 16v4h-5 M8 20H3v-4 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  plus: "M4 12h16 M12 4v16",
  minus: "M4 12h16",
  arrows:
    "M2 12h20 M12 2v20 M5 9l-3 3 3 3 M19 9l3 3-3 3 M9 5l3-3 3 3 M9 19l3 3 3-3",
  eye: "M2 12Q12 -2 22 12Q12 26 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  corners: "M11 2l1-1 1 1 M11 22l1 1 1-1 M2 11l-1 1 1 1 M22 11l1 1-1 1",
};
const icon = (id) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  paths[id] +
  '"/></svg>';
const btn = (id, label) =>
  '<button id="' +
  id +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '">' +
  icon(id) +
  "</button>";
const stick = (id, label, symbol) =>
  '<div id="' +
  id +
  '" class="stick" aria-label="' +
  label +
  '">' +
  icon("corners") +
  '<div class="knob">' +
  icon(symbol) +
  "</div></div>";
export function controls(sim) {
  document.body.insertAdjacentHTML(
    "beforeend",
    `
 <div id="hud"><div id="safe">
 <header><div class="row"><svg id="badge" viewBox="0 0 44 52"><path d="M3 4H41V36L22 48 3 36Z" fill="#121919aa" stroke-width="2"/><path d="M9 29L22 18 35 29V35L22 25 9 35Z M9 18L22 8 35 18V23L22 14 9 23Z" fill="currentColor" stroke="none"/></svg>
 <div><h1>IRON FRONT <span>1944</span></h1><small>Los Alpes &nbsp; / &nbsp; Tiger I</small></div></div>
 <div id="compass"><div id="heading"></div><div id="ribbon"><div id="tape"></div></div></div>
 <div class="row">${btn("sound", "Sonido")}${btn("pause", "Pausa y ajustes")}</div></header>
 <footer>${stick("drivePad", "Conducción", "arrows")}
 <div id="metrics"><div id="trans" class="row">${btn("less", "Bajar marcha")}<div id="gear"><small>Marcha</small><span id="current">1</span></div>${btn("more", "Subir marcha")}</div>
 <div id="instrument"><div class="row"><b id="speed">0</b><small>km/h</small></div><div id="tach"><small id="rpm">680 RPM</small><div id="rpmbar">${"<i></i>".repeat(18)}</div></div></div></div>
 <div id="drive">${stick("look", "Cámara", "eye")}<div class="row pedals">${btn("brake", "Freno")}${btn("gas", "Acelerador")}</div></div></footer>
 <div id="tools" class="row">${btn("center", "Centrar cámara")}${btn("minus", "Alejar")}${btn("plus", "Acercar")}</div>
 </div></div>
 <button id="show" aria-label="Mostrar instrumentos" hidden>${icon("eye")}</button>
 <div id="pauseMenu" hidden><section>
 <small>Los Alpes &nbsp; / &nbsp; Tiger I · 57 t</small><h2>Simulación en pausa</h2>
 <p>Conduce con el mando izquierdo. Arrastra la escena o usa el mando derecho para mirar. Sube de marcha para ganar velocidad. Baja dos veces desde primera para ir marcha atrás.</p>
 <p>Teclado · W y A/D para conducir, espacio para frenar, Q/E para cambiar de marcha y Esc para pausar.</p>
 <label>Resolución<select id="quality"><option value="auto">Automática</option><option value=".6">60 %</option><option value="1">100 %</option><option value="1.35">135 %</option></select></label>
 <div id="performance" class="mono"></div>
 <div class="row"><button id="reset">Reiniciar</button><button id="cinema">Ocultar HUD</button><button id="resume">Continuar</button></div>
 </section></div>`,
  );
  const p = {
    angle: 0.93,
    pitch: 0.123,
    zoom: 11.9,
    gas: 0,
    steer: 0,
    brake: false,
    auto: true,
    paused: false,
    looking: false,
  };
  const keys = new Set(),
    audio = engineAudio(),
    fingers = new Map();
  let x = 0,
    y = 0,
    u = 0,
    v = 0,
    gas = false,
    brake = false;
  const update = () => {
    p.gas = Math.max(y, gas || keys.has("w") ? 1 : 0);
    p.steer = clamp(x + Number(keys.has("d")) - Number(keys.has("a")), -1, 1);
    p.brake =
      brake ||
      keys.has(" ") ||
      keys.has("s") ||
      y < -0.15 ||
      (!p.steer && !p.gas && Math.abs(sim.speed) < 0.16);
  };
  function release() {
    keys.clear();
    fingers.clear();
    x = y = u = v = 0;
    gas = brake = p.looking = false;
    document.querySelectorAll(".knob").forEach((n) => (n.style.transform = ""));
    document.querySelectorAll(".on").forEach((n) => n.classList.remove("on"));
    update();
  }
  release();
  const pause = (value) => {
    release();
    p.paused = value;
    $("pauseMenu").hidden = !value;
    $("performance").textContent = summary;
    audio.update(sim, p.paused);
  };
  let summary = "Recopilando datos…";
  window.addEventListener(
    "pointerdown",
    () => {
      if (!p.paused) p.sampleInput(performance.now());
      audio.unlock();
    },
    { passive: true },
  );
  function hold(el, fn) {
    el.onpointerdown = (e) => {
      if (p.paused || [...fingers.values()].some((f) => f.el === el)) return;
      el.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, { el, px: e.clientX, py: e.clientY });
      fn(e, fingers.get(e.pointerId));
      update();
    };
    el.onpointermove = (e) => {
      const f = fingers.get(e.pointerId);
      if (f && f.el === el) {
        fn(e, f);
        update();
      }
    };
    el.onlostpointercapture =
      el.onpointercancel =
      el.onpointerup =
        (e) => {
          if (fingers.delete(e.pointerId)) {
            fn(null);
            update();
          }
        };
  }
  for (const id of ["drivePad", "look"]) {
    const el = $(id);
    hold(el, (e) => {
      const rect = el.getBoundingClientRect(),
        r = rect.width * 0.31;
      let a = e ? (e.clientX - rect.left - rect.width * 0.5) / r : 0,
        b = e ? (e.clientY - rect.top - rect.height * 0.5) / r : 0;
      const len = Math.max(1, Math.hypot(a, b));
      a /= len;
      b /= len;
      el.lastChild.style.transform =
        "translate(" + a * r + "px," + b * r + "px)";
      if (id === "look") {
        u = a;
        v = b;
        p.looking = !!e;
      } else {
        x = Math.abs(a) < 0.09 ? 0 : a;
        y = -b;
      }
    });
  }
  hold(document.querySelector("canvas"), (e, f) => {
    p.looking = !!e;
    if (e) {
      p.angle -= (e.clientX - f.px) * 0.007;
      p.pitch = clamp(p.pitch + (e.clientY - f.py) * 0.004, -0.11, 1.1);
      f.px = e.clientX;
      f.py = e.clientY;
    }
  });
  for (const id of ["gas", "brake"])
    hold($(id), (e) => {
      if (id === "gas") gas = !!e;
      else brake = !!e;
      $(id).classList.toggle("on", !!e);
    });
  const shift = (d) => {
    sim.gear = clamp(sim.gear + d, -1, 8);
    $("current").textContent = sim.gear < 0 ? "R" : sim.gear || "N";
  };
  $("more").onclick = () => shift(1);
  $("less").onclick = () => shift(-1);
  $("sound").onclick = () => {
    $("sound").innerHTML = icon(audio.toggle() ? "sound" : "mute");
  };
  $("pause").onclick = () => pause(true);
  $("resume").onclick = () => pause(false);
  $("reset").onclick = () => {
    sim.reset();
    shift(0);
    p.angle = 0.93;
    p.pitch = 0.123;
    p.zoom = 11.9;
    pause(false);
  };
  $("cinema").onclick = () => {
    $("hud").hidden = true;
    $("show").hidden = false;
    pause(false);
  };
  $("show").onclick = () => {
    $("hud").hidden = false;
    $("show").hidden = true;
  };
  $("quality").onchange = (e) => {
    p.auto = e.target.value === "auto";
    p.setRatio(p.auto ? 1 : Number(e.target.value));
  };
  $("center").onclick = () => {
    p.angle = 0;
    p.pitch = 0.25;
  };
  const zoom = (d) => (p.zoom = clamp(p.zoom + d, 6, 23));
  $("plus").onclick = () => zoom(-1.5);
  $("minus").onclick = () => zoom(1.5);
  onwheel = (e) => {
    if (!p.paused) zoom(Math.sign(e.deltaY));
  };
  oncontextmenu = (e) => e.preventDefault();
  onkeydown = (e) => {
    if (e.repeat) return;
    audio.unlock();
    if (e.key === "Escape") {
      pause(!p.paused);
      return;
    }
    if (p.paused) return;
    const k = e.key.toLowerCase();
    if (k === "q" || k === "e") shift(k === "e" ? 1 : -1);
    if (k === " ") e.preventDefault();
    keys.add(k);
    update();
  };
  onkeyup = (e) => {
    keys.delete(e.key.toLowerCase());
    update();
  };
  onblur = () => pause(true);
  document.onvisibilitychange = () => {
    if (document.hidden) pause(true);
  };
  const dirs = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
  for (let a = -90; a <= 450; a += 5) {
    const label = document.createElement("span");
    label.style.left = a * 4 + "px";
    if (a % 45 === 0) {
      label.className = "major";
      label.textContent = dirs[((a + 360) % 360) / 45];
    } else if (a % 15 === 0) label.textContent = (a + 360) % 360;
    $("tape").append(label);
  }
  p.draw = (stats, delta) => {
    update();
    audio.update(sim, false);
    p.angle =
      Math.atan2(Math.sin(p.angle), Math.cos(p.angle)) - u * delta * 1.72;
    p.pitch = clamp(p.pitch + v * delta, -0.11, 1.1);
    const bearing =
      ((((-(stats.yaw + p.angle) * 180) / Math.PI) % 360) + 360) % 360;
    if (stats.frames > 1 && stats.frames % 2 && stats.fps > 48) return;
    $("heading").textContent =
      String(Math.round(bearing) % 360).padStart(3, "0") + "°";
    $("tape").style.transform = "translateX(" + -bearing * 4 + "px)";
    $("speed").textContent = Math.round(Math.abs(sim.speed) * 3.6);
    $("rpm").textContent = Math.round(sim.rpm) + " RPM";
    Array.from($("rpmbar").children).forEach((el, i) =>
      el.classList.toggle("hot", i < sim.rpm / 150),
    );
    if (stats.fps)
      summary =
        "Sesión " +
        Math.round(stats.activeSeconds) +
        " s · media " +
        stats.average.toFixed(1) +
        " FPS · última muestra " +
        stats.fps.toFixed(1) +
        " FPS · " +
        stats.ms.toFixed(1) +
        " ms · P95 " +
        stats.p95.toFixed(1) +
        " ms · escala " +
        Math.round(stats.scale * 100) +
        "% · carga " +
        (stats.load / 1000).toFixed(1) +
        " s" +
        (stats.input
          ? " · entrada a simulación " + stats.input.toFixed(0) + " ms"
          : "");
  };
  return p;
}
