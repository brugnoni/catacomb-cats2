import { useState } from "react";
import { AbilityHead } from "./AbilityCard";
import { cooldownText } from "./abilityText";
import { plural, useT, type Translate } from "./i18n";
import { Sprite } from "./Sprite";
import { CATS, SKILL_PRICE, abilityLimit, type Ability } from "./game";

export function usageText(ability: Ability, t: Translate): string {
  if (ability.roomLimit)
    return t("{uses} per room", { uses: plural(t, ability.roomLimit, "use") });
  const limit = abilityLimit(ability);
  return Number.isFinite(limit)
    ? t("Up to {uses} per turn", { uses: plural(t, limit, "use") })
    : t("Limited by energy");
}

/** The Field Guide's Companions section: pick a cat and see its skills. */
export function CompanionSheet() {
  const { t } = useT();
  const [catId, setCatId] = useState("miso");
  const cat = CATS.find((c) => c.id === catId)!;
  return (
    <>
      <div
        className="guide-cats"
        role="tablist"
        aria-label={t("Choose a companion")}
      >
        {CATS.map(({ id, name }) => (
          <button
            key={id}
            role="tab"
            id={`cat-tab-${id}`}
            aria-selected={cat.id === id}
            aria-controls="guide-cat-sheet"
            className={cat.id === id ? "guide-tab active" : "guide-tab"}
            onClick={() => setCatId(id)}
          >
            <Sprite id={id} />
            {name}
          </button>
        ))}
      </div>
      <article
        role="tabpanel"
        id="guide-cat-sheet"
        aria-labelledby={`cat-tab-${cat.id}`}
        className="guide-cat"
      >
        <h3>
          {cat.name} · {t(cat.role)}
        </h3>
        <div className="cat-sheet">
          <Sprite id={cat.id} name={cat.name} className="guide-sprite" />
          <div>
            <h4 className="skills-heading">{t("Skills")}</h4>
            <ul
              className="skill-cards"
              aria-label={t("{name} skills", { name: cat.name })}
            >
              {cat.abilities.map((ability, i) => (
                <li className="ability-card" key={ability.id}>
                  <AbilityHead ability={ability} power={ability.power} />
                  {ability.cooldownTurns ? (
                    <span className="ability-cooldown">
                      {cooldownText(ability.cooldownTurns, 0, t)}
                    </span>
                  ) : null}
                  <span className="ability-usage">{usageText(ability, t)}</span>
                  <strong className="skill-status">
                    {i === 0
                      ? t("Basic attack: always carried")
                      : cat.free.includes(ability.id)
                        ? t("Free")
                        : t("Locked · {n} Fishbones", { n: SKILL_PRICE })}
                  </strong>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </article>
    </>
  );
}
