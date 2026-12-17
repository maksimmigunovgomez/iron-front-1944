import * as T from "three";

// Evaluate altitude and light scattering per vertex. No full-screen passes on iPad.
export function atmosphere(scene) {
  const done = new Set();
  scene.traverse((obj) => {
    if (!obj.isMesh || done.has(obj.material)) return;
    const m = obj.material;
    done.add(m);
    const build = m.onBeforeCompile,
      key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => key + "-aerial";
    m.onBeforeCompile = function (shader, renderer) {
      build.call(this, shader, renderer);
      shader.vertexShader =
        "varying vec2 vAir;\n" +
        shader.vertexShader.replace(
          "#include <fog_vertex>",
          `
 #include <fog_vertex>
 vec3 ray=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;
 float depth=length(ray);
 float elevation=ray.y+cameraPosition.y;
 float mist=exp(-max(0.,elevation-1.)*.052);
 float path=max(0.,depth-12.);
 float sun=pow(max(0.,dot(ray/max(depth,.001),normalize(vec3(19.,31.,-48.)))),6.);
 vAir=vec2(1.-exp(-path*(.0011+.0032*mist)),sun);
 `,
        );
      shader.fragmentShader =
        "varying vec2 vAir;\n" +
        shader.fragmentShader.replace(
          "#include <fog_fragment>",
          `
 #include <fog_fragment>
 vec3 tint=mix(vec3(.74,.79,.82),vec3(1.,.88,.69),vAir.y);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,tint,vAir.x*.78);
 `,
        );
    };
  });
}
