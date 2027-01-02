import roster from "./roster.json";

export type CharacterId = "bowler" | "wizard" | "rocket" | `${"mini" | "crown"}-${number}`;
export const SKINS = {
  Original: "#62c58f", Lagoon: "#3ac9ec", Lilac: "#bd8cff", Mango: "#ffb531", Coral: "#ff7281", Lime: "#acd955"
};
export const HATS = {
  mohawk:"Mohawk", "bowler-hat":"Bowler", tophat:"Top hat", "magic-1":"Wizard", "horn-1":"Horns", crown:"Crown", santa:"Santa", cap:"Red cap"
};
export type Loadout = typeof roster[number] & { skin?: keyof typeof SKINS };
export type Outfit = Pick<Loadout,"skin" | "hat" | "shades" | "moustache">;
export type Wardrobe = Partial<Record<CharacterId, Outfit>>;
export const isClassic = (id:string) => id === "bowler" || id === "wizard";

const archive = roster.map(loadout => {
  const [collection, number] = loadout.id.split("-");
  return {
    id: loadout.id as CharacterId,
    name: (collection === "mini" ? "Mini" : "Crown") + " #" + number,
    portrait: "/turbo-shell/riders/" + loadout.id + ".webp",
    loadout,
  };
});

const classics = (["bowler","wizard"] as const).map((id,i) => {
  const template = archive.find(c=>c.id === (i ? "mini-9" : "mini-21"))!;
  return {...template, id, name:i ? "Wizard" : "Bowler", loadout:{...template.loadout,id}};
});
const rocket = {
  id: "rocket", name: "Rocket", portrait: "/turbo-shell/riders/rocket.webp",
  loadout: {id:"rocket", hat:"cap", color:"#ff3146", shades:false, moustache:false},
} as const;
// Keep the full identity catalogue for saved games and leaderboard entries.
export const CATALOGUE = [...archive,...classics,rocket];
const picks = new Set(["mini-1","mini-4","mini-8","mini-12","crown-13","crown-16"]);
const featured = archive.filter(c=>picks.has(c.id));
export const CHARACTERS = [featured[0],rocket,...featured.slice(1),...classics];
export function characterById(id: unknown) {
  return CATALOGUE.find(c => c.id === id) ?? CHARACTERS[0];
}
export const isCharacterId = (id: unknown): id is CharacterId => characterById(id).id === id;

export function dressed(id: CharacterId, wardrobe: Wardrobe): Loadout {
  return {...characterById(id).loadout,...wardrobe[id]};
}

function isSkin(value: unknown): value is keyof typeof SKINS {
  return typeof value === "string" && Object.hasOwn(SKINS,value);
}

export function readWardrobe(value: unknown): Wardrobe {
  const result: Wardrobe = {};
  if (!value || typeof value !== "object") return result;
  for (const [key,raw] of Object.entries(value)) {
    if (!isCharacterId(key) || !raw || typeof raw !== "object") continue;
    const {hat,skin,shades,moustache} = raw;
    if (typeof hat === "string" && Object.hasOwn(HATS,hat) &&
        isSkin(skin) &&
        typeof shades === "boolean" && typeof moustache === "boolean") {
      result[key] = {hat,skin,shades,moustache};
    }
  }
  return result;
}
