// Orthographic LOD baker for Poly Haven glTF files. Run offline from the project root.
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const textures = "public/forest/";
const W = 1280,
  H = 2048;
for (const [tree, height, width] of [
  ["fir_sapling_medium", 9, 5.6],
  ["fir_tree_01", 19, 8],
  ["pine_tree_01", 20.5, 9.5],
]) {
  const dir = (process.env.RAW || "../raw") + "/" + tree + "/";
  const doc = JSON.parse(readFileSync(dir + tree + "_1k.gltf")),
    buf = readFileSync(dir + tree + ".bin");
  function access(i) {
    const a = doc.accessors[i],
      v = doc.bufferViews[a.bufferView],
      Type = {
        5126: Float32Array,
        5123: Uint16Array,
        5125: Uint32Array,
        5121: Uint8Array,
      }[a.componentType];
    return new Type(
      buf.buffer,
      buf.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0),
      v.byteLength / Type.BYTES_PER_ELEMENT,
    );
  }
  const alpha = execFileSync(
    "convert",
    [
      dir + readdirSync(dir).find((s) => s.includes("alpha")),
      "-resize",
      "1024x1024!",
      "-depth",
      "8",
      "gray:-",
    ],
    { maxBuffer: 2 ** 22 },
  );
  const pixels = Buffer.alloc(W * H * 4),
    depth = new Float32Array(W * H).fill(-100);
  const leaves = tree.includes("sapling") ? 1 : 2;
  for (const part of doc.meshes[0].primitives) {
    const leaf = part.material === leaves,
      positions = access(part.attributes.POSITION),
      uv = access(part.attributes.TEXCOORD_0),
      normal = access(part.attributes.NORMAL),
      indices = access(part.indices);
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        c = indices[i + 2];
      const ax = (positions[3 * a] * W) / width + W / 2,
        ay = H - (positions[3 * a + 1] * H) / height;
      const bx = (positions[3 * b] * W) / width + W / 2,
        by = H - (positions[3 * b + 1] * H) / height;
      const cx = (positions[3 * c] * W) / width + W / 2,
        cy = H - (positions[3 * c + 1] * H) / height;
      const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(det) < 0.01) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
        x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
        y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy)));
      const intensity =
        0.58 +
        0.39 * Math.max(0, normal[3 * a + 1] * 0.82 - normal[3 * a] * 0.5) +
        0.19 * (1 - ay / H);
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const s = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det;
          const t = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det,
            u = 1 - s - t;
          if (s < 0 || t < 0 || u < 0) continue;
          const z =
              positions[3 * a + 2] * s +
              positions[3 * b + 2] * t +
              positions[3 * c + 2] * u,
            k = y * W + x;
          if (z <= depth[k]) continue;
          if (leaf) {
            const X = 1024 * (uv[a * 2] * s + uv[b * 2] * t + uv[c * 2] * u),
              Y =
                1024 *
                (uv[a * 2 + 1] * s + uv[b * 2 + 1] * t + uv[c * 2 + 1] * u);
            if (
              alpha[(Math.floor(X) & 1023) + 1024 * (Math.floor(Y) & 1023)] < 88
            )
              continue;
          }
          const light =
            intensity *
            (leaf
              ? 0.63 +
                Math.min(0.73, Math.hypot(ax / W - 0.5, z / width) * 1.76)
              : 0.85);
          pixels[4 * k] = (leaf ? 94 : 104) * light;
          pixels[4 * k + 1] = (leaf ? 112 : 82) * light;
          pixels[4 * k + 2] = (leaf ? 70 : 61) * light;
          pixels[4 * k + 3] = 255;
          depth[k] = z;
        }
    }
  }
  const out = textures + tree + ".webp";
  execFileSync(
    "convert",
    [
      "-size",
      W + "x" + H,
      "-depth",
      "8",
      "rgba:-",
      "-resize",
      "640x1024!",
      "-quality",
      "89",
      out,
    ],
    { input: pixels },
  );
  console.log(out);
}
