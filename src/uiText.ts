import { GEAR } from "./game";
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
  ];
  return `(${parts.filter(Boolean).join(", ")})`;
}
