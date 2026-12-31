import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { CHARACTERS, characterById } from "./characters";
import { sanitize } from "../state/storage";
import { createAccessories } from "./accessories";

describe("Lil Turtle roster", () => {
  it("keeps all 40 portraits, distinct outfits and save keys available", () => {
    const pieces = createAccessories();
    expect(new Set(CHARACTERS.map(c => JSON.stringify({ ...c.loadout, id: undefined }))).size).toBe(40);
    for (const [prefix, count] of [["mini",24],["crown",16]] as const) {
      for (let i = 1; i <= count; i++) {
        const id = prefix + "-" + i;
        const c = characterById(id);
        expect(c.id).toBe(id);
        expect(sanitize({character:id}).character).toBe(id);
        expect(readFileSync("public" + c.portrait).toString("ascii",8,12)).toBe("WEBP");
        pieces.wear(c.loadout);
        expect(pieces.root.children.filter(node => node.visible)).toHaveLength(
          Number(c.loadout.hat !== "mohawk") + Number(c.loadout.shades) + Number(c.loadout.moustache)
        );
      }
    }
  });
  it("migrates the old slots", () => {
    expect(sanitize({character:"bowler"}).character).toBe("mini-21");
    expect(sanitize({character:"wizard"}).character).toBe("mini-9");
  });
});
