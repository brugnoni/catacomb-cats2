import {
  BASE_CRIT_CHANCE,
  BASH_SHIELD,
  BLOOM_HEAL,
  DIFFICULTIES,
  REST_HEAL,
  REST_RAISE,
} from "../progression";
import {
  EXPEDITIONS,
  expeditionById,
  expeditionUnlocked,
} from "../expeditions";
import {
  LINE_FALLOFF,
  type Ability,
  type Progress,
  type Unit,
  type Run,
  type RunOptions,
} from "./model";
import { applyBoon, rollBoons } from "./boons";
import { CATS, GEAR, GEAR_SLOTS } from "./data";
import { applyGear, buildCat, enemyTeam, roomEnemies } from "./units";
import { gearPoolFor, rollTreasureGear, slotsOf } from "./gear";
import { deliver, healHelps, openShop, rerolled, rerollPrice } from "./vendor";
import { EVENTS, applyOutcomes, type EventResult } from "./events";
import {
  clone,
  units,
  healUnit,
  planRound,
  setOrder,
  dropFallenEnemies,
  currentUnit,
  clearEffects,
  prepareRoom,
  roomSnack,
  beginTurn,
  advance,
  guard,
  fury,
  ward,
  eventRandom,
} from "./state";
import {
  abilityUses,
  abilityCost,
  abilityUnavailableReason,
  abilityTargetUnavailableReason,
  abilityPower,
  abilityReach,
} from "./abilities";
import { hurt } from "./damage";
import { canAct, resolveEnemies } from "./enemyAI";
import { afterBoon, settleRoom } from "./room";
import { generateMap } from "./map";
import { RELICS, relicPoolFor, rollOffer } from "./relics";
import { satchelStart } from "./shop";

export function createRun(
  progress: Progress,
  party: string[],
  seed = 1,
  options: RunOptions = {},
): Run {
  if (
    party.length !== 3 ||
    new Set(party).size !== 3 ||
    party.some((id) => !CATS.some((c) => c.id === id))
  )
    throw new Error("Choose three different cats.");
  const chosen = expeditionById(options.expedition ?? EXPEDITIONS[0]!.id);
  if (!expeditionUnlocked(progress, chosen))
    throw new Error("That expedition is still locked.");
  const difficulty = options.difficulty ?? "normal";
  if (DIFFICULTIES.indexOf(difficulty) > progress.unlockedDifficulty)
    throw new Error("That difficulty is still locked.");
  const crit = options.crit ?? "off";
  const chance =
    crit === "off" ? 0 : typeof crit === "number" ? crit : BASE_CRIT_CHANCE;
  const run: Run = {
    id: `${seed}-${Date.now().toString(36)}`,
    rng: seed >>> 0,
    critRng: (seed ^ 0x9e3779b9) >>> 0,
    luck: crit === "on",
    critChance: chance,
    enemyCritChance: chance,
    events: [],
    eventId: 0,
    party: party.map((id) => buildCat(progress, id)),
    enemies: roomEnemies(0, chosen.id, false, difficulty),
    order: [],
    turn: 0,
    round: 1,
    room: 0,
    difficulty,
    route: [],
    camps: [],
    tales: [],
    curses: [],
    eventRng: ((options.lootSeed ?? seed) ^ 0x1b873593) >>> 0,
    rounds: [],
    expedition: chosen.id,
    status: "combat",
    log: ["The descent begins."],
    fishbones: 0,
    gold:
      Number.isSafeInteger(options.gold) && options.gold! > 0
        ? options.gold!
        : 0,
    vendorSeed: ((options.lootSeed ?? seed) ^ 0x7f4a7c15) >>> 0,
    keptFishbones: 0,
    gear: [
      ...new Set([...satchelStart(progress), ...(options.gear ?? [])]),
    ].filter((id) => id in GEAR),
    worn: {},
    gearPool: gearPoolFor(progress.unlockedGear, chosen.id),
    relicPool: relicPoolFor(progress.unlockedRelics),
    fortune: progress.services.includes("fortune"),
    fortuneUsed: false,
    dropRng: ((options.lootSeed ?? seed) ^ 0x5bd1e995) >>> 0,
    boons: [],
    boonOffer: [],
    useBoons: options.boons ?? false,
    boonRng: ((options.lootSeed ?? seed) ^ 0x3c6ef372) >>> 0,
    uses: {},
    roomUses: {},
    relics: [],
    offer: [],
    useRelics: options.relics ?? false,
    relicRng: ((options.lootSeed ?? seed) ^ 0x2545f491) >>> 0,
    map: options.map
      ? generateMap(chosen.id, (options.lootSeed ?? seed) ^ 0x6a09e667)
      : [],
  };
  if (!(run.useRelics && offerRelic(run, "start"))) openRoom(run);
  return run;
}

