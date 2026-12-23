import { POISON_DAMAGE, POISON_TURNS } from "../progression";
import { ENEMY_TRAITS, RAISE_HP, traitsOf } from "./data";
import {
  type Unit,
  type Run,
  type EnemyPlanKind,
  type EnemyIntent,
} from "./model";
import {
  units,
  healUnit,
  pickLiving,
  planEnemyAction,
  currentUnit,
  advance,
  guard,
  fury,
  clearEffects,
} from "./state";
import {
  abilityUnavailableReason,
  abilityTargetUnavailableReason,
} from "./abilities";
import { hurt } from "./damage";
import { settleRoom } from "./room";
import { summonFoe } from "./units";

export const INTENT_LABELS: Record<EnemyPlanKind, string> = {
  attack: "Attack",
  curse: "Curse",
  poison: "Poison",
  heal: "Heal an ally",
  inspire: "Inspire an ally",
  ward: "Shield an ally",
  mirror: "Raise Mirror spores",
  rally: "Rally",
  charge: "Wind up",
  slam: "Heavy blow",
  shatter: "Shatter Guard",
  reassemble: "Reassemble",
  raise: "Raise a fallen ally",
  summon: "Call a Moss slime",
  blow: "Blow to the whole team",
};

/** A heavy blow hits for this many times the enemy's attack. */
const SLAM_SCALE = 2;

/** What this enemy declared for the round, until it acts. */
export function enemyIntent(run: Run, enemy: Unit): EnemyIntent | undefined {
  const { plan } = enemy;
  if (run.status !== "combat" || enemy.hp <= 0 || !plan) return undefined;
  const traits = traitsOf(enemy.name);
  const foe = traits.summon?.[run.expedition]?.foe;
  return {
    ...plan,
    label:
      plan.kind === "summon" && foe
        ? `Call a ${foe[0]}`
        : plan.kind === "blow" && traits.blowLabel
          ? traits.blowLabel
          : INTENT_LABELS[plan.kind],
    targetId: plan.mirageId
      ? undefined
      : run.party.find((u) => u.hp > 0 && u.id === plan.targetId)?.id,
  };
}

/** True if the current cat can still use at least one skill on some valid target. */
export function canAct(run: Run, actor: Unit): boolean {
  const targets = [actor.id, ...units(run).map((u) => u.id)];
  return actor.abilities.some(
    (ability) =>
      !abilityUnavailableReason(run, ability) &&
      targets.some((id) => !abilityTargetUnavailableReason(run, ability, id)),
  );
}

