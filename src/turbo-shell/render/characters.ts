/**
 * A look is a set of accessory nodes from turtle.glb. New traits need only a new
 * node in the GLB and one line in TRAIT_NODES.
 */
export interface Loadout {
  hat?: string;
  eyewear?: string;
}
export type CharacterId = "bowler" | "wizard";

export interface Character {
  id: CharacterId;
  name: string;
  line: string;
  /** Portrait background colour from the supplied artwork; tints the menu. */
  backdrop: string;
  loadout: Loadout;
}

export const CHARACTERS: readonly Character[] = [
  { id: "bowler", name: "Bowler", line: "Impeccable manners. Terrible brakes.", backdrop: "#6f7f91", loadout: { hat: "hat_bowler" } },
  { id: "wizard", name: "Wizard", line: "Too cool to look where he's going.", backdrop: "#ff4242", loadout: { hat: "hat_wizard", eyewear: "glasses_blue" } },
];

export const isCharacterId = (v: unknown): v is CharacterId => CHARACTERS.some((c) => c.id === v);
export const characterById = (id: CharacterId): Character => CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];

const TRAIT_NODES: Record<string, Partial<Loadout>> = {
  "hat:bowler": { hat: "hat_bowler" },
  "headwear:black bowler hat": { hat: "hat_bowler" },
  "hat:wizard": { hat: "hat_wizard" },
  "headwear:purple wizard hat": { hat: "hat_wizard" },
  "eyes:sunglasses": { eyewear: "glasses_blue" },
  "eyewear:blue sunglasses": { eyewear: "glasses_blue" },
};

/** Maps standard `{trait_type, value}` metadata to a loadout; unknown traits are reported, not guessed. */
export function traitsToLoadout(attributes: readonly { trait_type: string; value: string }[]): { loadout: Loadout; unknown: string[] } {
  const loadout: Loadout = {};
  const unknown: string[] = [];
  for (const { trait_type, value } of attributes) {
    const key = `${trait_type}:${value}`.trim().toLowerCase();
    const match = TRAIT_NODES[key];
    if (match) Object.assign(loadout, match);
    else unknown.push(key);
  }
  return { loadout, unknown };
}