/** Puts a Relic offer on screen; nothing happens when no Relic fits. */
function offerRelic(
  run: Run,
  source: "start" | "treasure" | "elite" | "event",
): boolean {
  run.offer = rollOffer(run);
  if (!run.offer.length) return false;
  run.relicSource = source;
  run.status = "relic";
  return true;
}

/** Starts the Room: after a node choice when the Run has a map and the Room is not the boss. */
function openRoom(run: Run) {
  const boss = run.room === expeditionById(run.expedition).rooms.length - 1;
  if (run.map.length && !boss) {
    run.status = "map";
    delete run.node;
  } else if (run.map.length) {
    // The fixed Campfire before the boss.
    run.status = "campfire";
  } else {
    run.status = "combat";
    enterRoom(run);
  }
}

/** Takes node `index` (0 or 1) of the current step: an Elite swaps its enemies, a Treasure stop offers a Relic first. */
export function chooseNode(state: Run, index: number): Run {
  const node =
    state.status === "map" ? state.map[state.room]?.nodes[index] : undefined;
  if (!node) return state;
  return transition(state, (run) => {
    run.node = node;
    run.status = "combat";
    if (node.kind === "elite") {
      run.enemies = roomEnemies(run.room, run.expedition, true, run.difficulty);
      run.log.push("You take the Elite node.");
    } else if (node.stop === "event") {
      const seen = run.tales.map((t) => t.split(":")[0]);
      const all = expeditionById(run.expedition).events;
      const fresh = all.filter((id) => !seen.includes(id));
      const pool = fresh.length ? fresh : all;
      run.scene = { id: pool[Math.floor(eventRandom(run) * pool.length)]! };
      run.status = "event";
      run.log.push("You stop at an Event.");
      return;
    } else if (node.stop === "vendor") {
      run.shop = openShop(run);
      run.status = "vendor";
      run.log.push("You stop at a Vendor.");
      return;
    } else if (node.stop === "campfire") {
      run.status = "campfire";
      run.log.push("You stop at a Campfire.");
      return;
    } else {
      run.log.push("You stop at a Treasure.");
      const bonus = rollTreasureGear(run);
      if (bonus) {
        run.gear.push(bonus);
        run.treasureGear = bonus;
        run.log.push(`Gear found: ${bonus}.`);
      }
    }
    if (!(
      node.kind === "stop" &&
      run.useRelics &&
      offerRelic(run, "treasure")
    )) {
      delete run.treasureGear;
      enterRoom(run);
    }
  });
}

