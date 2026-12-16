import { GUARD_TURNS, type Difficulty } from "../progression";
import { EXPEDITIONS, expeditionById, type EnemySpec } from "../expeditions";
import { type Progress, type Unit, type Run } from "./model";
import { CATS, ENEMY_TRAITS, GEAR, type GearBonus } from "./data";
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
    poison: 0,
    poisonTurns: 0,
    wardTurns: 0,
    energy: 0,
    bonusEnergy: 0,
    cooldowns: {},
    lowHpAttack: 0,
    thorns: 0,
    roomHeal: 0,
    critBonus: 0,
    gearArmor: 0,
    healPower: 0,
    guardPower: 0,
    firstHit: 0,
    damageBonus: 0,
    lifestealGear: 0,
    energyBonus: 0,
    roomGuard: 0,
    cooldownCut: 0,
  };
}

/** The sum of what the given Gear adds. */
export function gearBonus(worn: readonly string[]): Required<GearBonus> {
  const total: Required<GearBonus> = {
    lowHpAttack: 0,
    thorns: 0,
    roomHeal: 0,
    guardTurns: 0,
    critChance: 0,
    armor: 0,
    healPower: 0,
    guardPower: 0,
    firstHit: 0,
    damage: 0,
    lifesteal: 0,
    energy: 0,
    roomGuard: 0,
    cooldownCut: 0,
  };
  for (const id of worn)
    for (const [key, n] of Object.entries(GEAR[id]?.bonus ?? {}))
      total[key as keyof GearBonus] += n;
  return total;
}

/** Sets the fields Gear changes on a cat, from the Gear it wears. */
export function applyGear(unit: Unit, worn: readonly string[]) {
  const gear = gearBonus(worn);
  unit.lowHpAttack = gear.lowHpAttack;
  unit.thorns = gear.thorns;
  unit.roomHeal = gear.roomHeal;
  unit.critBonus = gear.critChance;
  // Armor from Gear is swapped out on its own, so Relic armor stays.
  unit.armor += gear.armor - unit.gearArmor;
  unit.gearArmor = gear.armor;
  unit.healPower = gear.healPower;
  unit.guardPower = gear.guardPower;
  unit.firstHit = gear.firstHit;
  unit.damageBonus = gear.damage;
  unit.lifestealGear = gear.lifesteal;
  unit.energyBonus = gear.energy;
  unit.roomGuard = gear.roomGuard;
  unit.cooldownCut = gear.cooldownCut;
  const base = CATS.find((c) => c.id === unit.id)!.abilities;
  unit.abilities = unit.abilities.map((a) => {
    if (a.effect !== "guard" && a.effect !== "taunt") return a;
    const rest = { ...a };
    delete rest.duration;
    const plain = base.find((b) => b.id === a.id)?.duration;
    const turns = gear.guardTurns ? GUARD_TURNS + gear.guardTurns : plain;
    return turns === undefined ? rest : { ...rest, duration: turns };
  });
}

/** A cat as the Run starts it; `worn` is Gear it already wears. */
export function buildCat(
  progress: Progress,
  id: string,
  worn: readonly string[] = [],
): Unit {
  const c = CATS.find((c) => c.id === id);
  if (!c) throw new Error("Unknown companion.");
  const equipped = equippedSkills(progress, c);
  // Only the basic attack and the equipped skills go underground.
  const carried = c.abilities.filter(
    (a, i) => i === 0 || equipped.includes(a.id),
  );
  const unit: Unit = {
    id,
    name: c.name,
    hp: c.hp,
    maxHp: c.hp,
    initiative: c.initiative,
    abilities: carried.map((a) => ({ ...a })),
    ...statusFields(),
    color: c.color,
  };
  applyGear(unit, worn);
  return unit;
}

/** True when wearing the Gear would leave this cat exactly as it is. */
export function gearIdle(progress: Progress, id: string, item: string) {
  const built = (worn: string[]) =>
    JSON.stringify(buildCat(progress, id, worn));
  return item !== "" && built([item]) === built([]);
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

/** Adds a foe mid-fight, with the Room's power bonuses; it acts from the next round. */
export function summonFoe(run: Run, spec: EnemySpec) {
  const [foe] = enemyTeam([spec]);
  foe!.id = `e${run.enemies.length}`;
  empower(run, [foe!]);
  run.enemies.push(foe!);
}

/** What a Relic or curse adds to the attack of foes entering the Room. */
export function empower(run: Run, foes: readonly Unit[]) {
  let bonus = run.relics.includes("Reckless torch") ? 2 : 0;
  for (const curse of run.curses) if (curse === "Hollow chill") bonus += 2;
  for (const e of foes) e.abilities[0]!.power += bonus;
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
