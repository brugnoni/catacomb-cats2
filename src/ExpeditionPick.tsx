import { useT } from "./i18n";
import { type Progress } from "./game";
import {
  expeditionById,
  expeditionUnlocked,
  OFFERED_EXPEDITIONS,
} from "./expeditions";

/** The camp's choice of Expedition; a locked one shows the wins still needed. */
export function ExpeditionPick({
  progress,
  value,
  onPick,
}: {
  progress: Progress;
  value: string;
  onPick: (expedition: string) => void;
}) {
  const { t } = useT();
  return (
    <fieldset className="difficulty-pick">
      <legend>{t("Expedition")}</legend>
      {OFFERED_EXPEDITIONS.map((e) => {
        const locked = !expeditionUnlocked(progress, e);
        return (
          <label key={e.id} className={locked ? "locked" : undefined}>
            <input
              type="radio"
              name="expedition"
              value={e.id}
              checked={value === e.id}
              disabled={locked}
              onChange={() => onPick(e.id)}
            />
            <span>{t(e.name)}</span>
            {locked && e.unlock && (
              <small>
                {t("Locked: {name} wins {done}/{goal}", {
                  name: t(expeditionById(e.unlock.from).name),
                  done: progress.expeditionWins[e.unlock.from] ?? 0,
                  goal: e.unlock.wins,
                })}
              </small>
            )}
          </label>
        );
      })}
    </fieldset>
  );
}
