import { FIGHT_RAISE, ROOM_HEAL } from "../progression";
import { traitsOf } from "./data";
import {
  ELITE_FISHBONES,
  expeditionById,
  roomGold,
  roomReward,
} from "../expeditions";
import { type Run } from "./model";
import { rollFightGear, rollGear } from "./gear";
import { rollBoons } from "./boons";
import { routeKind } from "./map";
import { rollOffer } from "./relics";
import { clearEffects } from "./state";
import { enterRoom } from "./actions";
import { roomEnemies } from "./units";

/** A won Elite always drops one Gear, a won normal fight 30% of the time; the boss and a Treasure room drop none here. */
function rollDrop(run: Run, boss: boolean) {
  delete run.drop;
  if (boss) return;
  const node = run.node;
  const treasure = node?.kind === "stop" && node.stop === "treasure";
  const item =
    node?.kind === "elite"
      ? rollGear(run)
      : treasure
        ? undefined
        : rollFightGear(run);
  if (!item) return;
  run.drop = item;
  run.gear.push(item);
  run.log.push(`Gear found: ${item}.`);
}

/** An Elite also pays a Relic offer once its Boon is settled. */
export function afterBoon(run: Run) {
  if (run.node?.kind !== "elite" || !run.useRelics) return;
  run.offer = rollOffer(run);
  if (!run.offer.length) return;
  run.relicSource = "elite";
  run.status = "relic";
}

/**
 * Ends the room when a side has fallen: marks defeat, or banks the room reward,
 * heals and revives the cats and moves to "reward" (or "victory" after the boss).
 * Returns true when the room is over.
 */
export function settleRoom(run: Run): boolean {
  // Before anything revives them; a revive mid-fight records it too (actions.ts).
  if (run.party.some((u) => u.hp <= 0)) run.fell = true;
  if (
    run.extra &&
    run.enemies.every((u) => u.hp <= 0) &&
    run.party.some((u) => u.hp > 0)
  ) {
    // The Event fight is won: no reward, the Room's own fight follows.
    delete run.extra;
    run.round = 1;
    run.uses = {};
    run.roomUses = {};
    delete run.tauntId;
    delete run.roar;
    run.enemies = roomEnemies(
      run.room,
      run.expedition,
      run.node?.kind === "elite",
      run.difficulty,
    );
    run.log.push("The extra fight is won. The Room's own fight begins.");
    enterRoom(run);
    return true;
  }
  const roomOver =
    run.party.every((u) => u.hp <= 0) || run.enemies.every((u) => u.hp <= 0);
  if (roomOver) {
    if (run.node) run.route.push(routeKind(run.node));
    run.rounds.push(run.round);
  }
  if (run.party.every((u) => u.hp <= 0)) {
    run.status = "defeat";
    run.log.push("Your expedition has fallen. Banked treasures remain.");
    return true;
  }
  if (run.enemies.every((u) => u.hp <= 0)) {
    const reward = roomReward(run.room, run.expedition, run.difficulty);
    const boss = run.room === expeditionById(run.expedition).rooms.length - 1;
    run.fishbones += reward.fishbones;
    if (run.node?.kind === "elite" && !boss) {
      run.fishbones += ELITE_FISHBONES;
      run.keptFishbones += ELITE_FISHBONES;
    }
    const gold = roomGold(
      run.room,
      run.node?.kind === "elite",
      run.difficulty,
      run.expedition,
    );
    run.gold += gold;
    run.status = boss ? "victory" : "reward";
    if (gold) run.log.push(`Room gold: +${gold}.`);
    run.log.push(
      `Room rewards: +${reward.fishbones} Fishbones. Spoils are banked when the boss is defeated.`,
    );
    rollDrop(run, boss);
    for (const c of run.party) {
      // Poison never outlives the Room.
      c.poison = c.poisonTurns = 0;
      if (run.status === "victory") {
        c.hp = c.maxHp;
        clearEffects(c);
        c.cooldowns = {};
        run.log.push(
          `${c.name} fully recovers after expedition victory (${c.hp}/${c.maxHp} HP).`,
        );
      } else if (c.hp <= 0) {
        c.hp = Math.max(1, Math.ceil((c.maxHp * FIGHT_RAISE) / 100));
        clearEffects(c);
        if (run.tauntId === c.id) delete run.tauntId;
        run.log.push(
          `${c.name} resurrects at 25% HP (${c.hp}/${c.maxHp}); no additional room recovery.`,
        );
      } else if (!boss) {
        const healed = Math.min(
          Math.max(
            ROOM_HEAL.flat,
            Math.ceil(
              (c.maxHp *
                (ROOM_HEAL.percent +
                  (run.relics.includes("Warm broth") ? 20 : 0))) /
                100,
            ),
          ),
          c.maxHp - c.hp,
        );
        c.hp += healed;
        run.log.push(`${c.name} recovers ${healed} HP (${c.hp}/${c.maxHp}).`);
      }
    }
    if (run.status === "victory") delete run.tauntId;
    if (!boss && run.useBoons) {
      run.boonOffer = rollBoons(run);
      if (run.boonOffer.length) run.status = "boon";
    }
    if (run.status === "reward") afterBoon(run);
    run.log.push(
      run.status === "victory"
        ? `${run.enemies.find((u) => traitsOf(u.name).boss)?.name ?? "The Hollow King"} is defeated!`
        : "Room cleared. Choose your next descent.",
    );
    return true;
  }
  return false;
}
