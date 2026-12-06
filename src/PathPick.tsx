import { focusOnShow } from "./BattleParts";
import { useT } from "./i18n";
import { PATH_GOLD, roomEnemies, type Run } from "./game";

/** The choice before a room: each path shows its enemies and reward. */
export function PathPick({
  run,
  onPick,
  onLeave,
}: {
  run: Run;
  onPick: (dangerous: boolean) => void;
  onLeave: () => void;
}) {
  const { t } = useT();
  const team = (dangerous: boolean) =>
    roomEnemies(run.room, run.expedition, dangerous, run.difficulty)
      .map((e) => t(e.name))
      .join(", ");
  const reward =
    run.pathReward === "gold"
      ? t("Reward: +{gold} gold", { gold: PATH_GOLD })
      : t("Reward: full heal for the living cats");
  return (
    <section className="relic-pick" aria-labelledby="path-heading">
      <h2 id="path-heading" tabIndex={-1} ref={focusOnShow}>
        {t("Choose a path")}
      </h2>
      <p>{t("Both paths lead to the same room.")}</p>
      <div className="relic-cards path-cards">
        <button onClick={() => onPick(false)}>
          <strong>{t("Normal path")}</strong>
          <span>{t("Enemies: {names}", { names: team(false) })}</span>
          <span>{t("No extra reward")}</span>
        </button>
        <button onClick={() => onPick(true)}>
          <strong>{t("Dangerous path")}</strong>
          <span>{t("Enemies: {names}", { names: team(true) })}</span>
          <span>{reward}</span>
        </button>
      </div>
      <button className="quiet" onClick={onLeave}>
        {t("Retreat to lobby")}
      </button>
    </section>
  );
}
