import { CRIT_MULTIPLIER } from "../progression";
import { type Ability, type Unit, type Run, type DamagePreview } from "./model";
import { rollCrit, rollAvoid, wardReflect } from "./state";
import { abilityPower } from "./abilities";

/** Extra damage per hit on an enemy under Lunar mark. */
export const LUNAR_MARK = 3;

/**
 * What a hit would do. `scale` shrinks the hit (Dagger line) and `crit` makes it
 * critical. Piercing hits ignore armor and Guard shields entirely.
 */
export function damagePreview(
  run: Run,
  actor: Unit,
  ability: Ability,
  target: Unit,
  scale = 1,
  crit = false,
  base = abilityPower(run, actor, ability),
): DamagePreview {
  const scaled =
    (scale === 1 ? base : Math.round(base * scale)) +
    (target.marked ? LUNAR_MARK : 0);
  const power = crit ? Math.ceil(scaled * CRIT_MULTIPLIER) : scaled;
  const pierce = ability.effect === "pierce";
  const armor = pierce ? 0 : Math.min(target.armor, power);
  const afterArmor = Math.max(0, power - armor);
  const blocked = pierce ? 0 : Math.min(target.guard, afterArmor);
  const damage = Math.min(target.hp, Math.max(0, afterArmor - blocked));
  return {
    power,
    armor,
    blocked,
    damage,
    remainingHp: target.hp - damage,
  };
}

export function hurt(
  run: Run,
  actor: Unit,
  target: Unit,
  ability: Ability,
  scale = 1,
  base?: number,
) {
  if (target.smoke) {
    delete target.smoke;
    run.events.push({ type: "avoid", targetId: target.id, kind: "miss" });
    run.log.push(
      `${actor.name}'s attack is lost in the smoke around ${target.name}.`,
    );
    return;
  }
  const avoided = rollAvoid(run, target);
  if (avoided) {
    run.events.push({ type: "avoid", targetId: target.id, kind: avoided });
    run.log.push(
      avoided === "miss"
        ? `${actor.name} misses ${target.name}!`
        : `${target.name} evades ${actor.name}'s attack!`,
    );
    return;
  }
  const crit = rollCrit(run, actor);
  const {
    power,
    armor,
    blocked,
    damage: dealt,
    remainingHp,
  } = damagePreview(run, actor, ability, target, scale, crit, base);
  target.guard -= blocked;
  if (target.guard === 0) {
    target.guardTurns = 0;
  }
  target.hp = remainingHp;
  run.events.push({
    type: "hit",
    targetId: target.id,
    damage: dealt,
    absorbed: armor + blocked,
    ...(crit ? { crit } : {}),
  });
  if (crit)
    run.log.push(`${actor.name} scores a critical hit on ${target.name}!`);
  const steal = (ability.lifesteal ?? 0) + actor.lifestealGear;
  if (steal > 0 && dealt > 0 && actor.hp > 0) {
    // Only real HP damage drains; critical hits do not raise the percentage.
    const drained = Math.min(
      actor.maxHp - actor.hp,
      Math.ceil((dealt * steal) / 100),
    );
    if (drained > 0) {
      actor.hp += drained;
      run.events.push({ type: "heal", targetId: actor.id, amount: drained });
      run.log.push(`${actor.name} drains ${drained} HP from ${target.name}.`);
    }
  }
  run.log.push(
    `${actor.name} hits ${target.name}: ${dealt} damage (${power} attack power, ${armor} armor, ${blocked} Guard blocked; ${target.hp}/${target.maxHp} HP).`,
  );
  const returned =
    target.thorns +
    (target.reflectTurns > 0 ? target.reflect : 0) +
    wardReflect(target);
  // Returned damage is applied directly, so it can never be returned again.
  if (dealt > 0 && returned > 0 && actor.hp > 0) {
    const reflected = Math.min(actor.hp, returned);
    actor.hp -= reflected;
    run.events.push({
      type: "hit",
      targetId: actor.id,
      damage: reflected,
      absorbed: 0,
    });
    run.log.push(
      `${target.name} reflects ${reflected} damage to ${actor.name} (${actor.hp}/${actor.maxHp} HP).`,
    );
  }
}