/** An Event choice: odds roll on the Event stream, outcomes apply, and the result waits to be read. */
export function chooseEventOption(state: Run, index: number): Run {
  const event = state.scene && EVENTS[state.scene.id];
  const choice = event?.choices[index];
  if (state.status !== "event" || !event || !choice || state.scene!.result)
    return state;
  return transition(state, (run) => {
    const scene = run.scene!;
    let outcomes = choice.fixed ?? [];
    let roll: EventResult["roll"];
    if (choice.roll) {
      const won = eventRandom(run) * 100 < choice.roll.chance;
      roll = { chance: choice.roll.chance, won };
      outcomes = won ? choice.roll.win : choice.roll.lose;
    }
    const { applied, next } = applyOutcomes(run, outcomes, (r) => {
      const name = rollBoons(r)[0];
      if (name) {
        r.boons.push(name);
        applyBoon(r, name);
        r.log.push(`Boon chosen: ${name}.`);
      }
      return name;
    });
    scene.result = { choice: index, roll, applied };
    if (next) scene.next = next;
    run.tales.push(`${event.id}:${choice.id}`);
  });
}

/** Closes the Event result: a Boon or Relic offer or an extra fight comes first, else the Room's fight begins. */
export function continueEvent(state: Run): Run {
  if (state.status !== "event" || !state.scene?.result) return state;
  return transition(state, (run) => {
    const next = run.scene!.next;
    delete run.scene;
    if (next?.kind === "boon") {
      run.boonOffer = rollBoons(run);
      if (run.boonOffer.length) {
        run.boonFrom = "event";
        run.status = "boon";
        return;
      }
    } else if (next?.kind === "relic") {
      if (offerRelic(run, "event")) return;
    } else if (next?.kind === "fight") {
      run.enemies = enemyTeam(next.enemies);
      run.extra = true;
      run.log.push("Something stirs. An extra fight begins.");
    }
    leaveCamp(run);
  });
}

/** Buys item `index` of the Vendor's stock; unaffordable, sold or useless purchases change nothing. */
export function buyVendorItem(state: Run, index: number): Run {
  const item = state.status === "vendor" ? state.shop?.items[index] : undefined;
  if (
    !item ||
    item.sold ||
    state.gold < item.price ||
    (item.kind === "heal" && !healHelps(state))
  )
    return state;
  return transition(state, (run) => {
    const bought = run.shop!.items[index]!;
    run.gold -= bought.price;
    bought.sold = true;
    deliver(run, bought);
    run.log.push(
      `You buy ${bought.kind === "heal" ? "Warm meal" : bought.id}.`,
    );
  });
}

/** Redraws the unsold Gear, Relic and Boon for gold; refused when it cannot pay or nothing would change. */
export function rerollVendor(state: Run): Run {
  const shop = state.status === "vendor" ? state.shop : undefined;
  if (!shop) return state;
  const price = rerollPrice(shop);
  const next = rerolled(state, shop);
  if (
    state.gold < price ||
    next.items.every((item, i) => item.id === shop.items[i]!.id)
  )
    return state;
  return transition(state, (run) => {
    run.gold -= price;
    run.shop = next;
    run.log.push("The Vendor lays out new stock.");
  });
}

/** Leaves the Vendor: the Room's fight begins. */
export function leaveVendor(state: Run): Run {
  if (state.status !== "vendor") return state;
  return transition(state, (run) => {
    delete run.shop;
    leaveCamp(run);
  });
}

/** Leaves the Campfire: the Room's fight begins. */
function leaveCamp(run: Run) {
  run.status = "combat";
  enterRoom(run);
}

/** Rest at a Campfire: living Companions heal 40% of max HP, fallen ones rise at 50%. */
export function rest(state: Run): Run {
  if (state.status !== "campfire") return state;
  return transition(state, (run) => {
    run.camps.push("rest");
    for (const c of run.party) {
      if (c.hp <= 0) {
        c.hp = Math.max(1, Math.ceil((c.maxHp * REST_RAISE) / 100));
        clearEffects(c);
        if (run.tauntId === c.id) delete run.tauntId;
        run.log.push(`${c.name} rises at 50% HP (${c.hp}/${c.maxHp}).`);
      } else {
        const healed = Math.min(
          Math.ceil((c.maxHp * REST_HEAL) / 100),
          c.maxHp - c.hp,
        );
        c.hp += healed;
        run.log.push(
          `${c.name} rests and recovers ${healed} HP (${c.hp}/${c.maxHp}).`,
        );
      }
    }
    leaveCamp(run);
  });
}

