import { CONFIG } from "../core/config";

// Two crests per segment. Use the same phase on the CPU and GPU so the
// board rides the surface and adjacent recycled meshes share a waterline.
const frequency = 4*Math.PI/CONFIG.track.segmentLength;
const rate = 1.45;
const amplitude = 0.21;
export function swell(x:number, distance:number, time:number) {
  const phase = -distance*frequency + x*0.38 - time*rate;
  const rise = 0.5 + Math.sin(phase)*0.5;
  return amplitude*rise*rise;
}

export const WAVE_VERTEX = /* glsl */ `
  vWave = 0.;
  if (uStage == 3) {
    float phase = position.z * ${frequency} + position.x * 0.38 - uTime * ${rate};
    float rise = 0.5 + 0.5*sin(phase);
    vWave = rise*rise;
    float shoulder = smoothstep(3.7,6.9,abs(position.x));
    float amplitude = mix(${amplitude},1.28,shoulder);
    transformed.y += amplitude*vWave*smoothstep(-0.18,0.,transformed.y);
  }
`;