export function resolveEnemies(run: Run) {
  let safety = 0;
  while (run.status === "combat" && safety++ < 100) {
    // Poison can fell the last cat as its own turn begins, so check every step.
    if (run.party.every((u) => u.hp <= 0)) {
      settleRoom(run);
      return;
    }
    const actor = currentUnit(run);
    if (!actor || actor.hp <= 0) {
      advance(run);
      continue;
    }
    const isCat = run.party.some((u) => u.id === actor.id);
    if (isCat && canAct(run, actor)) return;
    if (isCat)
      run.log.push(
        actor.energy > 0
          ? `${actor.name} passes: no usable skills left this turn.`
          : `${actor.name} automatically passes: no energy remains.`,
      );
    if (run.enemies.some((u) => u.id === actor.id)) {
      const firstEvent = run.events.length;
      const firstLine = run.log.length;
      const plan = actor.plan ?? planEnemyAction(run, actor);
      const wantsFallen = plan.kind === "raise";
      const ally = run.enemies.find(
        (u) => u.hp <= 0 === wantsFallen && u.id === plan.allyId,
      );
      const hostile =
        (plan.kind === "attack" && !plan.mirageId) ||
        ["curse", "poison", "charge", "slam", "shatter"].includes(plan.kind);
      // A cat that fell before this turn is replaced now; an attack asks Taunt first.
      const victim = hostile
        ? (run.party.find((u) => u.hp > 0 && u.id === plan.targetId) ??
          (plan.kind === "attack" || plan.kind === "shatter"
            ? run.party.find((u) => u.hp > 0 && u.id === run.tauntId)
            : undefined) ??
          pickLiving(run, run.party))
        : undefined;
      if (actor.burnTurns > 0) {
        const lost = Math.min(actor.hp, actor.burn);
        actor.hp -= lost;
        actor.burnTurns--;
        run.events.push({
          type: "hit",
          targetId: actor.id,
          damage: lost,
          absorbed: 0,
        });
        run.log.push(
          `${actor.name} burns: ${lost} damage (${actor.hp}/${actor.maxHp} HP).`,
        );
      }
      if (actor.hp <= 0) {
        // It fell to the burn before it could act.
      } else if (plan.allyId && !ally) {
        // A benefit is lost with its ally.
        run.log.push(`${actor.name} has no one left to help.`);
      } else if (plan.kind === "heal") {
        run.roomUses[actor.id + ":heal"] =
          (run.roomUses[actor.id + ":heal"] ?? 0) + 1;
        const { healed } = healUnit(
          run,
          actor,
          ally!,
          Math.max(
            0,
            (traitsOf(actor.name).healPower ?? 6) + actor.fury - actor.curse,
          ),
        );
        run.log.push(
          `${actor.name} heals ${ally!.name}: +${healed} HP (${ally!.hp}/${ally!.maxHp}).`,
        );
      } else if (plan.kind === "raise") {
        run.roomUses[actor.id + ":raise"] =
          (run.roomUses[actor.id + ":raise"] ?? 0) + 1;
        ally!.hp = Math.min(
          ally!.maxHp,
          traitsOf(actor.name).raiseHp ?? RAISE_HP,
        );
        clearEffects(ally!);
        run.log.push(
          `${actor.name} raises ${ally!.name} (${ally!.hp}/${ally!.maxHp}).`,
        );
      } else if (plan.kind === "reassemble") {
        run.roomUses[actor.id + ":reassemble"] = 1;
        for (const fallen of run.enemies.filter(
          (u) => u.hp <= 0 && u.id !== actor.id,
        )) {
          fallen.hp = Math.ceil(fallen.maxHp / 2);
          clearEffects(fallen);
          run.log.push(
            `${actor.name} reassembles ${fallen.name} (${fallen.hp}/${fallen.maxHp}).`,
          );
        }
      } else if (plan.kind === "summon") {
        run.roomUses[actor.id + ":summon"] = 1;
        const { foe } = traitsOf(actor.name).summon![run.expedition]!;
        summonFoe(run, foe);
        run.log.push(`${actor.name} calls a ${foe[0]}.`);
      } else if (plan.kind === "inspire") {
        fury(
          run,
          ally!,
          Math.max(0, (traitsOf(actor.name).inspirePower ?? 2) - actor.curse),
          2,
        );
      } else if (plan.kind === "ward") {
        guard(
          run,
          ally!,
          Math.max(
            0,
            (traitsOf(actor.name).wardPower ?? 5) + actor.fury - actor.curse,
          ),
          2,
        );
      } else if (plan.kind === "mirror") {
        if (actor.reflectTurns === 0)
          actor.reflect = traitsOf(actor.name).mirrorPower ?? 2;
        actor.reflectTurns = 2;
        run.log.push(
          `${actor.name} raises Mirror spores: reflect ${actor.reflect} damage for 2 turns (does not stack).`,
        );
      } else if (plan.kind === "curse") {
        const power = Math.max(
          0,
          (ENEMY_TRAITS[actor.name]?.curse ?? 1) - actor.curse,
        );
        victim!.curse = Math.max(victim!.curse, power);
        victim!.curseTurns = 2;
        run.log.push(
          `${actor.name} curses ${victim!.name}: -${power} to all skill output for 2 turns (active -${victim!.curse}).`,
        );
        if (plan.warns) {
          actor.blowDue = true;
          run.log.push(
            `${actor.name} gathers its strength: a blow to the whole team comes next round.`,
          );
        }
      } else if (plan.kind === "poison") {
        // Poisoning again renews the turns; it never stacks.
        victim!.poison = POISON_DAMAGE;
        victim!.poisonTurns = POISON_TURNS;
        run.log.push(
          `${actor.name} poisons ${victim!.name}: ${POISON_DAMAGE} damage at the start of each of its next ${POISON_TURNS} turns.`,
        );
      } else if (plan.kind === "charge") {
        actor.mark = victim!.id;
        run.log.push(`${actor.name} winds up a heavy blow at ${victim!.name}.`);
      } else if (plan.kind === "slam") {
        delete actor.mark;
        hurt(run, actor, victim!, actor.abilities[0]!, SLAM_SCALE);
      } else if (plan.kind === "shatter") {
        if (victim!.guard > 0)
          run.log.push(`${actor.name} shatters ${victim!.name}'s Guard.`);
        victim!.guard = 0;
        victim!.guardTurns = 0;
        hurt(run, actor, victim!, actor.abilities[0]!);
      } else if (plan.kind === "blow") {
        actor.blowDue = false;
        const base = Math.max(
          0,
          (ENEMY_TRAITS[actor.name]?.blow ?? 0) - actor.curse,
        );
        for (const cat of run.party)
          if (cat.hp > 0) hurt(run, actor, cat, actor.abilities[0]!, 1, base);
      } else if (plan.kind === "rally") {
        fury(
          run,
          actor,
          Math.max(0, (traitsOf(actor.name).rallyPower ?? 2) - actor.curse),
          3,
        );
      } else if (plan.mirageId) {
        const lured = run.enemies.find(
          (u) => u.hp > 0 && u.id === plan.mirageId,
        );
        if (lured) hurt(run, actor, lured, actor.abilities[0]!);
        else run.log.push(`${actor.name}'s attack finds no one.`);
      } else {
        hurt(run, actor, victim!, actor.abilities[0]!);
      }
      if (run.events.length === firstEvent)
        run.events.push({ type: "act", targetId: actor.id });
      for (const event of run.events.slice(firstEvent)) {
        event.actorId = actor.id;
        event.round = run.round;
      }
      run.events[firstEvent]!.lines = run.log.slice(firstLine);
      delete actor.plan;
      if (settleRoom(run)) return;
    }
    advance(run);
  }
}
