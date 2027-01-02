import { LEVELS } from "../core/levels";
import { COIN_GOAL, clearedCourses } from "../state/storage";
import { useGame, type FinishedRun } from "../state/store";

export function Goals({run}:{run?:FinishedRun}) {
  const goals = useGame(s=>s.goals);
  const saved = useGame(s=>s.storageOk);
  if (run && !run.replay) return <p>Demo runs don’t advance goals.</p>;
  return <section className="tsg-goals" aria-label="Optional goals" data-testid="goals">
    <p><strong>Personal goals</strong> · Full runs only{!saved && " · Session only"}</p>
    {run && <p>This run · {run.coins} coins · {clearedCourses(run.distance)} levels cleared</p>}
    <div>
      <label>Collect coins across runs
        <b>{goals.coins} / {COIN_GOAL}{goals.coins===COIN_GOAL && " · Done"}</b>
        <progress value={goals.coins} max={COIN_GOAL}/>
      </label>
      <label>Clear levels in one run
        <b>{goals.courses} / {LEVELS.length}{goals.courses===LEVELS.length && " · Done"}</b>
        <progress value={goals.courses} max={LEVELS.length}/>
      </label>
    </div>
  </section>;
}
