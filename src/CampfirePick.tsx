import { focusOnShow } from "./BattleParts";
import { useT } from "./i18n";
import { REST_HEAL, REST_RAISE } from "./progression";
import { type Run } from "./game";

/** A Campfire: every Companion's HP is shown before choosing Rest or Study. */
export function CampfirePick({
  run,
  onRest,
  onStudy,
  onLeave,
}: {
  run: Run;
  onRest: () => void;
  onStudy: () => void;
  onLeave: () => void;
}) {
  const { t } = useT();
  return (
    <section className="relic-pick campfire" aria-labelledby="campfire-heading">
      <h2 id="campfire-heading" tabIndex={-1} ref={focusOnShow}>
        {t("Campfire")}
      </h2>
      <p>
        {t("The party gathers by the fire. Rest or study before the fight.")}
      </p>
      <ul className="camp-party" aria-label={t("Companions")}>
        {run.party.map((c) => (
          <li key={c.id}>
            <strong>{t(c.name)}</strong>{" "}
            {c.hp <= 0
              ? t("Fallen")
              : t("{hp}/{max} HP", { hp: c.hp, max: c.maxHp })}
          </li>
        ))}
      </ul>
      <div
        className="camp-cards"
        role="group"
        aria-labelledby="campfire-heading"
      >
        <button onClick={onRest}>
          <strong>{t("Rest")}</strong>
          <span>
            {t(
              "Living Companions heal {heal}% of max HP; fallen ones rise at {raise}%.",
              { heal: REST_HEAL, raise: REST_RAISE },
            )}
          </span>
        </button>
        {run.useBoons && (
          <button onClick={onStudy}>
            <strong>{t("Study")}</strong>
            <span>{t("Choose 1 of 3 new Boons.")}</span>
          </button>
        )}
      </div>
      <button className="quiet" onClick={onLeave}>
        {t("Retreat to lobby")}
      </button>
    </section>
  );
}
