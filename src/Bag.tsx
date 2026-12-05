import { useState } from "react";
import { useT } from "./i18n";
import { Sprite } from "./Sprite";
import {
  CATS,
  ITEMS,
  ITEM_BONUS,
  equip,
  trinketIdle,
  type Progress,
} from "./game";
import { itemBonusText } from "./uiText";

/** Every Trinket in the camp: pick one, then the Companion who wears it. */
export function Bag({
  progress,
  onStore,
}: {
  progress: Progress;
  onStore: (next: Progress) => void;
}) {
  const { t } = useT();
  const [picked, setPicked] = useState("");
  const wearer = CATS.find((cat) => progress.equipment[cat.id] === picked);
  const owned = ITEMS.filter((item) => progress.inventory.includes(item));
  return (
    <section className="bag" aria-labelledby="bag-heading">
      <h3 id="bag-heading">
        {t("Bag · {n}/{max} Trinkets", { n: owned.length, max: ITEMS.length })}
      </h3>
      <ul className="bag-grid">
        {ITEMS.map((item) => {
          if (!progress.inventory.includes(item))
            return (
              <li key={item}>
                <button disabled aria-label={t("Undiscovered Trinket")}>
                  ?
                </button>
              </li>
            );
          const on = CATS.find((cat) => progress.equipment[cat.id] === item);
          // Only Pocket lantern depends on a skill: the shields it lengthens are Miso's.
          const best = ITEM_BONUS[item]?.guardTurns ? "Miso" : undefined;
          return (
            <li key={item}>
              <button
                className={on && "worn"}
                title={on && t("Worn by {name}", { name: on.name })}
                aria-pressed={picked === item}
                onClick={() => setPicked(picked === item ? "" : item)}
              >
                <strong>{t(item)}</strong>
                <span>{itemBonusText(item, t)}</span>
                <small>
                  {best ? t("Best on {name}", { name: best }) : t("Anyone")}
                  {on &&
                    trinketIdle(progress, on.id, item) &&
                    ` · ${t("No effect on {name}", { name: on.name })}`}
                </small>
                {on && (
                  <Sprite
                    id={on.id}
                    name={t("Worn by {name}", { name: on.name })}
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {picked ? (
        <div className="bag-actions">
          {CATS.map((cat) => (
            <button
              key={cat.id}
              disabled={wearer === cat}
              onClick={() => {
                onStore(equip(progress, cat.id, picked));
                setPicked("");
              }}
            >
              {t("Give to {name}", { name: cat.name })}
            </button>
          ))}
          <button
            className="quiet"
            disabled={!wearer}
            onClick={() => {
              onStore(equip(progress, wearer!.id, ""));
              setPicked("");
            }}
          >
            {t("Take off")}
          </button>
        </div>
      ) : (
        <p className="muted">
          {owned.length
            ? t("Pick a Trinket, then who wears it.")
            : t("No Trinkets yet. Beating the boss always drops one.")}
        </p>
      )}
    </section>
  );
}
