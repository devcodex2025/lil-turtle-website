// Run from the project root with node scripts/prepare-riders.mjs.
// Keep the source mesh and its UVs, reuse the matching WebP diffuse map.
// No remote Draco decoder or high resolution metallic/normal maps during play.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";

function glb(name) {
  const bytes = readFileSync("public/3d/colorfull_glb/" + name + ".glb");
  const end = 20 + bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.toString("utf8", 20, end));
  return { json, view(index) {
    const { byteOffset = 0, byteLength } = json.bufferViews[index];
    return bytes.subarray(end + 8 + byteOffset, end + 8 + byteOffset + byteLength);
  }};
}
const base = glb("base_basic_pbr");
const compressed = glb("compressed_3d_model_lil_turtle");
const diffuse = compressed.json.images.find(image => image.name === "texture_diffuse");
const out = "public/turbo-shell/riders";
mkdirSync(out, { recursive: true });
const parts = [];
const json = base.json;
const append = part => {
  const offset = parts.reduce((sum, p) => sum + p.length, 0);
  parts.push(part, Buffer.alloc((-part.length) & 3));
  return { buffer: 0, byteOffset: offset, byteLength: part.length };
};
json.bufferViews = [0, 1, 2, 4].map(i => append(base.view(i)));
json.bufferViews.push(append(compressed.view(diffuse.bufferView)));
json.accessors.splice(3, 1);
json.accessors[3].bufferView = 3;
const primitive = json.meshes[0].primitives[0];
primitive.indices = 3;
delete primitive.attributes.TANGENT;
json.extensionsUsed = ["EXT_texture_webp"];
json.extensionsRequired = json.extensionsUsed;
json.images = [{ bufferView: 4, mimeType: "image/webp" }];
json.textures = [{ extensions: { EXT_texture_webp: { source: 0 } } }];
json.materials = [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.65 } }];
const bin = Buffer.concat(parts);
json.buffers = [{ byteLength: bin.length }];
const body = Buffer.from(JSON.stringify(json));
const padded = Buffer.concat([body, Buffer.alloc((-body.length) & 3, 32)]);
const header = Buffer.alloc(20);
header.write("glTF");
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + padded.length + bin.length, 8);
header.writeUInt32LE(padded.length, 12);
header.write("JSON", 16);
const chunk = Buffer.alloc(8);
chunk.writeUInt32LE(bin.length);
chunk.write("BIN", 4);
writeFileSync(out + "/lil-turtle.glb", Buffer.concat([header, padded, chunk, bin]));

const palette = {
  "Cerulean Blue": "#2b52be", "Monte Carlo": "#83d0c6", "Coral Red": "#ff4041",
  "Athens Gray": "#eef0f4", "Cerise Red": "#de3062", "Slate Gray": "#707f91",
  "Rectangle 1": "#2b53bc", "Rectangle 2": "#fc4344", "Rectangle 3": "#82cfc5",
  "Rectangle 4": "#6f7e8e", "Rectangle 5": "#eef0f4", "Rectangle 6": "#dc3562",
};
const roster = [];
for (const collection of ["mini", "crown"]) {
  const source = "nft-collections/abstract-lil-turtle-" + collection;
  for (let i = 1; i <= (collection === "mini" ? 24 : 16); i++) {
    const id = collection + "-" + i;
    const { attributes } = JSON.parse(readFileSync(source + "/metadata/" + i + ".json"));
    const values = attributes.map(a => a.value);
    const has = trait => values.includes("tortule-nft-" + trait);
    const hat = ["mohawk", "bowler-hat", "magic-1", "tophat", "horn-1", "crown"].find(has);
    const color = palette[values[0]];
    if (!hat || !color) throw new Error("Unknown traits for " + id);
    roster.push({ id, hat, color, shades: has("sunglasses"), moustache: has("mustache") });
    copyFileSync(source + "/images/" + i + ".webp", out + "/" + id + ".webp");
  }
}
writeFileSync("src/turbo-shell/render/roster.json", "[\n  " + roster.map(r => JSON.stringify(r)).join(",\n  ") + "\n]\n");
