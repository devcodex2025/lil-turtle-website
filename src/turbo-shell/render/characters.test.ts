import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { CATALOGUE, CHARACTERS, characterById, dressed } from "./characters";
import { useGame } from "../state/store";
import { load, sanitize } from "../state/storage";
import { createAccessories } from "./accessories";

describe("Lil Turtle roster", () => {
  it("offers nine riders including the originals and can still load archived outfits",()=>{
    expect(new Set(CHARACTERS.map(c=>c.id)).size).toBe(9);
    expect(CHARACTERS.map(c=>c.id)).toEqual(expect.arrayContaining(["rocket","bowler","wizard","mini-1","crown-16"]));
    expect(CHARACTERS.some(c=>c.id==="mini-21")).toBe(false);
    expect(sanitize({character:"mini-21"}).character).toBe("mini-21");
  });
  it("loads Rocket's video portrait and keeps the cap when recoloring",()=>{
    const rider=characterById("rocket");
    expect(readFileSync("public"+rider.portrait).toString("ascii",8,12)).toBe("WEBP");
    const wardrobe=sanitize({wardrobe:{rocket:{...rider.loadout,skin:"Mango"}}}).wardrobe;
    expect(dressed("rocket",wardrobe)).toMatchObject({id:"rocket",hat:"cap",skin:"Mango"});
  });
  it("keeps all 40 portraits, distinct outfits and save keys available", () => {
    const pieces = createAccessories();
    expect(new Set(CATALOGUE.filter(c=>c.id.includes("-")).map(c => JSON.stringify({ ...c.loadout, id: undefined }))).size).toBe(40);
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
  it("preserves Rocket and both original slots in saved runs", () => {
    for (const id of ["rocket","bowler","wizard"]) {
      const data = sanitize({character:id,records:[{character:id,score:10,distance:5,coins:1}]});
      expect(data.character).toBe(id);
      expect(data.records[0].character).toBe(id);
    }
  });
});

it("stores only validated accessories and colors separately for every rider",()=>{
  const {setCharacter,styleRider} = useGame.getState();
  setCharacter("wizard");
  styleRider({hat:"crown",moustache:true,skin:"Lilac"});
  setCharacter("mini-4");
  styleRider({skin:"Mango",shades:false});
  const saved = load();
  expect(dressed("wizard",saved.wardrobe)).toMatchObject({id:"wizard",hat:"crown",moustache:true,shades:true,skin:"Lilac"});
  expect(dressed("mini-4",saved.wardrobe)).toMatchObject({skin:"Mango",shades:false});
  styleRider(null);
  expect(load().wardrobe["mini-4"]).toBeUndefined();
  expect(load().wardrobe.wizard?.hat).toEqual("crown");
  expect(sanitize({wardrobe:{wizard:{...saved.wardrobe.wizard,skin:"bad"},unknown:saved.wardrobe.wizard}}).wardrobe).toEqual({});
});
