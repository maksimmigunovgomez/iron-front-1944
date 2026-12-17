import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { random, clamp } from "./sim.js";
const pi = Math.PI,
  rand = random(214),
  paint = 0xb4ac8e,
  edge = 0x81775e,
  iron = 0x544d42,
  black = 0x292823,
  steel = 0x918a7e;
function canvas(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function patina() {
  return canvas(1024, 1024, (c) => {
    c.fillStyle = "#eee8db";
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 9; i++) {
      const x = rand() * 1024,
        y = rand() * 1024;
      c.strokeStyle = i % 2 ? "#896e54" : "#747852";
      c.lineWidth = 28 + rand() * 65;
      c.lineCap = "round";
      for (let u = -1; u <= 1; u++)
        for (let v = -1; v <= 1; v++) {
          c.beginPath();
          c.moveTo(x + 1024 * u, y + 1024 * v);
          c.bezierCurveTo(
            x - 180 + 1024 * u,
            y + 1024 * v,
            x + 30 + 1024 * u,
            y + 190 + 1024 * v,
            x - 130 + 1024 * u,
            y + 290 + 1024 * v,
          );
          c.stroke();
        }
    }

    c.lineWidth = 1;
    for (let i = 0; i < 550; i++) {
      c.fillStyle = rand() < 0.5 ? "#18120d0d" : "#fff4c009";
      c.beginPath();
      c.arc(rand() * 1024, rand() * 1024, rand() * 60, 0, pi * 2);
      c.fill();
    }
    for (let i = 0; i < 45000; i++) {
      c.fillStyle = rand() < 0.52 ? "#251d1320" : "#fffde31c";
      c.fillRect(rand() * 1024, rand() * 1024, rand() * 5, rand() * 5);
    }
    c.lineWidth = 1.35;
    for (let i = 0; i < 2700; i++) {
      c.strokeStyle = rand() < 0.65 ? "#251d1370" : "#fffde37a";
      const x = rand() * 1024,
        y = rand() * 1024;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + rand() * 9, y + rand() ** 5 * 40);
      c.stroke();
    }
  });
}
export function tiger(drive) {
  const root = new T.Group(),
    turret = new T.Group();
  root.add(turret);
  turret.rotation.y = -0.46;
  turret.position.set(0, 0.69, -0.23);
  const map = patina(),
    mat = new T.MeshStandardMaterial({
      map,
      vertexColors: true,
      metalness: 0.19,
      roughness: 0.67,
      bumpMap: map,
      bumpScale: 0.0015,
    });
  let parts = [];
  function put(g, col, x, y, z, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed();
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    const p = g.attributes.position,
      n = g.attributes.normal,
      a = [],
      uv = [];
    for (let i = 0; i < p.count; i++) {
      let X = p.getX(i),
        Y = p.getY(i),
        Z = p.getZ(i);
      const c = new T.Color(col).multiplyScalar(
        (0.91 + 0.08 * Math.sin(13 * Y + 0.4 * Z)) *
          (0.54 + 0.46 * clamp((Y + 0.3) * 1.6, 0, 1)),
      );
      a.push(c.r, c.g, c.b);
      uv.push(
        (Math.abs(n.getX(i)) > 0.6 ? Z : X) / 3.7,
        (Math.abs(n.getY(i)) > 0.65 ? Z : Y) / 3.7,
      );
    }
    g.setAttribute("color", new T.Float32BufferAttribute(a, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    parts.push(g);
  }
  const box = (x, y, z, w, h, d, c = paint, rx = 0, ry = 0, rz = 0) =>
    put(
      w > 0.18 && h > 0.1 && d > 0.15
        ? new RoundedBoxGeometry(w, h, d, 1, 0.022)
        : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
      rx,
      ry,
      rz,
    );
  const tube = (x, y, z, r, h, c = paint, axis = "y", count = 24, r2 = r) =>
    put(
      new T.CylinderGeometry(r, r2, h, count),
      c,
      x,
      y,
      z,
      axis === "z" ? pi / 2 : 0,
      0,
      axis === "x" ? pi / 2 : 0,
    );
  function plate(points, y, h, c) {
    const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
    put(
      new T.ExtrudeGeometry(shape, {
        depth: h,
        bevelThickness: 0.018,
        bevelSize: 0.018,
        bevelSegments: 2,
      }),
      c,
      0,
      y,
      0,
      -pi / 2,
    );
  }
  function finish(parent, count) {
    const geo = mergeGeometries(parts);
    parts = [];
    const m = count
      ? new T.InstancedMesh(geo, mat, count)
      : new T.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    if (count) m.frustumCulled = false;
    return m;
  }
  box(0, -0.17, 0, 2.52, 0.88, 5.67, iron);
  box(0, 0.326, 0.02, 3.54, 0.59, 6.18);
  box(0, 0.12, -3.11, 3.42, 0.24, 0.49, edge, 0.49);
  box(0, 0.55, -2.61, 3.45, 0.29, 0.88, paint, 0.18);
  box(0, 0.65, -2.08, 3.48, 0.24, 0.22);
  tube(0, 0.69, -0.23, 1.22, 0.16, iron, "y", 48);
  for (let s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const z = -2.44 + j * 1.225;
      box(
        s * 1.842,
        0.111,
        z,
        0.042,
        0.41,
        1.21,
        j === 3 ? edge : paint,
        0,
        0,
        s * 0.14,
      );
      for (let k of [-0.49, 0.49])
        tube(s * 1.88, 0.245, z + k, 0.036, 0.048, steel, "x", 6);
    }
    box(s * 1.49, 0.036, 0, 0.81, 0.065, 6.53, edge);
    box(s * 1.49, -0.15, 3.39, 0.8, 0.059, 0.61, paint, 0.63);
    box(s * 1.49, -0.13, -3.38, 0.8, 0.062, 0.61, paint, -0.6);
    for (let j = 0; j < 2; j++) {
      let z = 1.63 + j * 0.94;
      box(s * 1.14, 0.646, z, 1.01, 0.09, 0.84, black);
      for (let i = -6; i <= 6; i++)
        box(s * 1.14, 0.708, z + i * 0.06, 0.97, 0.055, 0.034, edge, -0.4);
      for (let i = -1; i <= 1; i++)
        box(s * 1.14 + i * 0.375, 0.735, z, 0.026, 0.032, 0.88);
    }
    tube(s * 0.68, 0.737, -1.69, 0.363, 0.075);
    box(s * 0.68, 0.81, -1.75, 0.28, 0.086, 0.14, iron);
    tube(s * 0.57, 0.32, 3.22, 0.153, 1, iron);
    tube(s * 0.57, 0.78, 3.22, 0.196, 0.075, black);
    tube(s * 0.57, 0.13, 3.24, 0.245, 0.78, edge);
    for (let i = 0; i < 6; i++)
      tube(
        s * 0.57 + Math.sin(i * 1.047) * 0.152,
        0.871,
        3.22 + Math.cos(i * 1.047) * 0.152,
        0.016,
        0.15,
        iron,
        "y",
        6,
      );
    tube(s * 0.57, 0.97, 3.22, 0.19, 0.055, edge);
    box(s * 1.04, -0.24, 2.98, 0.2, 0.39, 0.39, edge);
    put(new T.TorusGeometry(0.117, 0.035, 8, 16), steel, s * 1.05, -0.36, 3.19);
    tube(s * 1.39, 0.78, -2.69, 0.13, 0.23, iron, "z");
    box(s * 1.39, 0.795, -2.812, 0.18, 0.04, 0.019, steel);
  }
  box(0, 0.66, 2.17, 1.09, 0.12, 1.55, edge);
  for (let i = 0; i < 8; i++)
    box(0, 0.74, 1.65 + i * 0.15, 0.74, 0.042, 0.04, iron);
  box(0.72, 0.506, -3.083, 0.6, 0.15, 0.043, black);
  tube(-0.83, 0.41, -3.16, 0.19, 0.21, edge, "z");
  tube(-0.83, 0.41, -3.44, 0.038, 0.44, iron, "z");
  tube(1.43, 1.84, 1.57, 0.013, 2.45, black, "y", 7);
  for (let s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = i * 0.68 - 2.36;
      tube(s * 1.783, 0.505, z, 0.024, 0.021, iron, "x", 6);
      box(s * 1.787, 0.328, z, 0.023, 0.03, 0.64, edge);
    }
    // Hull lifting eyes, tool brackets and tow cable.
    for (let z of [-2.32, 2.38]) {
      put(new T.TorusGeometry(0.09, 0.022, 6, 12), iron, s * 1.442, 0.667, z);
      box(s * 1.53, 0.702, z, 0.32, 0.053, 0.08, steel);
    }
    tube(s * 1.64, 0.717, 0.11, 0.029, 4.87, iron, "z", 8);
    for (let z of [-1.6, 0, 1.55])
      box(s * 1.64, 0.725, z, 0.13, 0.076, 0.073, edge);
  }
  finish(root);
  const outline = [
    [-0.88, -1.21],
    [0.88, -1.21],
    [1.04, -0.66],
  ];
  for (let j = 0; j <= 32; j++)
    outline.push([
      1.055 * Math.cos((j * pi) / 32),
      0.15 + 1.12 * Math.sin((j * pi) / 32),
    ]);
  outline.push([-1.04, -0.66]);
  plate(outline, 0.088, 0.916, paint);
  plate(outline, 1.01, 0.046, edge);
  box(0, 0.57, -1.27, 1.88, 0.81, 0.36);
  tube(0, 0.57, -1.51, 0.313, 0.37, edge, "z", 32, 0.199);
  tube(0, 0.57, -1.98, 0.162, 0.77, paint, "z", 32, 0.103);
  tube(0, 0.57, -3.44, 0.103, 2.38, paint, "z", 24, 0.076);
  tube(0, 0.57, -4.71, 0.135, 0.27, edge, "z");
  tube(0, 0.57, -4.98, 0.16, 0.29, iron, "z");
  box(0, 0.57, -4.98, 0.322, 0.133, 0.154, black);
  tube(0, 0.57, -5.151, 0.147, 0.086, edge, "z");
  tube(0, 0.57, -5.2, 0.095, 0.02, black, "z");
  box(0, 0.59, 1.38, 1.85, 0.665, 0.55, edge);
  box(0, 0.933, 1.38, 1.88, 0.064, 0.58);
  for (let s of [-1, 1]) {
    box(0.68 * s, 0.59, 1.665, 0.063, 0.68, 0.058, iron);
    for (let j = 0; j < 4; j++)
      tube(s * 0.76, 0.31 + j * 0.16, -1.46, 0.036, 0.046, steel, "z", 6);
    for (let j = 0; j < 3; j++) {
      box(s * 1.072, 0.52, 0.07 + j * 0.117, 0.084, 0.694, 0.092, iron);
      for (let k = -1; k <= 1; k++)
        box(
          s * 1.123,
          0.51 + k * 0.21,
          0.07 + j * 0.117,
          0.044,
          0.075,
          0.104,
          steel,
        );
    }
  }
  tube(-0.44, 1.132, 0.405, 0.421, 0.19);
  tube(-0.44, 1.251, 0.405, 0.4, 0.063, edge);
  for (let j = 0; j < 8; j++) {
    let a = (j * pi) / 4;
    box(
      -0.44 + 0.403 * Math.sin(a),
      1.147,
      0.405 + 0.403 * Math.cos(a),
      0.154,
      0.071,
      0.032,
      black,
      0,
      a,
    );
  }
  tube(0.46, 1.102, 0.22, 0.33, 0.072);
  box(0.45, 1.17, 0.23, 0.21, 0.076, 0.04, iron);
  tube(0, 1.133, -0.57, 0.178, 0.13, edge);
  finish(turret);
  const marking = canvas(512, 256, (c) => {
    c.font = "900 222px sans-serif";
    c.lineWidth = 13;
    c.strokeStyle = "#eee6cd";
    c.fillStyle = "#6d3224";
    c.textAlign = "center";
    c.strokeText("214", 256, 209);
    c.fillText("214", 256, 209);
  });
  for (let s of [-1, 1]) {
    const m = new T.Mesh(
      new T.PlaneGeometry(0.81, 0.409),
      new T.MeshStandardMaterial({
        map: marking,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    m.position.set(s * 1.069, 0.608, -0.425);
    m.rotation.y = (s * pi) / 2;
    turret.add(m);
  }
  for (let s of [-1, 1]) {
    tube(s * 0.16, 0, 0, 0.385, 0.118, black, "x", 18);
    tube(s * 0.16, 0, 0, 0.352, 0.15, edge, "x", 18);
    tube(s * 0.16, 0, 0, 0.289, 0.173, iron, "x", 18);
    tube(s * 0.16, 0, 0, 0.246, 0.184, edge, "x", 16);
    tube(s * 0.16, 0, 0, 0.119, 0.242, steel, "x", 12);
    for (let i = 0; i < 8; i++)
      tube(
        s * 0.258,
        0.186 * Math.sin((i * pi) / 4),
        0.186 * Math.cos((i * pi) / 4),
        0.025,
        0.03,
        iron,
        "x",
        6,
      );
  }
  const wheels = finish(root, 20);
  box(0, 0, 0, 0.715, 0.068, 0.137, iron);
  box(0, -0.046, 0, 0.731, 0.036, 0.044, steel);
  for (let s of [-1, 1]) box(s * 0.265, 0.044, 0, 0.076, 0.061, 0.092, black);
  const links = finish(root, 184),
    temp = new T.Object3D();
  function set(mesh, i, x, y, z, angle) {
    temp.position.set(x, y, z);
    temp.rotation.x = angle;
    temp.updateMatrix();
    mesh.setMatrixAt(i, temp.matrix);
  }
  function update() {
    for (let side = 0; side < 2; side++) {
      const s = side * 2 - 1,
        t = drive.travel[side],
        row = drive.wheels.slice(side * 8, side * 8 + 8);
      row.forEach(({ y, z }, i) =>
        set(
          wheels,
          side * 10 + i,
          1.45 * s + ((i % 2) - 0.5) * 0.117,
          y,
          z,
          -t / 0.39,
        ),
      );
      for (let i = 0; i < 2; i++)
        set(
          wheels,
          side * 10 + 8 + i,
          1.45 * s,
          -0.404,
          (i * 2 - 1) * 2.89,
          -t / 0.39,
        );
      const points = [
        [-2.89, -0.814],
        ...row.map((w) => [w.z, w.y - 0.397]),
        [2.89, -0.814],
      ];
      for (let i = 1; i <= 12; i++)
        points.push([
          2.89 + 0.41 * Math.sin((i * pi) / 12),
          -0.404 - 0.41 * Math.cos((i * pi) / 12),
        ]);
      points.push([0, -0.044], [-2.89, 0.006]);
      for (let i = 1; i <= 12; i++)
        points.push([
          -2.89 - 0.41 * Math.sin((i * pi) / 12),
          -0.404 + 0.41 * Math.cos((i * pi) / 12),
        ]);
      let len = 0;
      const segments = points.slice(1).map(([z, y], i) => {
        const [a, b] = points[i],
          dz = z - a,
          dy = y - b,
          l = Math.hypot(dz, dy);
        len += l;
        return { a, b, dz, dy, l, end: len };
      });
      for (let i = 0; i < 92; i++) {
        const u = ((((i / 92 + t / len) % 1) + 1) % 1) * len,
          { a, b, dz, dy, l, end } =
            segments.find((v) => v.end > u) || segments.at(-1),
          k = 1 - (end - u) / l;
        set(
          links,
          side * 92 + i,
          s * 1.45,
          b + dy * k,
          a + dz * k,
          -Math.atan2(dy, dz),
        );
      }
    }
    wheels.instanceMatrix.needsUpdate = links.instanceMatrix.needsUpdate = true;
  }
  return { root, turret, update };
}
