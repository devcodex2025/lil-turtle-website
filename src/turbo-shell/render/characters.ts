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
export const CHARACTERS = [...archive,...classics];
export function characterById(id: unknown) {
  return CHARACTERS.find(c => c.id === id) ?? CHARACTERS[0];
}
export const isCharacterId = (id: unknown): id is CharacterId => characterById(id).id === id;
