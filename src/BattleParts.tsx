import { translateEngine } from "./engineText";
import { RelicText } from "./RelicPick";
import { useT } from "./i18n";
import { ROOM_HEAL } from "./progression";
import { expeditionById, roomReward } from "./expeditions";
import { runPayout, type Run } from "./game";

/** Puts keyboard and screen reader users on a screen that just appeared. */
export const focusOnShow = (element: HTMLElement | null) =>
  element?.focus({ preventScroll: true });

/** The Gear the room just dropped, if any. */
function DropLine({ run }: { run: Run }) {
  const { t } = useT();
  if (run.drop === undefined) return null;
  return (
    <p className="trinket-drop">{t("Gear found: {1}.", { 1: t(run.drop) })}</p>
  );
}

/** What follows a fight: the room reward, the victory or the defeat. */
export function BattleResult({
  run,
  practice,
  firstEnding = false,
  onContinue,
  onLeave,
}: {
  run: Run;
  practice: boolean;
  /** This win is the first of an Expedition that has an ending, so it paid the bonus. */
  firstEnding?: boolean;
  onContinue: () => void;
  onLeave: () => void;
}) {
  const { t } = useT();
  const ending = expeditionById(run.expedition).ending;
  if (run.status === "victory" && ending)
    return (
      <section className="result ending">
        <span className="eyebrow">{t("THE END")}</span>
        <h2>{t("Dr. Soggybottom has had his last bath.")}</h2>
        <p>
          {t(
            "The Final Hall is quiet at last. Every cat sleeps warm, dry and far from the vet tonight.",
          )}
        </p>
        <p>
          {t("Bring home {fishbones} Fishbones and your discoveries.", {
            fishbones: run.fishbones,
          })}
        </p>
        {firstEnding && !practice && (
          <p className="trinket-drop">
            {t("First time the story ends: +{fishbones} Fishbones.", {
              fishbones: ending.fishbones,
            })}
          </p>
        )}
        <DropLine run={run} />
        <button className="primary" ref={focusOnShow} onClick={onLeave}>
          {t("Back to camp")}
        </button>
      </section>
    );
  return (
    <>
      {run.status === "reward" && (
        <section className="result">
          <span className="eyebrow">{t("CHAMBER CLEARED")}</span>
          <h2>{t("The way opens.")}</h2>
          <div className="reward-details">
            <p>
              {t("Room reward: +{fishbones} Fishbones.", {
                fishbones: roomReward(run.room, run.expedition).fishbones,
              })}
            </p>
            <p>
              {t(
                "Run gold: {gold} (spend it at a Vendor; lost when the Run ends).",
                {
                  gold: run.gold,
                },
              )}
            </p>
            <DropLine run={run} />
            <p>
              {t(
                "Added to expedition loot. Fishbones and items are banked when the boss is defeated.",
              )}
            </p>
            <p>
              {t(
                "Applied now: surviving cats recovered {pct}% of their max HP (at least {flat}). Fallen cats returned at 25% max HP, rounded up, without extra recovery.",
                {
                  pct: ROOM_HEAL.percent,
                  flat: ROOM_HEAL.flat,
                },
              )}
            </p>
            <p>
              {run.party
                .map((cat) => `${cat.name}: ${cat.hp}/${cat.maxHp} ${t("HP")}`)
                .join(" · ")}
            </p>
          </div>
          {practice && <p>{t("Practice rewards are not kept.")}</p>}
          <button className="primary" ref={focusOnShow} onClick={onContinue}>
            {practice
              ? t("Continue to practice map")
              : t("Continue to next room →")}
          </button>
        </section>
      )}
      {(run.status === "victory" || run.status === "defeat") && (
        <section className="result">
          <span className="eyebrow">
            {run.status === "victory"
              ? t("THE CROWN HAS FALLEN")
              : t("THE DARK TAKES ITS DUE")}
          </span>
          <h2>
            {run.status === "victory"
              ? t("The burrow has its heroes.")
              : t("Even brave cats need another try.")}
          </h2>
          <p>
            {run.status === "victory"
              ? t("Bring home {fishbones} Fishbones and your discoveries.", {
                  fishbones: run.fishbones,
                })
              : t(
                  "Your banked treasures remain. Return home and choose a new team.",
                )}
          </p>
          {run.status === "defeat" && (
            <p>
              {practice
                ? t("Practice rewards are not kept.")
                : t("Fishbones paid for the rooms you cleared: {fishbones}.", {
                    fishbones: runPayout(run),
                  })}
            </p>
          )}
          {!practice && run.gold > 0 && (
            <p>
              {t("{gold} gold is lost: gold never leaves a Run.", {
                gold: run.gold,
              })}
            </p>
          )}
          {run.status === "victory" && <DropLine run={run} />}
          {run.status === "victory" && (
            <p>
              {t(
                "All companions are fully healed and combat effects are cleared. Your next expedition starts at full HP.",
              )}
            </p>
          )}
          <button className="primary" ref={focusOnShow} onClick={onLeave}>
            {t("Return to lobby")}
          </button>
        </section>
      )}
    </>
  );
}

/** The side journal: loot carried so far, the combat log and the retreat button. */
export function FieldNotes({
  run,
  onLeave,
}: {
  run: Run;
  onLeave: () => void;
}) {
  const { t } = useT();
  return (
    <aside className="journal">
      <span className="eyebrow">{t("FIELD NOTES")}</span>
      <h2>{t("The descent")}</h2>
      <div className="run-loot">
        {run.fishbones} {t("Fishbones")}
        <p>
          {t("Gold: {gold}", { gold: run.gold })} ·{" "}
          {t("lost when the Run ends")}
        </p>
        <p>{t("Unbanked expedition loot · secured after boss victory.")}</p>
        <p>
          {t("Gear: {list}", {
            list: run.gear.map((item) => t(item)).join(", ") || t("None yet"),
          })}
        </p>
      </div>
      {run.relics.length > 0 && (
        <ul className="held-relics" aria-label={t("Relics")}>
          {run.relics.map((name) => (
            <li key={name}>
              <RelicText name={name} />
            </li>
          ))}
        </ul>
      )}
      {/* Screen readers hear the newest line; the list below is the history. */}
      <p className="sr-only" aria-live="polite" data-testid="announcer">
        {translateEngine(t, run.log.at(-1) ?? "")}
      </p>
      <ol className="log" aria-label={t("Combat log")}>
        {run.log.slice(-12).map((line, index) => (
          <li key={`${index}-${line}`}>{translateEngine(t, line)}</li>
        ))}
      </ol>
      <button className="quiet" onClick={onLeave}>
        {t("Retreat to lobby")}
      </button>
      <p className="muted">{t("Leave the expedition's spoils behind.")}</p>
    </aside>
  );
}
