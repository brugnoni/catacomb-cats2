import { useState } from "react";
import { useT } from "./i18n";
import { slotsOf, type Run } from "./game";
import { gearSuitsText, itemBonusText } from "./uiText";

/** The Run bag and each Companion's Gear slots: pick a piece, then the slot that wears it. */
export function GearPanel({
  run,
  onEquip,
  onUnequip,
}: {
  run: Run;
  onEquip: (catId: string, gearId: string, slot: number) => void;
  onUnequip: (catId: string, slot: number) => void;
}) {
  const { t } = useT();
  const [picked, setPicked] = useState("");
  const wearer = (id: string) =>
    run.party.find((u) => slotsOf(run, u.id).includes(id));
  return (
    <section className="gear-panel" aria-labelledby="gear-heading">
      <h3 id="gear-heading">
        {t("Gear · Run bag {n}", { n: run.gear.length })}
      </h3>
      {run.gear.length === 0 ? (
        <p>{t("No Gear yet. A won Elite always drops one.")}</p>
      ) : (
        <>
          <p id="gear-help">
            {t("Pick a piece, then the slot that wears it.")}
          </p>
          <ul className="gear-bag" aria-describedby="gear-help">
            {run.gear.map((id) => {
              const on = wearer(id);
              return (
                <li key={id}>
                  <button
                    aria-pressed={picked === id}
                    onClick={() => setPicked(picked === id ? "" : id)}
                  >
                    <strong>{t(id)}</strong>{" "}
                    <small>{itemBonusText(id, t)}</small>
                    <small>{gearSuitsText(id, t)}</small>
                    {on && (
                      <small>{t("Worn by {name}", { name: on.name })}</small>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <div className="gear-cats">
        {run.party.map((unit) => (
          <div
            key={unit.id}
            role="group"
            aria-label={unit.name}
            className="gear-cat"
          >
            <strong>{unit.name}</strong>
            {slotsOf(run, unit.id).map((id, slot) => (
              <span className="gear-slot" key={slot}>
                <button
                  disabled={!picked}
                  aria-label={t("{name}, slot {n}: {gear}", {
                    name: unit.name,
                    n: slot + 1,
                    gear: id ? t(id) : t("empty"),
                  })}
                  onClick={() => {
                    onEquip(unit.id, picked, slot);
                    setPicked("");
                  }}
                >
                  {id ? t(id) : t("Empty slot")}
                </button>
                {id && (
                  <button
                    className="quiet"
                    aria-label={t("Take off {gear} from {name}", {
                      gear: t(id),
                      name: unit.name,
                    })}
                    onClick={() => onUnequip(unit.id, slot)}
                  >
                    {t("Take off")}
                  </button>
                )}
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className="sr-only" role="status">
        {picked ? t("{gear} selected.", { gear: t(picked) }) : ""}
      </p>
    </section>
  );
}
