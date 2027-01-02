import { WAVE_VERTEX } from "./waves";
import * as THREE from "three";

/**
 * Uniforms shared by every world material. The track is simulated perfectly
 * straight; `uBend` curves it on the GPU only, which hides the horizon and makes
 * the run feel like it winds without complicating collision.
 */
export const shared = {
  uTime: { value: 0 },
  uStage: { value: 0 },
  uBend: { value: new THREE.Vector2(0, 0) },
  uSunView: { value: new THREE.Vector3(0, 1, 0) },
  uNoise: { value: null as THREE.Texture | null },
};

export const PALETTE = {
  fog: new THREE.Color("#a9dcd6"),
  skyTop: new THREE.Color("#2b9fd0"),
  skyMid: new THREE.Color("#7fd3e2"),
  skyLow: new THREE.Color("#e9f6dc"),
  sun: new THREE.Color("#fff0c9"),
};
export const SUN = new THREE.Vector3(0.52, 0.78, -0.3).normalize();

const BEND = /* glsl */ `
  float bendZ = mvPosition.z * mvPosition.z;
  mvPosition.xyz += viewMatrix[1].xyz * (uBend.y * bendZ) + viewMatrix[0].xyz * (uBend.x * bendZ);
  gl_Position = projectionMatrix * mvPosition;
`;

/** Built-in materials only pass UVs through when a map needs them; these shaders always do. */
const withUv = <M extends THREE.Material>(m: M): M => Object.assign(m, { defines: { ...(m as { defines?: object }).defines, USE_UV: "" } });

type Shader = THREE.WebGLProgramParametersWithUniforms;

/** Adds curvature (and optionally wind) to a built-in material. */
export function enhance<M extends THREE.Material>(material: M, options: { sway?: boolean; leaf?: boolean; patch?: (s: Shader) => void } = {}): M {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\nuniform vec2 uBend;\n${options.sway ? "attribute float aSway;" : ""}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${BEND}`);
    if (options.sway) {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float phase = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.43;
        #else
          float phase = 0.0;
        #endif
        float gust = 0.65 + 0.35 * sin(uTime * 0.7 + phase * 0.3);
        transformed.x += aSway * gust * (0.35 * sin(uTime * 1.7 + phase) + 0.12 * sin(uTime * 4.3 + phase * 2.1 + position.y));
        transformed.z += aSway * gust * 0.22 * sin(uTime * 1.3 + phase * 1.7);`,
      );
    }
    if (options.leaf) {
      // Sun shining through leaves: cheap translucency for backlit blades.
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uSunView;")
        .replace(
          "#include <opaque_fragment>",
          /* glsl */ `outgoingLight += diffuseColor.rgb * vec3(1.0, 0.93, 0.6) * (0.5 * saturate(dot(-normal, uSunView)) + 0.05);
          #include <opaque_fragment>`,
        );
    }
    options.patch?.(shader);
  };
  material.customProgramCacheKey = () => `ts-${options.sway ? 1 : 0}${options.leaf ? 1 : 0}${options.patch ? material.name : ""}`;
  return material;
}

