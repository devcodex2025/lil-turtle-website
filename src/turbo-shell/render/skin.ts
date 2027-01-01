import * as T from "three";
import { SKINS, type Loadout } from "./characters";

// Both models paint the skin green, one with a texture and one with vertex
// colors. Preserve variations in lightness and leave eyes and shell intact.
export class SkinTint {
  private readonly tint = new T.Vector4();

  wear(look: Loadout) {
    const name = look.skin ?? "Original";
    const c = new T.Color(SKINS[name]);
    this.tint.set(c.r,c.g,c.b,name === "Original" ? 0 : 1);
  }

  patch(shader:T.WebGLProgramParametersWithUniforms) {
    shader.uniforms.uSkinTint = {value:this.tint};
    shader.fragmentShader = "uniform vec4 uSkinTint;\n" + shader.fragmentShader.replace(
      "#include <color_fragment>", `
        #include <color_fragment>
        vec3 baseSkin = diffuseColor.rgb;
        float greenMask = smoothstep(0.012,0.07,baseSkin.g - max(baseSkin.r,baseSkin.b));
        diffuseColor.rgb = mix(baseSkin, uSkinTint.rgb * (0.2+baseSkin.g*1.25),greenMask*uSkinTint.w);
      `);
  }
}
