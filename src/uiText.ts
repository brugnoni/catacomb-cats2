import { CATS, GEAR } from "./game";
import type { Translate } from "./i18n";

export const ROOM_NAMES = [
  "Whispering entrance",
  "The forgotten hall",
  "The king beneath",
];
export const ROOM_PATH = ["Entrance", "Forgotten hall", "Boss chamber"];

/** The short stat label of a piece of Gear, like "(+6 HP)". */
export function itemBonusText(item: string, t: Translate): string {
  const bonus = GEAR[item]?.bonus ?? {};
  const parts = [
    bonus.thorns && t("Returns {n} damage to attackers", { n: bonus.thorns }),
    bonus.guardTurns &&
      t("Their shields last {n} more turn", { n: bonus.guardTurns }),
    bonus.roomHeal &&
      t("Heals {n} HP at each room start", { n: bonus.roomHeal }),
    bonus.lowHpAttack && t("+{n} ATK below half HP", { n: bonus.lowHpAttack }),
    bonus.critChance && t("+{n}% critical chance", { n: bonus.critChance }),
    bonus.armor && t("+{n} armor", { n: bonus.armor }),
    bonus.healPower &&
      t("Their heals are {n} stronger", { n: bonus.healPower }),
    bonus.guardPower &&
      t("Their shields are {n} stronger", { n: bonus.guardPower }),
    bonus.firstHit &&
      t("+{n} damage on the first attack of each turn", { n: bonus.firstHit }),
    bonus.damage && t("+{n} damage on every attack", { n: bonus.damage }),
    bonus.lifesteal &&
      t("Heals {n}% of the damage dealt", { n: bonus.lifesteal }),
    bonus.energy && t("+{n} energy each turn", { n: bonus.energy }),
    bonus.roomGuard &&
      t("Opens each room with a {n} shield", { n: bonus.roomGuard }),
    bonus.cooldownCut &&
      t("Skills wait {n} turn less to recharge", { n: bonus.cooldownCut }),
  ];
  return `(${parts.filter(Boolean).join(", ")})`;
}

/** Who a piece of Gear suits best, like "Suits best: Miso, Tuntun". */
export function gearSuitsText(item: string, t: Translate): string {
  const names = (GEAR[item]?.suits ?? []).map((id) =>
    t(CATS.find((c) => c.id === id)?.name ?? id),
  );
  return t("Suits best: {names}", { names: names.join(", ") });
}
