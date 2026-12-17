import { forest } from "./forest.js";
import { nearby, terrainIndices } from "./lod.js";
import * as T from "three";
import { random, height, road, distance, clamp, surface, size } from "./sim.js";
const rand = random(324),
  { sin, cos, abs, min, max, PI } = Math;
export async function alps(scene, sim) {
  const loader = new T.TextureLoader();
  const [trail, grass, rock, normal, grassN, rockN, sky] = await Promise.all(
    [
      "rocky_trail-Diffuse",
      "forest_ground_04-Diffuse",
      "rocky_terrain_02-Diffuse",
      "rocky_trail-nor_gl",
      "forest_ground_04-nor_gl",
      "rocky_terrain_02-nor_gl",
      "sky",
    ].map(async (name) => {
      const tex = await loader.loadAsync("./" + name + ".jpg");
      if (!name.includes("nor_gl")) tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      return tex;
    }),
  );
  sky.mapping = T.EquirectangularReflectionMapping;
  scene.background = scene.environment = sky;
  scene.environmentIntensity = 0.59;
  scene.backgroundIntensity = 1.76;
  scene.fog = new T.FogExp2(0xb6c4ce, 0.00225);
  const light = new T.DirectionalLight(0xffdeae, 3.7);
  scene.add(
    light,
    light.target,
    new T.HemisphereLight(0xdbebff, 0xa98b6f, 1.07),
  );
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, {
    left: -22,
    right: 22,
    top: 22,
    bottom: -22,
    near: 0.5,
    far: 120,
  });
  light.shadow.normalBias = 0.036;
  light.shadow.bias = -0.00022;
  function grid(span, steps, sample, material) {
    const geo = new T.PlaneGeometry(span, span, steps, steps);
    geo.rotateX(-PI / 2);
    const { position, uv } = geo.attributes,
      colors = [];
    for (let i = 0; i < position.count; i++) {
      let x = position.getX(i),
        z = position.getZ(i);
      const [y, color] = sample(x, z);
      position.setY(i, y);
      uv.setXY(i, x / 6, z / 6);
      colors.push(color.r, color.g, color.b);
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, material);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return geo;
  }
  const underTank = { value: new T.Vector4() };
  const land = new T.MeshStandardMaterial({
    vertexColors: true,
    map: trail,
    normalMap: normal,
    normalScale: new T.Vector2(0.91, 0.91),
  });
  land.onBeforeCompile = (s) => {
    s.uniforms.tank = underTank;
    s.uniforms.grass = { value: grass };
    s.uniforms.grassNormal = { value: grassN };
    s.fragmentShader =
      "uniform vec4 tank;uniform sampler2D grass,grassNormal;\n" +
      s.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
 float blend=smoothstep(.04,.94,vColor.r);
 vec4 soil=texture2D(map,vMapUv);
 vec4 field=texture2D(grass,vMapUv*.72);
 diffuseColor=vec4(mix(soil.rgb*vec3(.65,.59,.51),field.rgb*vec3(.49,.69,.38),blend)*vColor.g,1.);
 float z=vMapUv.y*6.;
 float lane=abs(vMapUv.x*6.-18.*sin(z*.036)+.65*z*exp(-z*z/800.));
 float rut=1.-smoothstep(.2,.62,abs(lane-1.42)+.12*(field.g-.25));
 diffuseColor.rgb*=1.-.33*rut;
 diffuseColor.rgb*=.87+.34*texture2D(grass,vMapUv*.085).g;
 vec2 footprint=abs(mat2(tank.z,tank.w,-tank.w,tank.z)*(vMapUv*6.-tank.xy));
 float contact=length(max(footprint-vec2(1.47,2.6),vec2(0.)));
 diffuseColor.rgb*=mix(.16,1.,smoothstep(.0,.84,contact));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.68,.73)*(.45+field.g),vColor.b);
 
 `,
        )
        .replace("#include <color_fragment>", "")
        .replace(
          "#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\nroughnessFactor=mix(.92-.28*rut,.17,vColor.b);",
        )
        .replace(
          "#include <normal_fragment_maps>",
          T.ShaderChunk.normal_fragment_maps.replace(
            "texture2D( normalMap, vNormalMapUv )",
            "mix(texture2D(normalMap,vNormalMapUv),texture2D(grassNormal,vNormalMapUv*.72),blend)",
          ),
        );
  };
  const ground = grid(
    480,
    480,
    (x, z) => {
      const d = distance(x, z),
        g = surface(x, z);
      return [
        height(x, z),
        new T.Color(
          clamp((d - 3.1 + sin(z * 2) * 0.24) * 1.24, 0, 1),
          (g === "mud" ? 0.33 : 0.87) +
            rand() * 0.18 -
            0.36 * Math.exp(-((d - 1.5) ** 2) / 0.4),
          g === "ice" ? 0.86 : 0,
        ),
      ];
    },
    land,
  );
  function noise(x, z) {
    const a = Math.floor(x),
      b = Math.floor(z),
      u = x - a,
      v = z - b;
    const hash = (i, j) => {
      const h = sin(i * 54.3 + j * 97.6) * 18971;
      return h - Math.floor(h);
    };
    return (
      (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - v) +
      (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * v
    );
  }
  const ridge = new T.MeshStandardMaterial({
    map: rock,
    normalMap: rockN,
    vertexColors: true,
    roughness: 0.92,
  });
  ridge.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
 vec3 face=normalize(vNormal*.72 + normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)))*.28);
 float detail=texture2D(map,vMapUv*.28).g;
 float snow=smoothstep(.88,1.08,(vec4(face,0.)*viewMatrix).y+vColor.r*.65+detail*.39);
 snow*=smoothstep(.0,.16,vColor.r+.018);
 diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.6,.78,1.05),vec3(.7,.78,.85)*(.55+detail+diffuseColor.g*.85),snow);`,
      )
      .replace("#include <color_fragment>", "");
  };
  grid(
    1350,
    151,
    (x, z) => {
      let d = Math.max(abs(x), abs(z)),
        f = 0;
      for (let k = 1; k < 64; k *= 2)
        f += (1 - abs(noise((x * k) / 142, (z * k) / 142) * 2 - 1)) / k ** 0.86;
      let y =
        clamp((d - 213) / 173, 0, 1) *
          (25 + f * 63 + 34 * cos(x * 0.021 + z * 0.013)) -
        25;
      return [y, new T.Color(clamp((y - 58) / 120, 0, 1), 1, 1)];
    },
    ridge,
  );
  const o = new T.Object3D();
  function batch(geo, material, items, cast = false) {
    const mesh = new T.InstancedMesh(geo, material, items.length);
    items.forEach(([x, y, z, w, h, d, a, col], i) => {
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      o.rotation.set(0, a, 0);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, new T.Color(col));
    });
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  const trees = [],
    stones = [],
    posts = [],
    blades = [];
  // Bake soft ambient occlusion into the field around static objects.
  function shade(x, z, radius) {
    const colors = ground.attributes.color;
    for (let i = Math.ceil(x - radius); i <= x + radius; i++)
      for (let j = Math.ceil(z - radius); j <= z + radius; j++) {
        if (Math.abs(i) > 240 || Math.abs(j) > 240) continue;
        const q = (j + 240) * 481 + i + 240;
        colors.setY(
          q,
          colors.getY(q) *
            (1 - 0.68 * max(0, 1 - Math.hypot(i - x, j - z) / radius)),
        );
      }
  }
  for (let i = 0; i < 2210; i++) {
    const x = (rand() - 0.5) * 474,
      z = (rand() - 0.5) * 474,
      h = 6 + rand() * 15,
      y = height(x, z);
    if (
      distance(x, z) < 9 ||
      Math.hypot(x, z) < 15 ||
      noise(x / 26, z / 26) < 0.35
    )
      continue;
    shade(x, z, h * 0.39);
    const tint = 0.72 + rand() * 0.65;
    const species = h < 10 ? 0 : i % 4 === 0 ? 2 : 1,
      w = h * (species === 0 ? 0.66 : 0.51);
    trees.push([
      x,
      y,
      z,
      w,
      h,
      w,
      i * 2.399,
      new T.Color(tint * 0.82, tint * 0.86, tint * 0.79),
      species,
    ]);
    sim.obstacle(x, y + h * 0.26, z, 0.22, h * 0.37, 0.22);
  }
  const woods = await forest(batch, trees);
  for (let i = 0; i < 880; i++) {
    const x = (rand() - 0.5) * 430,
      z = (rand() - 0.5) * 430,
      w = 0.28 + rand() ** 3 * 3;
    if (distance(x, z) < 5 + w) continue;
    shade(x, z, w * 1.65);
    stones.push([
      x,
      height(x, z) - 0.12,
      z,
      w,
      w * 0.71,
      w * 0.9,
      rand() * 6,
      0xb4aea6,
    ]);
    if (w > 1) sim.obstacle(x, height(x, z), z, w * 0.66, w * 0.46, w * 0.65);
  }
  const rocks = batch(
    new T.DodecahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ map: rock, flatShading: true }),
    stones,
    true,
  );
  for (let z = -216; z < 220; z += 18)
    for (let s of [-1, 1]) {
      const x = road(z) + s * 4.6,
        y = height(x, z);
      posts.push(
        [x, y + 0.32, z, 0.17, 1, 0.17, 0, 0xbfb8a4],
        [x, y + 0.64, z, 0.18, 0.193, 0.18, 0, 0x35312b],
      );
    }
  const milestones = batch(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial(),
    posts,
    true,
  );
  const tuft = [],
    colors = [];
  for (let i = 0; i < 8; i++) {
    const x = rand() - 0.5,
      z = rand() - 0.5,
      h = 0.14 + rand() * 0.26;
    tuft.push(x - 0.024, 0, z, x + 0.024, 0, z, x + rand() * 0.26, h, z + 0.1);
    colors.push(0.07, 0.07, 0.02, 0.1, 0.11, 0.04, 0.38, 0.35, 0.15);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(tuft, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  for (let i = 0; i < 6400; i++) {
    const x = (rand() - 0.5) * 86,
      z = (rand() - 0.5) * 136;
    if (distance(x, z) < 3.7 || surface(x, z) === "ice") continue;
    blades.push([
      x,
      height(x, z) - 0.084,
      z,
      1,
      0.6 + rand(),
      1,
      rand() * PI,
      0xffffff,
    ]);
  }
  const grassMesh = batch(
    g,
    new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }),
    blades,
  );
  const index = terrainIndices(ground, 240),
    showGrass = nearby(grassMesh, () => -0.06),
    showRocks = nearby(rocks, () => -0.12);
  const showPosts = nearby(milestones, (_, i) => (i % 2 ? 0.64 : 0.32));
  const loose = [],
    gravel = random(35);
  for (let i = 0; i < 4700; i++) {
    const z = (gravel() - 0.5) * 470,
      x = road(z) + (gravel() > 0.5 ? 1 : -1) * (0.6 + gravel() ** 0.52 * 4);
    const w = 0.026 + 0.104 * gravel() ** 2;
    loose.push([
      x,
      0,
      z,
      w,
      w * 0.69,
      w * 1.35,
      gravel() * PI,
      gravel() > 0.5 ? 0x635c50 : 0x958779,
    ]);
  }
  const pebbles = batch(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ roughness: 0.88, flatShading: true }),
    loose,
  );
  const showPebbles = nearby(pebbles, (h) => -h * 0.21);
  let prevX = Infinity,
    prevZ = Infinity,
    lastLow;
  function update(x, z, low) {
    if (lastLow === low && Math.abs(prevX - x) < 5 && Math.abs(prevZ - z) < 5)
      return;
    prevX = x;
    prevZ = z;
    lastLow = low;
    const sample = index(x, z, low);
    showGrass(x, z, low ? 23 : 46, sample);
    showRocks(x, z, low ? 78 : 160, sample);
    woods.update(x, z, low, sample);
    showPebbles(x, z, low ? 20 : 36, sample);
    showPosts(x, z, Infinity, sample);
  }
  return { light, wind: woods.wind, underTank, update };
}