/** Tileable value-noise texture: R/G = fbm at two scales, B = ridges, A = fine grain. */
export function createNoiseTexture(size = 256): THREE.DataTexture {
  let seed = 1337;
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  const layer = (cellsAcross: number, octaves: number) => {
    const out = new Float32Array(size * size);
    let amp = 0.5;
    for (let o = 0; o < octaves; o++) {
      const n = cellsAcross << o;
      const grid = Float32Array.from({ length: n * n }, rnd);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const gx = (x / size) * n, gy = (y / size) * n;
        const x0 = Math.floor(gx), y0 = Math.floor(gy);
        const fx = gx - x0, fy = gy - y0;
        const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
        const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
        const a = grid[y0 * n + x0], b = grid[y0 * n + x1], c = grid[y1 * n + x0], d = grid[y1 * n + x1];
        out[y * size + x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
      }
      amp *= 0.5;
    }
    return out;
  };
  const a = layer(4, 5), b = layer(8, 4), c = layer(5, 4), d = layer(32, 3);
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = a[i] * 255;
    data[i * 4 + 1] = b[i] * 270;
    data[i * 4 + 2] = Math.max(0, 1 - Math.abs(c[i] - 0.47) * 9) * 255;
    data[i * 4 + 3] = Math.min(255, d[i] * 290);
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** `vGround` carries segment-local x/z, so textures tile seamlessly across segments (40 m = 5 tiles). */
function createTerrain(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ name: "terrain", roughness: 0.92 });
  return enhance(material, {
    patch: (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform int uStage; varying float vWave; attribute float aRuins;\nvarying vec3 vGround;\nvarying float vRuins;\nvarying vec3 vUp;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nif (uStage != 0 && uStage != 6 && abs(position.x)>4.2) { transformed.y = (uStage == 2 || uStage == 7) ? min(0.52,(abs(position.x)-4.2)*0.24) : 0.; }\nvGround = transformed;\nvRuins = aRuins;\nvUp = normal;\n" + WAVE_VERTEX);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D uNoise; uniform float uTime; uniform int uStage; varying float vWave;\nvarying vec3 vGround;\nvarying float vRuins;\nvarying vec3 vUp;")
        .replace("#include <color_fragment>", /* glsl */ `
          vec2 g = vGround.xz;
          vec4 broad = texture2D(uNoise, g / 20.0);
          vec4 mid = texture2D(uNoise, g / 8.0);
          vec4 fine = texture2D(uNoise, g / 2.5);
          float ax = abs(g.x);
          float wob = (mid.r - 0.47) * 2.4;

          vec3 grass = mix(vec3(0.075, 0.23, 0.035), vec3(0.24, 0.46, 0.06), smoothstep(0.3, 0.65, broad.r * 0.6 + mid.g * 0.4));
          grass = mix(grass, vec3(0.42, 0.56, 0.11), smoothstep(0.5, 0.75, fine.g) * 0.4);
          grass *= 0.78 + 0.45 * fine.a;

          vec3 dirt = mix(vec3(0.42, 0.25, 0.125), vec3(0.66, 0.45, 0.25), smoothstep(0.25, 0.7, mid.g * 0.6 + fine.r * 0.5));
          dirt *= 0.84 + 0.3 * fine.a;
          // Pebbles pressed into the path.
          float pebble = smoothstep(0.62, 0.7, texture2D(uNoise, g / 1.6 + 0.37).g);
          dirt = mix(dirt, vec3(0.6, 0.55, 0.46), pebble * 0.55);
          // Three worn tracks, with grass surviving between them: the lanes.
          float strip = 1.0 - smoothstep(0.1, 0.36, abs(ax - 1.2) + wob * 0.12);
          float edge = smoothstep(3.55, 4.25, ax + wob * 0.55);
          float green = max(edge, strip * smoothstep(0.36, 0.56, mid.g + fine.r * 0.25 - 0.06) * 0.92);

          // Ruin stretches swap dirt for flagstones.
          vec2 cell = vec2(g.x / 1.2 + 0.5, g.y / 1.25);
          cell.x += 0.5 * mod(floor(cell.y), 2.0);
          vec2 q = abs(fract(cell) - 0.5);
          float joint = smoothstep(0.43, 0.48, max(q.x, q.y) + (fine.r - 0.5) * 0.07);
          float slab = texture2D(uNoise, floor(cell) * 0.137).a;
          vec3 stone = mix(vec3(0.42, 0.36, 0.25), vec3(0.62, 0.54, 0.38), slab) * (0.8 + 0.4 * fine.r);
          stone = mix(stone, grass * 0.7, joint * 0.85);
          stone = mix(stone, grass, smoothstep(0.55, 0.7, mid.r) * 0.55);
          vec3 path = mix(dirt, stone, vRuins);
          green = mix(green, edge, vRuins);

          vec3 ground = mix(path, grass, green);
          // Shoreline: damp sand, then dark river bed.
          float level = vGround.y + (mid.r - 0.47) * 0.35;
          ground = mix(ground, vec3(0.62, 0.52, 0.33) * (0.75 + 0.4 * fine.r), smoothstep(-0.12, -0.34, level));
          ground = mix(ground, vec3(0.13, 0.25, 0.2), smoothstep(-0.6, -1.2, level));
          // Bare rock on anything steep.
          vec3 cliffRock = mix(vec3(0.1, 0.13, 0.13), vec3(0.3, 0.33, 0.31), texture2D(uNoise, vec2(g.x * 0.3 + g.y * 0.35, vGround.y * 0.25)).r * 1.3);
          ground = mix(cliffRock, ground, smoothstep(0.5, 0.78, vUp.y));
          ground *= smoothstep(-4.2, -0.35, vGround.y) * 0.94 + 0.06;
          // The playable watercourse ends at the lip of a chasm or spillway.
          vec2 stream = vec2(g.x/5.,g.y/10.);
          float swell = texture2D(uNoise,stream + vec2(0.,uTime*0.085)).g;
          float crest = texture2D(uNoise,stream*1.5 + vec2(0.,-uTime*0.14)).b;
          vec3 lagoon = mix(vec3(0.002,0.19,0.34),vec3(0.02,0.8,0.8),smoothstep(0.19,0.8,swell));
          float stripe = smoothstep(3.44,3.56,ax)*(1.-smoothstep(3.77,3.88,ax));
          lagoon = mix(lagoon, mix(vec3(1.),vec3(1.,0.21,0.025),step(1.,mod(g.y,2.))),stripe);
          lagoon += vec3(0.58,0.85,1.)*smoothstep(0.82,0.98,crest + swell*0.15);
          float surface = smoothstep(-0.2,-0.01,vGround.y);
          float channel = (1.-smoothstep(3.82,4.28,ax+wob*0.14))*smoothstep(-0.12,-0.01,vGround.y);
          if (uStage == 9) {
            vec3 asphalt = vec3(.176,.19,.223)*(.82+.32*fine.g);
            float skid = abs(abs(mod(g.x+1.2,2.4)-1.2)-.66);
            asphalt *= 1.-.21*(1.-smoothstep(.05,.16,skid))*smoothstep(.26,.61,mid.b);
            float line = (1.-smoothstep(.034,.065,abs(ax-1.2)))*step(2.4,mod(g.y,5.));
            asphalt = mix(asphalt,vec3(.96),max(line,smoothstep(3.47,3.52,ax)));
            vec3 kerb = mix(vec3(.95,.014,.019),vec3(.97),step(1.,mod(g.y,2.)));
            ground = mix(asphalt,kerb,smoothstep(3.6,3.64,ax));
            ground = mix(ground,vec3(.17,.57,.043)*(.68+.52*mid.r),smoothstep(4.08,4.12,ax));
          } else if (uStage == 6) {
            ground = mix(ground,lagoon,channel);
          } else if (uStage == 1) {
            vec3 street = vec3(0.145,0.17,0.235)*(0.82+0.35*fine.g);
            float dash = (1.-smoothstep(0.035,0.064,abs(ax-1.2)))*step(2.,mod(g.y,4.));
            street = mix(street,vec3(1.,0.77,0.28),dash);
            ground = mix(ground,mix(street,stone,step(4.,ax)),surface);
          } else if ((uStage == 2 || uStage == 7)) {
            vec3 snow = mix(vec3(0.38,0.61,0.88),vec3(0.96,0.99,1.),0.56*mid.g+0.44*fine.g);
            float tracks = smoothstep(0.16,0.28,abs(mod(g.x+1.2,2.4)-1.2));
            ground = mix(ground,snow*(0.84+0.16*tracks),surface);
          } else if (uStage == 3) {
            float lip = smoothstep(0.81,1.,vWave + (mid.g-0.5)*0.27);
            vec3 waveColor = lagoon * (0.74 + 0.36*vWave);
            waveColor = mix(waveColor,vec3(0.85,1.,1.),lip*(0.6+0.4*fine.g)*(1.-stripe));
            ground = mix(ground,waveColor,surface);
          } else if (uStage == 4) {
            vec3 rock = mix(vec3(0.14,0.09,0.25),vec3(0.41,0.34,0.54),slab)*(1.-joint*0.55);
            float trim = 1.-smoothstep(0.045,0.079,abs(ax-3.62));
            ground = mix(ground,mix(rock,vec3(1.,0.64,0.15),trim),surface);
          }
          diffuseColor.rgb = ground;
        `)
        .replace("#include <roughnessmap_fragment>", `
          #include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor,0.18,uStage == 3 ? surface : uStage == 6 ? channel : 0.0);
        `)
        .replace("#include <normal_fragment_maps>", /* glsl */ `
          vec2 hx = vec2(texture2D(uNoise, (vGround.xz + vec2(0.06, 0.0)) / 2.5).r - texture2D(uNoise, (vGround.xz - vec2(0.06, 0.0)) / 2.5).r,
                         texture2D(uNoise, (vGround.xz + vec2(0.0, 0.06)) / 2.5).r - texture2D(uNoise, (vGround.xz - vec2(0.0, 0.06)) / 2.5).r);
          normal = normalize(normal - (viewMatrix * vec4(hx.x, 0.0, hx.y, 0.0)).xyz * 1.6);
        `);
    },
  });
}

