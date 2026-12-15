import { useT } from "./i18n";
import {
  DIFFICULTIES,
  DIFFICULTY_FISHBONES,
  ENEMY_TRAITS,
  type Difficulty,
  type Progress,
} from "./game";

/** The camp's choice of difficulty; a locked one cannot be picked. */
export function DifficultyPick({
  progress,
  value,
  onPick,
}: {
  progress: Progress;
  value: Difficulty;
  onPick: (difficulty: Difficulty) => void;
}) {
  const { t } = useT();
  const names: Record<Difficulty, string> = {
    normal: t("Normal"),
    hard: t("Hard"),
    nightmare: t("Nightmare"),
  };
  const phasePct = Math.round(
    (ENEMY_TRAITS["The Hollow King"]!.nightmarePhaseAt ?? 0) * 100,
  );
  const about: Record<Difficulty, string> = {
    normal: t("The base enemies."),
    hard: t("Enemies combine, and support enemies act more often."),
    nightmare: t(
      "Hard, plus one more enemy in Rooms 1 and 2, and the boss changes phase at {pct}% HP.",
      { pct: phasePct },
    ),
  };
  return (
    <fieldset className="difficulty-pick">
      <legend>{t("Difficulty")}</legend>
      {DIFFICULTIES.map((id, index) => {
        const locked = index > progress.unlockedDifficulty;
        return (
          <label key={id} className={locked ? "locked" : undefined}>
            <input
              type="radio"
              name="difficulty"
              value={id}
              checked={value === id}
              disabled={locked}
              onChange={() => onPick(id)}
            />
            <span>{names[id]}</span>
            <small>
              {locked
                ? t("Locked: win {name} first", {
                    name: names[DIFFICULTIES[index - 1]!],
                  })
                : t("Fishbones x{n}", { n: DIFFICULTY_FISHBONES[id] })}
            </small>
          </label>
        );
      })}
      <p>{about[value]}</p>
    </fieldset>
  );
}
