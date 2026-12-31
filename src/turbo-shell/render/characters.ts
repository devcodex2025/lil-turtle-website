import roster from "./roster.json";

export type CharacterId = `${"mini" | "crown"}-${number}`;
export type Loadout = typeof roster[number];

export const CHARACTERS = roster.map(loadout => {
  const [collection, number] = loadout.id.split("-");
  return {
    id: loadout.id as CharacterId,
    name: (collection === "mini" ? "Mini" : "Crown") + " #" + number,
    portrait: "/turbo-shell/riders/" + loadout.id + ".webp",
    loadout,
  };
});

export function characterById(id: unknown) {
  // Preserve choices and records from the two original menu slots.
  const key = id === "bowler" ? "mini-21" : id === "wizard" ? "mini-9" : id;
  return CHARACTERS.find(c => c.id === key) ?? CHARACTERS[0];
}
export const isCharacterId = (id: unknown): id is CharacterId => characterById(id).id === id;
