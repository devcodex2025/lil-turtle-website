import { CoinCollection } from "./Coins";
import { CHECKPOINT_BONUS, FINISH, LEVELS, RIDE_LABEL, levelAt } from "../core/levels";
import type { Engine } from "../engine";
import { Button, Dialog, Icon } from "./primitives";

export function LevelComplete({ engine }: { engine: Engine }) {
  const { d, score, coins } = engine.sim;
  const endless = d >= FINISH;
  const cleared = endless ? LEVELS.length : levelAt(d);
  const next = LEVELS[cleared];
  return (
    <Dialog title={endless ? "All five cleared!" : "Level " + cleared + " complete!"}>
      <div className="tsg-clear" data-testid="level-complete">
        <div className="tsg-prize"><Icon name="trophy" /></div>
        <p className="tsg-display text-2xl">You did it!</p>
        <p>{LEVELS[cleared-1].name} · +{CHECKPOINT_BONUS} points</p>
        <div className="tsg-totals">
          <span>{Math.floor(score).toLocaleString("en-US")} pts</span>
          <span>{coins} coins</span>
          <span>{Math.floor(d).toLocaleString("en-US")} m</span>
        </div>
        <CoinCollection counts={engine.sim.coinCounts} />
        <p className="font-bold">{endless ? "Endless mode unlocked" : `Up next · ${next.name} · ${RIDE_LABEL[next.ride]}`}</p>
        <Button data-autofocus data-testid="next-level" tone="go" onClick={()=>engine.resume()}>
          {endless ? "Go endless" : "Start level "+(cleared+1)}
          <span className="rotate-180"><Icon name="back" /></span>
        </Button>
        <button type="button" className="cursor-pointer py-1 text-sm font-bold underline" onClick={()=>engine.toMenu()}>Main menu</button>
      </div>
    </Dialog>
  );
}
