import { focusOnShow } from "./BattleParts";
import { useT } from "./i18n";
import { CURSES, EVENTS, type Applied, type Outcome, type Run } from "./game";

/** One outcome in words; `applied` carries the Boon a grant gave. */
function useOutcomeText() {
  const { t } = useT();
  return (o: Outcome | Applied) => {
    switch (o.kind) {
      case "heal":
        return t("Every living Companion heals {percent}% of max HP.", {
          percent: o.percent,
        });
      case "harm":
        return t(
          "Every living Companion loses {percent}% of max HP, never the last point.",
          { percent: o.percent },
        );
      case "boon":
        return o.mode === "offer"
          ? t("Choose 1 of 3 new Boons.")
          : "name" in o && o.name
            ? t("A Boon joins the party: {name}.", { name: t(o.name) })
            : t("A Boon joins the party.");
      case "fishbones":
        return t("The party finds {n} Fishbones.", { n: o.amount });
      case "gold":
        return o.amount >= 0
          ? t("The party finds {n} gold.", { n: o.amount })
          : t("The party loses {n} gold, never below zero.", {
              n: -o.amount,
            });
      case "relic":
        return t("Choose 1 of 3 Relics.");
      case "curse":
        return t("Curse: {name}. {text}", {
          name: t(o.curse),
          text: t(CURSES[o.curse]!.text),
        });
      case "fight":
        return t("An extra fight first: {names}.", {
          names: o.enemies.map((e) => t(e[0])).join(", "),
        });
    }
  };
}

/** An Event: its story and choices with their odds, then the result before the Run goes on. */
export function EventPick({
  run,
  onChoose,
  onContinue,
  onLeave,
}: {
  run: Run;
  onChoose: (index: number) => void;
  onContinue: () => void;
  onLeave: () => void;
}) {
  const { t } = useT();
  const text = useOutcomeText();
  const event = EVENTS[run.scene!.id]!;
  const result = run.scene!.result;
  const list = (outcomes: readonly Outcome[]) =>
    outcomes.length ? outcomes.map(text).join(" ") : t("Nothing happens.");
  if (result) {
    const choice = event.choices[result.choice]!;
    return (
      <section
        key="result"
        className="relic-pick event"
        aria-labelledby="event-heading"
        aria-live="polite"
      >
        <h2 id="event-heading" tabIndex={-1} ref={focusOnShow}>
          {t(event.title)}
        </h2>
        <p>{t("You chose: {choice}", { choice: t(choice.label) })}</p>
        {result.roll && (
          <p>
            {result.roll.won
              ? t("Luck purrs your way. ({chance}% chance)", {
                  chance: result.roll.chance,
                })
              : t("Luck looks away. ({chance}% chance)", {
                  chance: result.roll.chance,
                })}
          </p>
        )}
        <ul className="event-result" aria-label={t("Result")}>
          {result.applied.length ? (
            result.applied.map((o, i) => <li key={i}>{text(o)}</li>)
          ) : (
            <li>{t("Nothing happens.")}</li>
          )}
        </ul>
        <button onClick={onContinue}>{t("Continue")}</button>
      </section>
    );
  }
  return (
    <section
      key="choices"
      className="relic-pick event"
      aria-labelledby="event-heading"
    >
      <h2 id="event-heading" tabIndex={-1} ref={focusOnShow}>
        {t(event.title)}
      </h2>
      <p>{t(event.story)}</p>
      <div
        className="camp-cards event-choices"
        role="group"
        aria-labelledby="event-heading"
      >
        {event.choices.map((choice, i) => (
          <button key={choice.id} onClick={() => onChoose(i)}>
            <strong>{t(choice.label)}</strong>
            {choice.roll ? (
              <span>
                {t("{chance}% chance: {win}", {
                  chance: choice.roll.chance,
                  win: list(choice.roll.win),
                })}{" "}
                {t("Otherwise: {lose}", { lose: list(choice.roll.lose) })}
              </span>
            ) : (
              <span>{list(choice.fixed ?? [])}</span>
            )}
          </button>
        ))}
      </div>
      <button className="quiet" onClick={onLeave}>
        {t("Retreat to lobby")}
      </button>
    </section>
  );
}