function createWater(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ name: "water", roughness: 0.12, metalness: 0, transparent: true, depthWrite: false });
  return enhance(material, {
    patch: (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aDepth;\nvarying vec3 vGround;\nvarying float vDepth;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGround = position;\nvDepth = aDepth;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D uNoise;\nuniform float uTime;\nvarying vec3 vGround;\nvarying float vDepth;\nconst vec2 FLOW = vec2(-0.7, 1.3);\nvec4 ripple(vec2 p) { return texture2D(uNoise, (p - FLOW * uTime) / 8.0); }")
        .replace("#include <color_fragment>", /* glsl */ `
          vec2 g = vGround.xz;
          vec4 a = ripple(g);
          vec4 b = texture2D(uNoise, (g - FLOW * uTime * 1.7) / 4.0 + 0.31);
          float depth = clamp(vDepth, 0.0, 1.0);
          vec3 tint = mix(vec3(0.16, 0.62, 0.56), vec3(0.02, 0.3, 0.38), smoothstep(0.1, 0.9, depth));
          tint = mix(tint, vec3(0.32, 0.85, 0.78), smoothstep(0.55, 0.95, a.b * b.b + 0.15 * a.r) * 0.6);
          float foam = smoothstep(0.24, 0.05, vDepth + (b.r - 0.5) * 0.35) * smoothstep(0.25, 0.6, b.b + a.g * 0.5);
          foam = max(foam, smoothstep(0.72, 0.9, a.b * b.b) * 0.7);
          diffuseColor.rgb = mix(tint, vec3(0.95, 1.0, 0.98), foam);
          diffuseColor.a = mix(0.68, 0.9, depth) * smoothstep(-0.02, 0.06, vDepth);
          diffuseColor.a = max(diffuseColor.a, foam * 0.9);
        `)
        .replace("#include <normal_fragment_maps>", /* glsl */ `
          vec2 e = vec2(0.18, 0.0);
          vec2 slope = vec2(ripple(vGround.xz + e.xy).g - ripple(vGround.xz - e.xy).g, ripple(vGround.xz + e.yx).g - ripple(vGround.xz - e.yx).g)
                     + 0.6 * vec2(ripple(vGround.xz * 2.3 + e.xy).r - ripple(vGround.xz * 2.3 - e.xy).r, ripple(vGround.xz * 2.3 + e.yx).r - ripple(vGround.xz * 2.3 - e.yx).r);
          normal = normalize(normal - (viewMatrix * vec4(slope.x, 0.0, slope.y, 0.0)).xyz * 1.5);
        `);
    },
  });
}

