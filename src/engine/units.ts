import { GUARD_TURNS, type Difficulty } from "../progression";
import { EXPEDITIONS, expeditionById, type EnemySpec } from "../expeditions";
import { type Progress, type Unit } from "./model";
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
    burn: 0,
    burnTurns: 0,
    wardTurns: 0,
    energy: 0,
    bonusEnergy: 0,
    cooldowns: {},
    lowHpAttack: 0,
    thorns: 0,
    roomHeal: 0,
  };
}

export function buildCat(progress: Progress, id: string): Unit {
  const c = CATS.find((c) => c.id === id);
  if (!c) throw new Error("Unknown companion.");
  const gear = ITEM_BONUS[progress.equipment[id] ?? ""];
  const equipped = equippedSkills(progress, c);
  // Only the basic attack and the equipped skills go underground.
  const carried = c.abilities.filter(
    (a, i) => i === 0 || equipped.includes(a.id),
  );
  const abilities = carried.map((a) => {
    const shields = a.effect === "guard" || a.effect === "taunt";
    return {
      ...a,
      ...(shields && gear?.guardTurns
        ? { duration: GUARD_TURNS + gear.guardTurns }
        : {}),
    };
  });
  return {
    id,
    name: c.name,
    hp: c.hp,
    maxHp: c.hp,
    initiative: c.initiative,
    abilities,
    ...statusFields(),
    lowHpAttack: gear?.lowHpAttack ?? 0,
    thorns: gear?.thorns ?? 0,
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
  elite = false,
  difficulty: Difficulty = "normal",
): Unit[] {
  const { rooms, elite: swaps, hard, nightmare } = expeditionById(expedition);
  const specs = [...rooms[Math.min(room, rooms.length - 1)]!];
  for (const swap of [
    difficulty !== "normal" ? hard?.[room] : undefined,
    elite ? swaps?.[room] : undefined,
  ])
    if (swap) specs[swap[0]] = swap[1];
  const extra = difficulty === "nightmare" ? nightmare?.[room] : undefined;
  if (extra) specs.push(extra);
  return enemyTeam(specs);
}

/** Builds a team of foes from their specs, with the traits their names carry. */
export function enemyTeam(specs: readonly EnemySpec[]): Unit[] {
  const team = specs.map(([name, hp, initiative, power], i) =>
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