/** Study at a Campfire: a new 1-of-3 Boon offer; refused when the Run has no Boons. */
export function study(state: Run): Run {
  if (state.status !== "campfire" || !state.useBoons) return state;
  return transition(state, (run) => {
    run.camps.push("study");
    run.boonOffer = rollBoons(run);
    if (run.boonOffer.length) {
      run.boonFrom = "campfire";
      run.status = "boon";
      run.log.push("You study by the fire.");
    } else {
      run.log.push("Nothing new to study.");
      leaveCamp(run);
    }
  });
}

/** Fortune reading: once per Run, draws the starting Relic offer again from the Run's own stream. */
export function fortuneReroll(state: Run): Run {
  if (
    state.status !== "relic" ||
    state.relicSource !== "start" ||
    !state.fortune ||
    state.fortuneUsed
  )
    return state;
  return transition(state, (run) => {
    const next = rollOffer(run);
    run.fortuneUsed = true;
    if (next.length) run.offer = next;
    run.log.push("Fortune reading: a new offer.");
  });
}

export function pickRelic(state: Run, name: string): Run {
  if (state.status !== "relic" || !state.offer.includes(name)) return state;
  return transition(state, (run) => {
    const source = run.relicSource;
    run.relics.push(name);
    run.offer = [];
    delete run.treasureGear;
    delete run.relicSource;
    RELICS[name]!.apply?.(run);
    run.log.push(`Relic chosen: ${name}.`);
    if (source === "elite") run.status = "reward";
    else if (source === "treasure" || source === "event") {
      run.status = "combat";
      enterRoom(run);
    } else openRoom(run);
  });
}

export function pickBoon(state: Run, name: string): Run {
  if (state.status !== "boon" || !state.boonOffer.includes(name)) return state;
  return transition(state, (run) => {
    run.boons.push(name);
    run.boonOffer = [];
    const camp = run.boonFrom !== undefined;
    delete run.boonFrom;
    run.status = "reward";
    applyBoon(run, name);
    run.log.push(`Boon chosen: ${name}.`);
    if (camp) leaveCamp(run);
    else afterBoon(run);
  });
}

/** Starts the room already set up in `run`: fresh cats, turn order, marks, then the enemies that act first. */
export function enterRoom(run: Run) {
  for (const cat of run.party) {
    prepareRoom(cat);
    roomSnack(run, cat);
    if (cat.hp > 0 && cat.roomGuard > 0) guard(run, cat, cat.roomGuard, 2);
  }
  if (run.relics.includes("Reckless torch"))
    for (const e of run.enemies) e.abilities[0]!.power += 2;
  for (const curse of run.curses)
    if (curse === "Hollow chill")
      for (const e of run.enemies) e.abilities[0]!.power += 2;
  setOrder(run);
  planRound(run);
  beginTurn(run);
  resolveEnemies(run);
  dropFallenEnemies(run);
}

/** Runs one public action on a copy of `state`: events restart and the log stays bounded. */
function transition(state: Run, apply: (run: Run) => void): Run {
  const run = clone(state);
  run.events = [];
  run.eventId++;
  apply(run);
  dropFallenEnemies(run);
  run.log = run.log.slice(-60);
  return run;
}

