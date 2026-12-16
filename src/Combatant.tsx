import { itemBonusText } from "./uiText";
import { useId, type ReactNode } from "react";
import { Sprite } from "./Sprite";
import { UnitEffects } from "./UnitEffects";
import { useT } from "./i18n";
import type { Unit } from "./game";
import type { useCombatFeedback } from "./useCombatFeedback";

/** One unit's card on the battlefield: sprite, status badges, HP and the target button. */
export function Combatant({
  unit,
  units,
  taunting,
  sprite,
  expedition,
  turn = "",
  targeted,
  marked,
  aimed,
  feedback,
  hover,
  disabled,
  onTarget,
  showEnergy,
  gear = [],
  children,
}: {
  unit: Unit;
  units: Unit[];
  taunting: boolean;
  /** Key of the sprite: a cat's id or an enemy's name. */
  sprite: string;
  expedition?: string;
  /** "active" for the cat whose turn it is, "acting" for the enemy playing its turn. */
  turn?: "active" | "acting" | "";
  targeted: boolean;
  marked: boolean;
  aimed: boolean;
  feedback: ReturnType<typeof useCombatFeedback>;
  hover: (id: string) => object;
  disabled: boolean;
  onTarget: () => void;
  /** A Companion shows its energy pips; enemies do not. */
  showEnergy?: boolean;
  /** Gear the Companion wears, shown under its name with what each does. */
  gear?: string[];
  /** Extra overlay, like the turn banner. */
  children?: ReactNode;
}) {
  const { t } = useT();
  const hp = feedback.shownHp(unit);
  const healthId = useId();
  return (
    <article
      data-unit={unit.id}
      className={`combatant ${turn} ${hp <= 0 ? "dead" : ""} ${targeted ? "targeted" : ""} ${marked ? "marked" : ""} ${unit.guard > 0 && unit.hp > 0 ? "guarded" : ""} ${aimed ? "aimed" : ""} ${feedback.flashClass(unit.id)}`}
      {...feedback.flashProps(unit.id)}
      {...hover(unit.id)}
    >
      {feedback.critPop(unit.id)}
      {children}
      <UnitEffects unit={unit} units={units} taunting={taunting} />
      <button
        className="unit-target"
        aria-label={t("Target {name}", { name: t(unit.name) })}
        aria-describedby={healthId}
        aria-pressed={targeted}
        onClick={onTarget}
        disabled={disabled}
      >
        <Sprite id={sprite} expedition={expedition} />
      </button>
      <h3>{t(unit.name)}</h3>
      {gear.length > 0 && (
        <ul className="worn-gear" aria-label={t("Gear worn")}>
          {gear.map((id) => (
            <li key={id} title={`${t(id)} ${itemBonusText(id, t)}`}>
              {t(id)} <small>{itemBonusText(id, t)}</small>
            </li>
          ))}
        </ul>
      )}
      <div className="health">
        <span style={{ width: `${(hp / unit.maxHp) * 100}%` }} />
      </div>
      <span className="health-value" id={healthId}>
        {hp} / {unit.maxHp} {t("HP")}
      </span>
      {showEnergy && unit.hp > 0 && (
        <span
          className="energy-pips"
          data-testid={`energy-${unit.id}`}
          role="img"
          aria-label={t("Energy {n}", { n: unit.energy })}
        >
          {Array.from({ length: Math.max(3, unit.energy) }, (_, i) => (
            <i key={i} className={i < unit.energy ? "on" : ""} />
          ))}
          {unit.bonusEnergy > 0 && <b>+{unit.bonusEnergy}</b>}
        </span>
      )}
    </article>
  );
}
