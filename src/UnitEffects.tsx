import { useId, useState } from "react";
import type { Unit } from "./game";
import { cooldownText } from "./abilityText";
import { cooldownRemaining, wardReflect } from "./game";
import { plural, useT } from "./i18n";
type EffectKind =
  | "armor"
  | "guard"
  | "inspired"
  | "curse"
  | "reflect"
  | "burn"
  | "poison"
  | "taunt"
  | "smoke"
  | "cooldown";
function EffectIcon({ kind }: { kind: EffectKind }) {
  const paths: Record<EffectKind, string> = {
    armor: "M4 1H7V4H9V1H12V3H14V7H12V14H4V7H2V3H4Z M6 7V12H10V7Z",
    guard: "M3 1H13V9H11V12H9V14H7V12H5V9H3Z M5 3V8H7V11H9V8H11V3Z",
    inspired: "M7 0H9V5H11V7H16V9H11V11H9V16H7V11H5V9H0V7H5V5H7Z",
    curse: "M3 2H13V10H10V14H6V10H3Z M5 5V8H7V5Z M9 5V8H11V5Z M7 10V12H9V10Z",
    reflect:
      "M5 1H11V3H13V11H11V13H9V15H7V13H5V11H3V3H5Z M6 3V11H10V3Z M7 4H9V9H7Z",
    burn: "M7 1H9V4H11V7H13V12H11V15H5V12H3V8H5V5H7Z M7 9V13H9V9Z",
    poison: "M7 1H9V3H11V6H13V13H11V15H5V13H3V6H5V3H7Z M5 8V10H11V8Z",
    taunt: "M3 1H5V2H13V8H5V15H3Z M6 3V6H11V3Z",
    smoke: "M5 2H11V4H13V8H15V12H1V8H3V4H5Z M5 4V6H3V10H13V8H11V4Z",
    cooldown: "M3 1H13V4L10 8L13 12V15H3V12L6 8L3 4Z M5 3V4L8 7L11 4V3Z",
  };
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      <path d={paths[kind]} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}
function Badge({
  kind,
  label,
  value,
  description,
}: {
  kind: EffectKind;
  label: string;
  value: string;
  description: string;
}) {
  const id = useId();
  const [pinned, setPinned] = useState(false);
  return (
    <span
      className={`effect-badge effect-${kind}`}
      data-pinned={pinned || undefined}
    >
      <button
        type="button"
        className="effect-icon"
        aria-label={`${label}: ${value}`}
        aria-describedby={id}
        onClick={() => setPinned(!pinned)}
        onBlur={() => setPinned(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setPinned(false);
            event.currentTarget.blur();
          }
        }}
      >
        <EffectIcon kind={kind} />
        <span className="effect-value" aria-hidden="true">
          {value}
        </span>
      </button>
      <span className="effect-tooltip" role="tooltip" id={id}>
        <strong>{label}</strong>
        <span>{description}</span>
      </span>
    </span>
  );
}
export function UnitEffects({
  unit,
  taunting = false,
}: {
  unit: Unit;
  taunting?: boolean;
  units?: Unit[];
}) {
  const { t } = useT();
  const effects: {
    kind: EffectKind;
    label: string;
    value: string;
    description: string;
  }[] = [];
  if (unit.hp <= 0) return null;
  if (unit.armor > 0)
    effects.push({
      kind: "armor",
      label: t("Armor"),
      value: String(unit.armor),
      description: t("Reduces each hit by {n}. Piercing attacks ignore it.", {
        n: unit.armor,
      }),
    });
  if (unit.guard > 0)
    effects.push({
      kind: "guard",
      label: t("Guard"),
      value: String(unit.guard),
      description: t("Absorbs {n} more damage. Lasts {turns}.", {
        n: unit.guard,
        turns: plural(t, unit.guardTurns, "turn"),
      }),
    });
  if (unit.fury > 0)
    effects.push({
      kind: "inspired",
      label: t("Inspired"),
      value: `+${unit.fury}`,
      description: t("+{n} to damage, healing and shields. Lasts {turns}.", {
        n: unit.fury,
        turns: plural(t, unit.furyTurns, "turn"),
      }),
    });
  if (unit.curse > 0)
    effects.push({
      kind: "curse",
      label: t("Curse"),
      value: `−${unit.curse}`,
      description: t(
        "Its damage, healing and shields, and the healing and shields it receives, are {n} lower. Lasts {turns}.",
        { n: unit.curse, turns: plural(t, unit.curseTurns, "turn") },
      ),
    });
  const reflect = unit.reflect + wardReflect(unit);
  if (reflect > 0)
    effects.push({
      kind: "reflect",
      label: t("Reflect"),
      value: String(reflect),
      description: t(
        "Sends {n} damage back to whoever hurts this unit. Lasts {turns}.",
        {
          n: reflect,
          turns: plural(t, Math.max(unit.reflectTurns, unit.wardTurns), "turn"),
        },
      ),
    });
  if (unit.burnTurns > 0)
    effects.push({
      kind: "burn",
      label: t("Burn"),
      value: String(unit.burn),
      description: t(
        "Takes {n} damage at the start of each of its turns. Lasts {turns}.",
        { n: unit.burn, turns: plural(t, unit.burnTurns, "turn") },
      ),
    });
  if (unit.poisonTurns > 0)
    effects.push({
      kind: "poison",
      label: t("Poison"),
      value: String(unit.poison),
      description: t(
        "Takes {n} damage at the start of each of its turns. Lasts {turns}.",
        { n: unit.poison, turns: plural(t, unit.poisonTurns, "turn") },
      ),
    });
  if (unit.smoke)
    effects.push({
      kind: "smoke",
      label: t("Smoke"),
      value: "1",
      description: t("The next attack against this unit misses."),
    });
  if (taunting)
    effects.push({
      kind: "taunt",
      label: t("Taunt"),
      value: t("active"),
      description: t("Enemy attacks target {name} until {name}'s next turn.", {
        name: unit.name,
      }),
    });
  // One badge per skill that is cooling down, with the turns still to wait.
  for (const ability of unit.abilities) {
    const left = cooldownRemaining(unit, ability);
    if (left > 0 && ability.cooldownTurns)
      effects.push({
        kind: "cooldown",
        label: t("Cooldown · {name}", { name: t(ability.name) }),
        value: String(left),
        description: cooldownText(ability.cooldownTurns, left, t),
      });
  }
  if (!effects.length) return null;
  return (
    <div
      className="unit-effects"
      aria-label={t("Active effects on {name}", { name: unit.name })}
    >
      {effects.map((effect) => (
        <Badge key={`${effect.kind}-${effect.label}`} {...effect} />
      ))}
    </div>
  );
}
