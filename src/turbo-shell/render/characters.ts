import roster from "./roster.json";

export type CharacterId = "bowler" | "wizard" | `${"mini" | "crown"}-${number}`;
export type Loadout = typeof roster[number];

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
// Keep the full identity catalogue for saved games and leaderboard entries.
export const CATALOGUE = [...archive,...classics];
const picks = new Set(["mini-1","mini-4","mini-8","mini-12","crown-13","crown-16"]);
export const CHARACTERS = [...archive.filter(c=>picks.has(c.id)),...classics];
export function characterById(id: unknown) {
  return CATALOGUE.find(c => c.id === id) ?? CHARACTERS[0];
}
export const isCharacterId = (id: unknown): id is CharacterId => characterById(id).id === id;
