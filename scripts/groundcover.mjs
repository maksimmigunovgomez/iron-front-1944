import { readFileSync, writeFileSync } from "node:fs";
for (const [name, index] of [
  ["fern_02", 2],
  ["grass_medium_01", 4],
]) {
  const dir = (process.env.RAW || "../raw") + "/" + name + "/";
  const doc = JSON.parse(readFileSync(dir + name + "_1k.gltf")),
    buf = readFileSync(dir + name + ".bin");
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
  const p = doc.meshes[index].primitives[0],
    pos = access(p.attributes.POSITION),
    uv = access(p.attributes.TEXCOORD_0),
    idx = access(p.indices);
  const data = new Float32Array(idx.length * 5);
  idx.forEach((v, i) =>
    data.set(
      [
        pos[v * 3],
        pos[v * 3 + 1],
        pos[v * 3 + 2],
        uv[v * 2],
        1 - uv[v * 2 + 1],
      ],
      i * 5,
    ),
  );
  writeFileSync("public/forest/" + name + ".bin", Buffer.from(data.buffer));
}