/** Falling water: uv.y runs down the sheet, uv.x across it. */
function createWaterfall(): THREE.MeshStandardMaterial {
  const material = withUv(new THREE.MeshStandardMaterial({ name: "waterfall", roughness: 0.35, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  return enhance(material, {
    patch: (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D uNoise;\nuniform float uTime;")
        .replace("#include <color_fragment>", /* glsl */ `
          vec2 p = vec2(vUv.x * 0.9, vUv.y * 0.35 - uTime * 0.42);
          float streak = texture2D(uNoise, p * vec2(1.0, 0.45)).r + 0.6 * texture2D(uNoise, p * vec2(2.7, 0.8) + 0.4).g;
          float white = smoothstep(0.55, 0.95, streak + smoothstep(0.75, 1.0, vUv.y) * 0.6);
          diffuseColor.rgb = mix(vec3(0.3, 0.72, 0.75), vec3(1.0), white);
          float side = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
          diffuseColor.a = side * mix(0.62, 0.97, white) * smoothstep(1.0, 0.93, vUv.y);
        `);
    },
  });
}

/** Additive quads (light shafts, soft dots, mist). uv.x 0..1 across, uv.y 0..1 along. */
function createSoft(kind: "shaft" | "mist"): THREE.MeshBasicMaterial {
  const material = withUv(new THREE.MeshBasicMaterial({
    name: kind,
    color: kind === "shaft" ? "#fff3c4" : "#ffffff",
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: kind === "shaft" ? THREE.AdditiveBlending : THREE.NormalBlending,
    fog: false,
  }));
  return enhance(material, {
    patch: (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform sampler2D uNoise;")
        .replace("#include <color_fragment>", kind === "shaft"
          ? "float s = sin(vUv.x * 3.14159); diffuseColor.a = s * s * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.45, vUv.y) * 0.17 * (0.75 + 0.25 * sin(uTime * 0.6 + vUv.x * 5.0));"
          : "float r = length(vUv - 0.5) * 2.0; float n = texture2D(uNoise, vUv * 0.4 + vec2(uTime * 0.02, uTime * 0.05)).r; diffuseColor.a = smoothstep(1.0, 0.1, r) * n * 0.75;");
    },
  });
}

export type MaterialSet = ReturnType<typeof createMaterials>;

export function createMaterials() {
  shared.uNoise.value ??= createNoiseTexture();
  return {
    solid: enhance(new THREE.MeshStandardMaterial({ name: "solid", vertexColors: true, roughness: 0.88 })),
    leaf: enhance(new THREE.MeshStandardMaterial({ name: "leaf", vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }), { sway: true, leaf: true }),
    glow: enhance(new THREE.MeshBasicMaterial({ name: "glow", vertexColors: true, toneMapped: false })),
    gold: enhance(new THREE.MeshStandardMaterial({ name: "gold", vertexColors: true, roughness: 0.3, metalness: 0.55, emissive: "#c86a00", emissiveIntensity: 0.35 })),
    terrain: createTerrain(),
    water: createWater(),
    waterfall: createWaterfall(),
    shaft: createSoft("shaft"),
    mist: createSoft("mist"),
  };
}

export function createSky(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { ...shared, top: { value: PALETTE.skyTop }, mid: { value: PALETTE.skyMid.clone() }, low: { value: PALETTE.skyLow }, haze: { value: PALETTE.fog.clone() }, sun: { value: SUN } },
    vertexShader: "varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }",
    fragmentShader: /* glsl */ `
      uniform int uStage; uniform vec3 top, mid, low, haze, sun; uniform float uTime; uniform sampler2D uNoise; varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 c = mix(mid, top, smoothstep(0.12, 0.6, h));
        c = mix(low, c, smoothstep(0.0, 0.2, h));
        c = mix(haze, c, smoothstep(-0.06, 0.07, h));
        vec2 p = d.xz / max(h + 0.18, 0.05);
        float n = texture2D(uNoise, p * 0.07 + uTime * 0.0012).r * 0.7 + texture2D(uNoise, p * 0.21 - uTime * 0.002).g * 0.35;
        float cloud = smoothstep(0.5, 0.68, n) * smoothstep(0.02, 0.2, h);
        c = mix(c, vec3(1.0, 0.99, 0.95), cloud * 0.85);
        float s = max(dot(d, normalize(sun)), 0.0);
        c += vec3(1.0, 0.86, 0.55) * (pow(s, 24.0) * 0.35 + pow(s, 700.0) * 2.0);
        if (uStage == 11) {
          vec3 mist=mix(vec3(.035,.28,.34),vec3(.73,.99,.91),smoothstep(-.61,.02,h+.12*n));
          c=mix(mist,c,smoothstep(-.03,.15,h));
        }
        if (uStage == 10) {
          float ripples = texture2D(uNoise,p*.27+uTime*.009).b;
          float rays = pow(abs(sin(22.*d.x-7.*h+2.*n)),9.);
          c=mix(vec3(.002,.029,.14),vec3(.028,.69,.93),smoothstep(-.24,.61,h));
          c+=vec3(.07,.23,.22)*(rays*.37+smoothstep(.53,.72,n+ripples*.21))*smoothstep(-.12,.4,h);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}
