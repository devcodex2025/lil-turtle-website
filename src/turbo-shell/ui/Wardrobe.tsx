"use client";

import { characterById, dressed, HATS, isClassic, SKINS } from "../render/characters";
import { useGame } from "../state/store";
import { Button } from "./primitives";

export function Wardrobe({close}:{close:()=>void}) {
  const character = useGame(s=>s.character);
  const wardrobe = useGame(s=>s.wardrobe);
  const style = useGame(s=>s.styleRider);
  const storageOk = useGame(s=>s.storageOk);
  const look = dressed(character,wardrobe);
  return (
    <section className="tsg-wardrobe" aria-label="Customize rider">
      <div className="tsg-style-title">
        <h2 className="tsg-display">{characterById(character).name}</h2>
        <button type="button" disabled={!wardrobe[character]} onClick={()=>style(null)}>Reset look</button>
      </div>
      <fieldset>
        <legend>Skin color</legend>
        <div className="tsg-swatches">
          {(Object.keys(SKINS) as (keyof typeof SKINS)[]).map(skin=>(
            <button type="button" key={skin} title={skin} aria-label={skin}
              aria-pressed={(look.skin ?? "Original") === skin} onClick={()=>style({skin})}
              style={{backgroundColor:SKINS[skin]}} />
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Headwear</legend>
        <div className="tsg-options">
          {Object.entries(HATS).map(([hat,name])=>(
            <button type="button" key={hat} aria-pressed={hat === look.hat} onClick={()=>style({hat})}>
              {hat==="mohawk" && isClassic(character) ? "None" : name}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Accessories</legend>
        <div className="tsg-options">
          <button type="button" aria-pressed={look.shades} onClick={()=>style({shades:!look.shades})}>Shades</button>
          <button type="button" aria-pressed={look.moustache} onClick={()=>style({moustache:!look.moustache})}>Moustache</button>
        </div>
      </fieldset>
      <Button tone="go" onClick={close}>Done</Button>
      {!storageOk && <p role="status">Storage unavailable. This look lasts until reload.</p>}
    </section>
  );
}
