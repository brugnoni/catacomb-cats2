import { useState } from "react";
import { AbilityHead } from "./AbilityCard";
import { cooldownText } from "./abilityText";
import { usageText } from "./CompanionSheet";
import { playSound } from "./audio";
import { useT } from "./i18n";
import { Sprite } from "./Sprite";
import {
  CATS,
  SKILL_PRICE,
  buySkill,
  equipSkill,
  equippedSkills,
  ownsSkill,
  type Progress,
} from "./game";

/** The camp's skill pool: what each Companion carries, and what Fishbones unlocks. */
export function SkillPool({
  progress,
  onStore,
  onNotice,
}: {
  progress: Progress;
  onStore: (next: Progress) => void;
  onNotice: (message: string) => void;
}) {
  const { t } = useT();
  const [catId, setCatId] = useState(CATS[0]!.id);
  const cat = CATS.find((c) => c.id === catId)!;
  const equipped = equippedSkills(progress, cat);
  const nameOf = (id: string) =>
    t(cat.abilities.find((a) => a.id === id)!.name);
  return (
    <section className="skill-pool" aria-labelledby="skill-pool-heading">
      <h3 id="skill-pool-heading">{t("Skills")}</h3>
      <div
        className="guide-cats"
        role="group"
        aria-label={t("Choose a companion")}
      >
        {CATS.map(({ id, name }) => (
          <button
            key={id}
            aria-pressed={cat.id === id}
            className={cat.id === id ? "guide-tab active" : "guide-tab"}
            onClick={() => setCatId(id)}
          >
            <Sprite id={id} />
            {name}
          </button>
        ))}
      </div>
      <p className="muted">
        {t("{name} always carries the basic attack and 2 skills of the pool.", {
          name: cat.name,
        })}
      </p>
      <ul
        className="skill-cards"
        aria-label={t("{name} skills", { name: cat.name })}
      >
        {cat.abilities.map((ability, i) => {
          const owned = i === 0 || ownsSkill(progress, cat, ability.id);
          const missing = SKILL_PRICE - progress.fishbones;
          return (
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
                  : equipped.includes(ability.id)
                    ? t("Equipped")
                    : owned
                      ? t("Owned")
                      : t("Locked · {n} Fishbones", { n: SKILL_PRICE })}
              </strong>
              {i > 0 && !owned && (
                <>
                  <button
                    disabled={missing > 0}
                    aria-describedby={`need-${ability.id}`}
                    aria-label={t("Buy {skill} for {n} Fishbones", {
                      skill: t(ability.name),
                      n: SKILL_PRICE,
                    })}
                    onClick={() => {
                      playSound("buy");
                      onStore(buySkill(progress, ability.id));
                      onNotice(
                        t("{skill} unlocked.", { skill: t(ability.name) }),
                      );
                    }}
                  >
                    {t("Buy for {n} Fishbones", { n: SKILL_PRICE })}
                  </button>
                  {missing > 0 && (
                    <small id={`need-${ability.id}`}>
                      {t("{n} more Fishbones needed", { n: missing })}
                    </small>
                  )}
                </>
              )}
              {i > 0 &&
                owned &&
                !equipped.includes(ability.id) &&
                equipped.map((old) => (
                  <button
                    key={old}
                    aria-label={t("Equip {skill} in place of {old}", {
                      skill: t(ability.name),
                      old: nameOf(old),
                    })}
                    onClick={() =>
                      onStore(equipSkill(progress, cat.id, ability.id, old))
                    }
                  >
                    {t("In place of {old}", { old: nameOf(old) })}
                  </button>
                ))}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
