import * as T from "three";
import { random, height, distance, surface } from "./sim.js";
import { nearby } from "./lod.js";
const PI = Math.PI;
const names = ["fir_sapling_medium", "fir_tree_01", "pine_tree_01"];
async function texture(name) {
  const t = await new T.TextureLoader().loadAsync("./forest/" + name + ".webp");
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}
async function groundcover(name) {
  const response = await fetch("./forest/" + name + ".bin");
  if (!response.ok) throw Error(name);
  const buf = new T.InterleavedBuffer(
    new Float32Array(await response.arrayBuffer()),
    5,
  );
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.InterleavedBufferAttribute(buf, 3, 0));
  g.setAttribute("uv", new T.InterleavedBufferAttribute(buf, 2, 3));
  g.computeVertexNormals();
  return g;
}
// Radial tiers at short range. Each wedge uses a slice of the corresponding crown.
function branches(type) {
  const pos = [],
    uv = [],
    idx = [],
    rng = random(8 + type);
  const tiers = type === 0 ? 12 : 10,
    start = type === 0 ? 0.025 : 0.135;
  for (let j = 0; j < tiers; j++) {
    const y = start + ((1 - start) * j) / tiers;
    for (let k = 0; k < 6; k++) {
      const angle = (PI * k) / 3 + j * 2.399;
      const upper = Math.min(1, y + ((1 - start) / tiers) * 1.14),
        w = 0.38 + rng() * 0.19;
      const u = k % 2;
      const slope = (rng() - 0.5) * 0.045;
      const i = pos.length / 3;
      for (const h of [y, upper]) {
        pos.push(0, h, 0, w * Math.cos(angle), h + slope, w * Math.sin(angle));
        uv.push(0.5, h, u, h);
      }
      idx.push(i, i + 1, i + 2, i + 1, i + 2, i + 3);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export async function forest(batch, trees) {
  const rng = random(826),
    wind = { value: 0 };
  const [sapling, fir, pine, bark, fern, grass, fernGeo, grassGeo] =
    await Promise.all(
      [...names, "bark", "fern_02", "grass_medium_01"]
        .map(texture)
        .concat([groundcover("fern_02"), groundcover("grass_medium_01")]),
    );
  bark.wrapS = bark.wrapT = T.RepeatWrapping;
  bark.repeat.set(2, 7);
  function foliage(map, cut) {
    const mat = new T.MeshLambertMaterial({
      map,
      side: T.DoubleSide,
      alphaTest: cut,
      emissive: 0x10160c,
    });
    mat.onBeforeCompile = (s) => {
      s.uniforms.wind = wind;
      s.vertexShader =
        "uniform float wind;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
 float gust=sin(wind*1.5+instanceMatrix[3].x*.19+instanceMatrix[3].z*.22);
 transformed.x+=.014*position.y*position.y*gust;
 `,
        );
    };
    return mat;
  }
  const layers = [];
  function layer(mesh, radius, base, min = 0) {
    const select = nearby(mesh, base);
    layers.push((x, z, low, sample) =>
      select(
        x,
        z,
        typeof radius === "number" ? radius : radius(low),
        sample,
        typeof min === "number" ? min : min(low),
      ),
    );
  }
  const trunks = [],
    small = [],
    tufts = [];
  const boundary = (low) => (low ? 24 : 40);
  for (let species = 0; species < 3; species++) {
    const items = trees.filter((t) => t[8] === species);
    const distant = [];
    for (const t of items) {
      const [x, y, z, w, h, d, a, col] = t;
      for (let j = 0; j < 2; j++)
        distant.push([x, y, z, w, h, w, a + (j * PI) / 2, col]);
      trunks.push([x, y, z, h * 0.013, h, h * 0.013, a, 0xae9f90]);
    }
    const map = [sapling, fir, pine][species];
    layer(
      batch(
        new T.PlaneGeometry().translate(0, 0.5, 0),
        foliage(map, 0.29),
        distant,
      ),
      Infinity,
      () => -0.21,
      boundary,
    );
    layer(
      batch(branches(species), foliage(map, 0.34), items, true),
      boundary,
      () => -0.21,
    );
  }
  layer(
    batch(
      new T.CylinderGeometry(0.13, 1, 1, 9, 1).translate(0, 0.44, 0),
      new T.MeshStandardMaterial({ map: bark }),
      trunks,
      true,
    ),
    boundary,
    (h) => -0.08,
  );
  // Deterministic clusters on the margins of the track and under the trees.
  for (let i = 0; i < 6900; i++) {
    const x = (rng() - 0.5) * 114,
      z = (rng() - 0.5) * 350,
      d = distance(x, z);
    if (d < 3.6 || surface(x, z) === "ice") continue;
    const target = d > 5 && rng() < 0.35 ? small : tufts;
    const h = 0.63 + rng() * 1.28;
    target.push([
      x,
      height(x, z),
      z,
      h,
      h,
      h,
      rng() * PI * 2,
      target === small ? 0x879959 : 0xc2b673,
    ]);
  }
  layer(
    batch(fernGeo, foliage(fern, 0.36), small),
    (low) => (low ? 12 : 19),
    () => -0.023,
  );
  layer(
    batch(grassGeo, foliage(grass, 0.37), tufts),
    (low) => (low ? 12 : 18),
    () => -0.024,
  );
  return {
    update(x, z, low, sample) {
      for (const select of layers) select(x, z, low, sample);
    },
    wind,
  };
}