export function applyAbility(
  run: Run,
  actor: Unit,
  ability: Ability,
  target: Unit,
) {
  const power = abilityPower(run, actor, ability);
  run.log.push(`${actor.name} uses ${ability.name}.`);
  if (ability.effect === "revive") {
    target.hp = Math.max(1, Math.ceil((target.maxHp * power) / 100));
    clearEffects(target);
    if (run.tauntId === target.id) delete run.tauntId;
    // A revived ally joins the initiative queue at the next round only.
    run.order = run.order.filter(
      (id, index) => id !== target.id || index <= run.turn,
    );
    run.events.push({ type: "heal", targetId: target.id, amount: target.hp });
    run.log.push(
      `${actor.name} revives ${target.name} at ${power}% HP (${target.hp}/${target.maxHp}). They act next round.`,
    );
  } else if (ability.effect === "heal" || ability.effect === "heal-all") {
    for (const t of abilityReach(run, ability, target.id)) {
      // A curse lowers what a cat receives: healing as well as shields.
      const { healed, amount } = healUnit(run, actor, t, power);
      run.log.push(
        `${actor.name} heals ${t.name}: +${healed} HP (${amount} healing power; ${t.hp}/${t.maxHp} HP).`,
      );
      // Healing beyond full HP is not lost: it becomes a side shield.
      if (ability.overflowShield && amount > healed)
        guard(run, t, amount - healed, undefined, false);
      if (t.curse > 0) {
        t.curse = 0;
        t.curseTurns = 0;
        run.log.push(`${actor.name} lifts the curse on ${t.name}.`);
      }
    }
  } else if (ability.effect === "guard") {
    // A group shield is a side shield: it keeps a stronger one.
    const wall = ability.target === "all-allies";
    for (const t of abilityReach(run, ability, target.id))
      guard(run, t, power, ability.duration, !wall);
  } else if (ability.effect === "counter") {
    // Reflection already ends at the start of the caster's next turn.
    actor.reflect = power;
    actor.reflectTurns = 1;
    run.log.push(
      `${actor.name} braces: attackers take ${power} damage back until their next turn.`,
    );
  } else if (ability.effect === "bash") {
    hurt(run, actor, target, ability, 1, power);
    // A side shield: it keeps a stronger one already up.
    if (actor.hp > 0) guard(run, actor, BASH_SHIELD, undefined, false);
  } else if (ability.effect === "bloom") {
    hurt(run, actor, target, ability, 1, power);
    const hurtMost = run.party
      .filter((u) => u.hp > 0 && u.hp < u.maxHp)
      .sort((x, y) => y.maxHp - y.hp - (x.maxHp - x.hp))[0];
    if (actor.hp > 0 && hurtMost) {
      const { healed, amount } = healUnit(run, actor, hurtMost, BLOOM_HEAL);
      run.log.push(
        `${actor.name} heals ${hurtMost.name}: +${healed} HP (${amount} healing power; ${hurtMost.hp}/${hurtMost.maxHp} HP).`,
      );
    }
  } else if (ability.effect === "rally") {
    for (const t of abilityReach(run, ability, target.id)) fury(run, t, power);
  } else if (ability.effect === "fury") fury(run, target, power);
  else if (ability.effect === "ward") ward(run, target);
  else if (ability.effect === "smoke") {
    target.smoke = true;
    run.log.push(`${target.name} is hidden in smoke: the next attack misses.`);
  } else if (ability.effect === "taunt") {
    run.tauntId = actor.id;
    // Only the attacks still pending move; curses and benefits keep their target.
    for (const { plan } of run.enemies)
      if (plan?.kind === "attack")
        Object.assign(plan, { targetId: actor.id, redirected: true });
    if (power > 0) guard(run, actor, power, ability.duration);
    run.log.push(
      `${actor.name} taunts: enemies attack this cat until its next turn.`,
    );
  } else if (ability.effect === "ap") {
    if (target.id === actor.id) target.energy += power;
    else target.bonusEnergy += power;
    run.log.push(
      `${actor.name} opens the Moonwell: ${target.name} gets +${power} energy ${target.id === actor.id ? "this turn" : "next turn"}.`,
    );
  } else if (ability.effect === "mirage") {
    // The next living enemy after the attacker takes the blow.
    const living = run.enemies.filter((u) => u.hp > 0);
    const next = living[(living.indexOf(target) + 1) % living.length]!;
    target.plan!.mirageId = next.id;
    run.log.push(
      `${actor.name} conjures a Mirage: ${target.name}'s attack will land on ${next.name}.`,
    );
  } else if (ability.effect === "mark") {
    target.marked = true;
    run.log.push(
      `${actor.name} marks ${target.name}: +${power} damage per hit until the round ends.`,
    );
  } else if (ability.effect === "burn") {
    // Burning again renews the two turns; it never stacks.
    target.burn = power;
    target.burnTurns = 2;
    run.log.push(
      `${actor.name} sets ${target.name} ablaze: ${power} damage at the start of each of its next 2 turns.`,
    );
  } else if (ability.effect === "roar") {
    run.roar = power;
    run.log.push(
      `${actor.name} roars: every enemy deals ${power} less damage until the round ends.`,
    );
  } else if (ability.effect === "cleave") {
    for (const t of abilityReach(run, ability, target.id)) {
      if (actor.hp <= 0) break;
      hurt(run, actor, t, ability, 1, power);
    }
  } else if (ability.effect === "line") {
    // The target takes the full hit; the enemies behind it (to its right) take less.
    abilityReach(run, ability, target.id).forEach((t, index) => {
      if (actor.hp > 0)
        hurt(
          run,
          actor,
          t,
          ability,
          (ability.falloff ?? LINE_FALLOFF)[index],
          power,
        );
    });
  } else hurt(run, actor, target, ability, 1, power);
  relicAftermath(run, actor, ability);
}

