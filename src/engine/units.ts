import { GUARD_TURNS } from "../progression";
import { EXPEDITIONS, expeditionById } from "../expeditions";
import { isDamaging, type Progress, type Unit } from "./model";
import { CATS, ENEMY_TRAITS, ITEM_BONUS } from "./data";
import { equippedSkills } from "./skills";

export function statusFields() {
  return {
    guard: 0,
    guardTurns: 0,
    fury: 0,
    furyTurns: 0,
    curse: 0,
    curseTurns: 0,
    armor: 0,
    reflect: 0,
    reflectTurns: 0,
    cooldowns: {},
    critBonus: 0,
    lowHpAttack: 0,
    thorns: 0,
    healed: 0,
    roomHeal: 0,
  };
}

export function buildCat(progress: Progress, id: string): Unit {
  const c = CATS.find((c) => c.id === id);
  if (!c) throw new Error("Unknown companion.");
  const gear = ITEM_BONUS[progress.equipment[id] ?? ""];
  const hp = c.hp + (gear?.hp ?? 0);
  const equipped = equippedSkills(progress, c);
  // Only the basic attack and the equipped skills go underground.
  const carried = c.abilities.filter(
    (a, i) => i === 0 || equipped.includes(a.id),
  );
  const abilities = carried.map((a) => {
    let bonus = 0;
    if (a.effect === "heal" || a.effect === "heal-all")
      bonus = gear?.healing ?? 0;
    else if (a.effect === "guard") bonus = gear?.guard ?? 0;
    else if (a.effect === "fury") bonus = gear?.fury ?? 0;
    else if (isDamaging(a)) bonus = gear?.attack ?? 0;
    const tweak = gear?.skill?.id === a.id ? gear.skill : undefined;
    const shields = a.effect === "guard" || a.effect === "taunt";
    return {
      ...a,
      power: a.power + bonus + (tweak?.power ?? 0),
      ...(tweak?.falloff ? { falloff: tweak.falloff } : {}),
      ...(shields && gear?.guardTurns
        ? { duration: GUARD_TURNS + gear.guardTurns }
        : {}),
    };
  });
  return {
    id,
    name: c.name,
    hp,
    maxHp: hp,
    initiative: c.initiative + (gear?.initiative ?? 0),
    abilities,
    ...statusFields(),
    critBonus: gear?.crit ?? 0,
    lowHpAttack: gear?.lowHpAttack ?? 0,
    thorns: gear?.thorns ?? 0,
    healed: gear?.healed ?? 0,
    roomHeal: gear?.roomHeal ?? 0,
    color: c.color,
  };
}

/** True when wearing the Trinket would leave this cat exactly as it is. */
export function trinketIdle(
  progress: Progress,
  id: string,
  item: string,
): boolean {
  const built = (worn: string) =>
    JSON.stringify(
      buildCat(
        { ...progress, equipment: { ...progress.equipment, [id]: worn } },
        id,
      ),
    );
  return item !== "" && built(item) === built("");
}

export function enemy(
  id: string,
  name: string,
  hp: number,
  initiative: number,
  power: number,
): Unit {
  return {
    id,
    name,
    hp,
    maxHp: hp,
    initiative,
    abilities: [
      { id: "strike", name: "Attack", cost: 1, power, target: "enemy" },
    ],
    ...statusFields(),
    color: "#b282b8",
  };
}

export function roomEnemies(
  room: number,
  expedition = EXPEDITIONS[0]!.id,
): Unit[] {
  const { rooms } = expeditionById(expedition);
  const team = rooms[Math.min(room, rooms.length - 1)]!.map(
    ([name, hp, initiative, power], i) =>
      enemy(`e${i}`, name, hp, initiative, power),
  );
  for (const u of team) {
    const { armor, openingGuard } = ENEMY_TRAITS[u.name] ?? {};
    if (armor !== undefined) u.armor = armor;
    if (openingGuard) {
      u.guard = openingGuard;
      u.guardTurns = 2;
    }
  }
  return team;
}
