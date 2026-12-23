import {
  CRIT_MULTIPLIER,
  GUARD_TURNS,
  MISS_CHANCE,
  evadeChance,
} from "../progression";
import { type Unit, type Run, type EnemyPlan } from "./model";
import { ENEMY_TRAITS, RAISE_LIMIT, traitsOf } from "./data";
import { expeditionById } from "../expeditions";

/** Energy a Companion gets when its own turn begins. */
export const ENERGY_PER_TURN = 3;

const WARD_HEAL = 4;
const WARD_REFLECT = 3;
const WARD_TURNS = 2;

export const clone = <T>(value: T): T => structuredClone(value);

export function units(run: Run): Unit[] {
  return [...run.party, ...run.enemies];
}

/** Seeded mulberry32 step: advances `seed` and returns a number in [0, 1). */
export function mulberry32(seed: number): [next: number, value: number] {
  const next = (seed + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [next, ((t ^ (t >>> 14)) >>> 0) / 4294967296];
}

/** Seeded generator: the same seed always gives the same marks. */
export function random(run: Run): number {
  const [next, value] = mulberry32(run.rng);
  run.rng = next;
  return value;
}

/** A separate stream for Relic offers. */
export function relicRandom(run: Run): number {
  const [next, value] = mulberry32(run.relicRng);
  run.relicRng = next;
  return value;
}

/** A separate stream for Boon offers. */
export function boonRandom(run: Run): number {
  const [next, value] = mulberry32(run.boonRng);
  run.boonRng = next;
  return value;
}

/** A separate stream for Event draws and rolls. */
export function eventRandom(run: Run): number {
  const [next, value] = mulberry32(run.eventRng);
  run.eventRng = next;
  return value;
}

/** A separate stream for Gear drops. */
export function dropRandom(run: Run): number {
  const [next, value] = mulberry32(run.dropRng);
  run.dropRng = next;
  return value;
}

/** A separate stream for crits, misses and evasion, so they never disturb the marks. */
export function critRandom(run: Run): number {
  const [next, value] = mulberry32(run.critRng);
  run.critRng = next;
  return value;
}

export function rollCrit(run: Run, actor: Unit): boolean {
  const chance = run.party.some((u) => u.id === actor.id)
    ? run.critChance + actor.critBonus
    : run.enemyCritChance;
  return chance > 0 && critRandom(run) * 100 < chance;
}

/** Rolls a miss (attacker) and then an evasion (target); undefined if the hit lands. */
export function rollAvoid(
  run: Run,
  target: Unit,
): "miss" | "evade" | undefined {
  if (!run.luck) return undefined;
  if (critRandom(run) * 100 < MISS_CHANCE) return "miss";
  if (critRandom(run) * 100 < evadeChance(target.initiative)) return "evade";
  return undefined;
}

export function pickLiving(run: Run, group: Unit[]): Unit | undefined {
  const living = group.filter((u) => u.hp > 0);
  return living[Math.floor(random(run) * living.length)];
}

/** Single source of truth for what an enemy will do in the current round. */
export function planEnemyAction(run: Run, actor: Unit): EnemyPlan {
  const allies = run.enemies.filter((u) => u.hp > 0);
  const ally = allies
    .filter((u) => u.id !== actor.id)
    .sort((a, b) => b.maxHp - a.maxHp)[0];
  const wounded = allies
    .filter((u) => u.hp < u.maxHp)
    .sort((a, b) => b.maxHp - b.hp - (a.maxHp - a.hp))[0];
  // A warned blow always lands next round, before anything else.
  if (actor.phase2 && actor.blowDue) return { kind: "blow", wide: true };
  const traits = ENEMY_TRAITS[actor.name];
  const summon = traits?.summon?.[run.expedition];
  if (
    summon &&
    actor.hp <= actor.maxHp * summon.at &&
    !run.roomUses[actor.id + ":summon"]
  )
    return { kind: "summon" };
  const reassemble = traits?.reassemble?.[run.expedition];
  if (
    reassemble &&
    run.room === expeditionById(run.expedition).rooms.length - 1 &&
    actor.hp <= actor.maxHp * reassemble.at &&
    !run.roomUses[actor.id + ":reassemble"] &&
    run.enemies.some((u) => u.hp <= 0 && u.id !== actor.id)
  )
    return { kind: "reassemble" };
  if (actor.phase2)
    return {
      kind: "curse",
      warns: true,
      targetId: pickLiving(run, run.party)?.id,
    };
  const cycle =
    run.difficulty !== "normal" && traits?.hardCycle
      ? traits.hardCycle
      : (traits?.expeditionCycle?.[run.expedition] ?? traits?.cycle);
  const kind = cycle?.[(run.round % 3) as 0 | 1 | 2];
  if (
    kind === "heal" &&
    wounded &&
    (run.roomUses[actor.id + ":heal"] ?? 0) < (traits?.healLimit ?? 2)
  )
    return { kind, allyId: wounded.id };
  if ((kind === "inspire" || kind === "ward") && ally)
    return { kind, allyId: ally.id };
  // A boss never rises again.
  const fallen = run.enemies.find(
    (u) => u.hp <= 0 && u.id !== actor.id && !traitsOf(u.name).boss,
  );
  if (
    kind === "raise" &&
    fallen &&
    (run.roomUses[actor.id + ":raise"] ?? 0) <
      (traits?.raiseLimit ?? RAISE_LIMIT)
  )
    return { kind, allyId: fallen.id };
  if (kind === "mirror" || kind === "rally") return { kind };
  // Taunt draws attacks, never curses or a wound-up blow.
  if (kind === "curse" || kind === "poison" || kind === "charge")
    return { kind, targetId: pickLiving(run, run.party)?.id };
  if (kind === "slam" && actor.mark)
    return {
      kind,
      targetId:
        run.party.find((u) => u.hp > 0 && u.id === actor.mark)?.id ??
        pickLiving(run, run.party)?.id,
    };
  const taunter = run.party.find((u) => u.hp > 0 && u.id === run.tauntId);
  // Shatter is an attack for Taunt: it moves to the taunter.
  const strike = kind === "shatter" ? "shatter" : "attack";
  return taunter
    ? { kind: strike, targetId: taunter.id, redirected: true }
    : { kind: strike, targetId: pickLiving(run, run.party)?.id };
}

/** As a round starts, every enemy declares what it will do and to whom. */
export function planRound(run: Run) {
  for (const e of run.enemies) {
    if (e.hp <= 0) continue;
    const traits = ENEMY_TRAITS[e.name];
    const phaseAt =
      run.difficulty === "nightmare"
        ? (traits?.nightmarePhaseAt ?? traits?.phaseAt)
        : traits?.phaseAt;
    if (phaseAt && !e.phase2 && e.hp <= e.maxHp * phaseAt) {
      e.phase2 = true;
      run.log.push(`${e.name} begins its second phase!`);
    }
    e.plan = planEnemyAction(run, e);
  }
}

export function setOrder(run: Run) {
  run.order = units(run)
    .filter((u) => u.hp > 0)
    .sort((a, b) => b.initiative - a.initiative || a.id.localeCompare(b.id))
    .map((u) => u.id);
  run.turn = 0;
}

/** Fallen enemies leave the initiative queue at once; cats stay so they can be revived. */
export function dropFallenEnemies(run: Run) {
  const fallen = new Set(run.enemies.filter((u) => u.hp <= 0).map((u) => u.id));
  const before = run.turn;
  run.turn -= run.order.filter((id, i) => i < before && fallen.has(id)).length;
  run.order = run.order.filter((id) => !fallen.has(id));
}

export function currentUnit(run: Run) {
  return units(run).find((u) => u.id === run.order[run.turn]);
}

/** Damage the Bramble ward returns; kept apart from Counter stance's reflection. */
export const wardReflect = (unit: Unit) =>
  unit.wardTurns > 0 ? WARD_REFLECT : 0;

export function clearEffects(unit: Unit) {
  unit.guard =
    unit.guardTurns =
    unit.fury =
    unit.furyTurns =
    unit.curse =
    unit.curseTurns =
    unit.reflect =
    unit.reflectTurns =
    unit.wardTurns =
    unit.burn =
    unit.burnTurns =
    unit.poison =
    unit.poisonTurns =
      0;
  delete unit.smoke;
  delete unit.marked;
  delete unit.mark;
}

export function prepareRoom(unit: Unit) {
  clearEffects(unit);
  unit.cooldowns = {};
}

/** Snack bag: heals as the room opens. */
export function roomSnack(run: Run, unit: Unit) {
  const amount = Math.min(unit.roomHeal, unit.maxHp - unit.hp);
  if (unit.hp <= 0 || amount <= 0) return;
  unit.hp += amount;
  run.events.push({ type: "heal", targetId: unit.id, amount });
  run.log.push(
    `${unit.name} has a snack: +${amount} HP (${unit.hp}/${unit.maxHp} HP).`,
  );
}

export function beginTurn(run: Run) {
  const actor = currentUnit(run);
  if (!actor || actor.hp <= 0) return;
  if (run.party.some((u) => u.id === actor.id)) {
    actor.energy = ENERGY_PER_TURN + actor.bonusEnergy + actor.energyBonus;
    actor.bonusEnergy = 0;
  }
  for (const key of Object.keys(actor.cooldowns)) {
    actor.cooldowns[key] = Math.max(0, actor.cooldowns[key]! - 1);
    if (actor.cooldowns[key] === 0) {
      delete actor.cooldowns[key];
      const ability = actor.abilities.find(
        (a) => (a.cooldownGroup ?? a.id) === key,
      );
      if (ability)
        run.events.push({
          type: "ready",
          targetId: actor.id,
          name: ability.name,
        });
    }
  }
  // Protection matters between turns, so it advances as its unit begins one.
  if (actor.guardTurns > 0 && --actor.guardTurns === 0) {
    actor.guard = 0;
    run.log.push(`${actor.name}'s Guard fades.`);
  }
  if (actor.reflectTurns > 0 && --actor.reflectTurns === 0) actor.reflect = 0;
  if (actor.wardTurns > 0) wardRecovery(run, actor);
  if (run.tauntId === actor.id) {
    delete run.tauntId;
    run.log.push(`${actor.name}'s taunt ends at the start of their turn.`);
  }
  if (actor.poisonTurns > 0) poisonTick(run, actor);
}

/** Poison goes straight to HP (armor and Guard do not stop it) and can knock a cat out. */
function poisonTick(run: Run, actor: Unit) {
  actor.poisonTurns--;
  const lost = Math.min(actor.hp, actor.poison);
  actor.hp -= lost;
  if (actor.hp <= 0) actor.energy = 0;
  run.events.push({
    type: "hit",
    targetId: actor.id,
    damage: lost,
    absorbed: 0,
  });
  run.log.push(
    `${actor.name} suffers poison: ${lost} damage (${actor.hp}/${actor.maxHp} HP).`,
  );
}

/** Bramble ward: its recovery, lowered by a curse; healing lifts the curse. */
function wardRecovery(run: Run, actor: Unit) {
  actor.wardTurns--;
  const amount = Math.max(0, WARD_HEAL - actor.curse);
  const healed = Math.min(actor.maxHp - actor.hp, amount);
  actor.hp += healed;
  run.events.push({ type: "heal", targetId: actor.id, amount: healed });
  run.log.push(
    `${actor.name} recovers ${healed} HP from the Bramble ward (${actor.hp}/${actor.maxHp} HP).`,
  );
  if (actor.curse > 0) {
    actor.curse = actor.curseTurns = 0;
    run.log.push(`The Bramble ward lifts the curse on ${actor.name}.`);
  }
}

/** Bramble ward: recovery on each of the next turns plus returned damage. Recasting renews, never stacks. */
export function ward(run: Run, target: Unit) {
  target.wardTurns = WARD_TURNS;
  run.log.push(
    `${target.name} is warded: recovers ${WARD_HEAL} HP and returns ${WARD_REFLECT} damage for ${WARD_TURNS} turns.`,
  );
}

/** Inspired and curse change what a unit does, so they last through its turn. */
function finishTurn(run: Run) {
  const actor = currentUnit(run);
  if (!actor || actor.hp <= 0) return;
  actor.energy = 0;
  if (actor.furyTurns > 0 && --actor.furyTurns === 0) actor.fury = 0;
  if (actor.curseTurns > 0 && --actor.curseTurns === 0) {
    actor.curse = 0;
    run.log.push(`${actor.name} is no longer cursed.`);
  }
}

export function advance(run: Run) {
  finishTurn(run);
  run.uses = {};
  run.turn++;
  if (run.turn >= run.order.length) {
    run.round++;
    for (const e of run.enemies) delete e.marked;
    delete run.roar;
    setOrder(run);
    planRound(run);
  }
  beginTurn(run);
}

export function guard(
  run: Run,
  target: Unit,
  power: number,
  turns = GUARD_TURNS,
  replaces = false,
) {
  const active = target.guard > 0 && target.guardTurns > 0;
  // A curse lowers the shields a cat receives, too.
  // Shields never add. Casting a shield skill again sets its current amount;
  // a side shield (taunt, relic, ward) keeps the stronger one.
  const kept = active && !replaces ? target.guard : 0;
  target.guard = Math.max(kept, power - target.curse, 0);
  target.guardTurns = turns;
  run.log.push(
    `${target.name} ${active ? "restores" : "gains"} a ${target.guard} shield for ${turns} turns.`,
  );
}

export function fury(run: Run, target: Unit, power: number, turns = 3) {
  const active = target.furyTurns > 0;
  // Always the new cast's amount, less a curse still on the receiver.
  target.fury = Math.max(0, power - target.curse);
  target.furyTurns = turns;
  run.log.push(
    `${target.name} ${active ? "renews" : "gains"} Inspired +${target.fury} for ${turns} turns.`,
  );
}

/**
 * `actor` heals `target` with `power` (a curse on the target lowers it): rolls a
 * critical, restores HP up to the maximum and records the event. Returns the HP
 * restored and the healing power after crit and curse.
 */
export function healUnit(run: Run, actor: Unit, target: Unit, power: number) {
  const crit = rollCrit(run, actor);
  const amount = Math.max(
    0,
    (crit ? Math.ceil(power * CRIT_MULTIPLIER) : power) - target.curse,
  );
  const healed = Math.min(target.maxHp - target.hp, amount);
  target.hp += healed;
  run.events.push({
    type: "heal",
    targetId: target.id,
    amount: healed,
    ...(crit ? { crit } : {}),
  });
  if (crit)
    run.log.push(`${actor.name} lands a critical heal on ${target.name}!`);
  return { healed, amount };
}