/** Relics that add to a skill once it has landed. */
function relicAftermath(run: Run, actor: Unit, ability: Ability) {
  const has = (name: string, cat: string, id: string) =>
    run.relics.includes(name) &&
    actor.id === cat &&
    ability.id === id &&
    actor.hp > 0;
  if (has("Healing thorns", "clover", "strike")) {
    const hurtMost = run.party
      .filter((u) => u.hp > 0 && u.hp < u.maxHp)
      .sort((x, y) => y.maxHp - y.hp - (x.maxHp - x.hp))[0];
    if (hurtMost) {
      const { healed, amount } = healUnit(run, actor, hurtMost, 3);
      run.log.push(
        `${actor.name} heals ${hurtMost.name}: +${healed} HP (${amount} healing power; ${hurtMost.hp}/${hurtMost.maxHp} HP).`,
      );
    }
  }
  // Its shield is a Guard shield, so Stone den strengthens it too.
  const stance = run.relics.includes("Stone den") ? 6 : 3;
  if (has("Shield stance", "miso", "strike") && actor.guard < stance)
    guard(
      run,
      actor,
      stance,
      // Miso always carries a shield skill (only Counter stance is not one).
      actor.abilities.find((a) => a.effect === "guard" || a.effect === "taunt")
        ?.duration,
    );
  if (has("Overheat", "ember", "slam")) {
    const lost = Math.min(5, actor.hp - 1);
    actor.hp -= lost;
    run.events.push({
      type: "hit",
      targetId: actor.id,
      damage: lost,
      absorbed: 0,
    });
    run.log.push(
      `${actor.name} overheats: -${lost} HP (${actor.hp}/${actor.maxHp} HP).`,
    );
  }
}

export function act(state: Run, abilityId: string, targetId: string): Run {
  const actor = currentUnit(state);
  const ability = actor?.abilities.find((a) => a.id === abilityId);
  if (
    !actor ||
    !ability ||
    abilityUnavailableReason(state, ability) ||
    abilityTargetUnavailableReason(state, ability, targetId)
  )
    return state;
  return transition(state, (run) => {
    const a = currentUnit(run)!;
    const t = units(run).find((u) => u.id === targetId)!;
    a.energy -= abilityCost(run, ability);
    run.uses[ability.id] = abilityUses(run, ability.id) + 1;
    const key = `${a.id}:${ability.id}`;
    run.roomUses[key] = (run.roomUses[key] ?? 0) + 1;
    const wait = (ability.cooldownTurns ?? 0) - a.cooldownCut;
    if (wait > 0) a.cooldowns[ability.cooldownGroup ?? ability.id] = wait + 1;
    applyAbility(run, a, ability, t);
    // The turn ends by itself when nothing usable is left (Kindling casts at 0 energy).
    if (!settleRoom(run) && !canAct(run, currentUnit(run)!)) {
      if (a.energy > 0)
        run.log.push(`${a.name} has no usable skills left and passes.`);
      advance(run);
      resolveEnemies(run);
    }
  });
}

export function endTurn(state: Run): Run {
  if (state.status !== "combat") return state;
  return transition(state, (run) => {
    advance(run);
    resolveEnemies(run);
  });
}

export function nextRoom(state: Run): Run {
  if (state.status !== "reward") return state;
  return transition(state, (run) => {
    run.room++;
    run.enemies = roomEnemies(run.room, run.expedition, false, run.difficulty);
    run.round = 1;
    run.status = "combat";
    run.uses = {};
    run.roomUses = {};
    delete run.tauntId;
    delete run.roar;
    delete run.node;
    run.log.push(`Entering room ${run.room + 1}.`);
    openRoom(run);
  });
}

/** Gear can be changed between fights, from the map or the reward screen. */
const gearOpen = (run: Run) =>
  run.status === "map" || run.status === "reward" || run.status === "vendor";

function setWorn(run: Run, catId: string, slots: string[]) {
  run.worn[catId] = slots;
  applyGear(
    run.party.find((u) => u.id === catId)!,
    slots.filter(Boolean),
  );
}

/**
 * Puts Gear from the Run bag on a party member, in `slot` (or the first empty one).
 * Gear worn by another cat moves over; a full pair needs a slot, whose Gear returns
 * to the bag. Anything invalid returns the same Run.
 */
export function equipGear(
  state: Run,
  catId: string,
  gearId: string,
  slot?: number,
): Run {
  if (
    !gearOpen(state) ||
    !state.gear.includes(gearId) ||
    !state.party.some((u) => u.id === catId) ||
    (slot !== undefined &&
      (!Number.isInteger(slot) || slot < 0 || slot >= GEAR_SLOTS))
  )
    return state;
  const held = slotsOf(state, catId);
  // Already worn by this cat and no slot named: nothing to change.
  const target = slot ?? (held.includes(gearId) ? -1 : held.indexOf(""));
  if (target < 0 || held[target] === gearId) return state;
  return transition(state, (run) => {
    for (const unit of run.party) {
      const slots = slotsOf(run, unit.id);
      if (slots.includes(gearId))
        setWorn(
          run,
          unit.id,
          slots.map((id) => (id === gearId ? "" : id)),
        );
    }
    const slots = slotsOf(run, catId);
    slots[target] = gearId;
    setWorn(run, catId, slots);
    run.log.push(
      `${run.party.find((u) => u.id === catId)!.name} wears ${gearId}.`,
    );
  });
}

/** Takes the Gear in a slot off, back into the Run bag; an empty slot returns the same Run. */
export function unequipGear(state: Run, catId: string, slot: number): Run {
  if (
    !gearOpen(state) ||
    !state.party.some((u) => u.id === catId) ||
    !Number.isInteger(slot) ||
    slot < 0 ||
    slot >= GEAR_SLOTS ||
    !slotsOf(state, catId)[slot]
  )
    return state;
  return transition(state, (run) => {
    const slots = slotsOf(run, catId);
    const name = slots[slot]!;
    slots[slot] = "";
    setWorn(run, catId, slots);
    run.log.push(
      `${run.party.find((u) => u.id === catId)!.name} takes off ${name}.`,
    );
  });
}
