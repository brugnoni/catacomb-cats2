import { ACHIEVEMENTS } from "./achievements";
import { POISON_DAMAGE, POISON_TURNS } from "./progression";
import type { Translate } from "./i18n";
import {
  BASE_CRIT_CHANCE,
  MISS_CHANCE,
  evadeChance,
  ROOM_HEAL,
  REST_HEAL,
  REST_RAISE,
} from "./progression";
import {
  BOONS,
  CURSES,
  DIFFICULTY_FISHBONES,
  ELITE_GEAR_WEIGHTS,
  ENEMY_TRAITS,
  ENERGY_PER_TURN,
  FIGHT_GEAR_CHANCE,
  GEAR,
  GEAR_IDS,
  GEAR_PRICE,
  GEAR_SLOTS,
  RELICS,
  RELIC_UNLOCK_PRICE,
  REROLL_START,
  REROLL_STEP,
  SERVICE_PRICE,
  SKILL_PRICE,
  SKIN_PRICE,
  SKINS,
  TREASURE_MYTHIC_CHANCE,
  VENDOR_HEAL_PERCENT,
  VENDOR_PRICE,
} from "./game";
import {
  DEFEAT_FISHBONES_PCT,
  ELITE_FISHBONES,
  ELITE_GOLD,
  EXPEDITIONS,
  expeditionById,
  ROOM_GOLD,
  roomReward,
} from "./expeditions";

const NIGHTMARE_PHASE_PCT = Math.round(
  ENEMY_TRAITS["The Hollow King"]!.nightmarePhaseAt! * 100,
);
const gearCount = (rarity: string) =>
  GEAR_IDS.filter((id) => GEAR[id]!.rarity === rarity).length;
const stopShare = (kind: string) => {
  const stops = EXPEDITIONS[0]!.stops;
  const total = stops.reduce((sum, s) => sum + s.weight, 0);
  return Math.round(
    ((stops.find((s) => s.kind === kind)?.weight ?? 0) / total) * 100,
  );
};
const WARRENS = expeditionById("warrens");
const VAULT = expeditionById("vault");
const HALL = expeditionById("hall");

/** The Field Guide's entries, as [question, answer] pairs. Every number comes from game data. */
export function buildEntries(t: Translate): [string, string][] {
  return [
    [
      t("How do energy and turns work?"),
      t(
        "All living cats and enemies act in initiative order. Each cat has {energy} energy, refilled when its own turn begins and lost when it ends; there is no shared pool. Skills cost 1 to 3 energy, a 1 energy skill can be used up to three times a turn and a 2 energy skill twice, and some have tighter limits or cooldowns shown on the button. When a cat has no energy or no usable skill its turn ends by itself. Before the round, every enemy shows with a thread whom it will hit; hover or focus it to read the note.",
        { energy: ENERGY_PER_TURN },
      ),
    ],
    [
      t("What are Boons?"),
      t(
        "A Boon upgrades one skill a cat has equipped for the rest of the Run, in Common, Rare or Epic rarity. There are {n} in all, {m} per cat. You pick one of three after a won fight that is not the boss, after an Elite, and when you Study at a Campfire; some Events and the Vendor sell or grant one too. Offers only hold Boons for skills you carry.",
        {
          n: Object.keys(BOONS).length,
          m: Object.keys(BOONS).length / 5,
        },
      ),
    ],
    [
      t("What are the map and Stops?"),
      t(
        "Before the first and the second Room you choose one of two nodes, and the whole map is visible from the start: an Elite, or a Stop drawn by chance: Event {event}%, Vendor {vendor}%, Campfire {campfire}% and Treasure {treasure}%, never the same kind twice in a row. The last Room is always the boss. Retreating or reloading never changes the map or its offers.",
        {
          event: stopShare("event"),
          vendor: stopShare("vendor"),
          campfire: stopShare("campfire"),
          treasure: stopShare("treasure"),
        },
      ),
    ],
    [
      t("What is an Elite?"),
      t(
        "An Elite swaps one enemy for a harder one (a Grave charger in the first Room, a Bone caller in the second). Win and you pick a Boon, then a Relic; it always drops one Gear (Rare {rare}%, Mythic {mythic}%), and pays {gold} extra gold and {fish} extra Fishbones, kept even on defeat. The Grave charger winds up a round before a heavy blow on a marked cat; a Bone caller announces that it will raise a fallen enemy.",
        {
          rare: ELITE_GEAR_WEIGHTS.rare,
          mythic: ELITE_GEAR_WEIGHTS.mythic,
          gold: ELITE_GOLD,
          fish: ELITE_FISHBONES,
        },
      ),
    ],
    [
      t("What does a Campfire do?"),
      t(
        "At a Campfire you either Rest or Study. Rest heals every living cat {heal}% of its maximum HP and raises fallen cats at {raise}%. Study offers a new Boon, one of three. Separately, winning a Room heals survivors {pct}% of maximum HP (at least {flat}).",
        {
          heal: REST_HEAL,
          raise: REST_RAISE,
          pct: ROOM_HEAL.percent,
          flat: ROOM_HEAL.flat,
        },
      ),
    ],
    [
      t("What happens at an Event?"),
      t(
        "An Event tells a short story and offers two or three choices. A choice is fixed or a roll with the odds shown first. Outcomes can heal or hurt the party, give a Boon or a Relic, add or take gold, give Fishbones (never take them), start an extra fight, or add a Curse. Each Event appears once per Run until all {n} have been met.",
        { n: EXPEDITIONS[0]!.events?.length ?? 0 },
      ),
    ],
    [
      t("How does Gear work?"),
      t(
        "Gear lasts for one Run: {total} pieces ({common} Common, {rare} Rare, {mythic} Mythic). Each cat has {slots} slots and any Gear fits any slot; the screen only hints who it suits best. A won normal fight drops one {chance}% of the time, a Treasure adds a Rare one (Mythic {tm}%), and a won Elite always drops one. Found Gear goes into the Run bag; equip or take it off from the map screen between fights. A piece is worn by one cat at a time and never drops twice in a Run. Some pieces start locked until you unlock them in the camp; {warrens} drop only in Moss Warrens and {vault} only in Bone Vault.",
        {
          total: GEAR_IDS.length,
          common: gearCount("common"),
          rare: gearCount("rare"),
          mythic: gearCount("mythic"),
          slots: GEAR_SLOTS,
          chance: FIGHT_GEAR_CHANCE,
          tm: TREASURE_MYTHIC_CHANCE,
          warrens: GEAR_IDS.filter((id) => GEAR[id]!.expedition === "warrens")
            .length,
          vault: GEAR_IDS.filter((id) => GEAR[id]!.expedition === "vault")
            .length,
        },
      ),
    ],
    [
      t("How does the Vendor work?"),
      t(
        "A Vendor sells gold-priced stock of five slots, the same after a reload: Gear Common {c} or Rare {r}, Gear Rare or Mythic {r} or {m}, a Relic {relic}, a Boon {boon} and a heal for everyone ({heal}% of maximum HP) for {healPrice}. One reroll per visit costs {start} gold and {step} more each use. There is no selling.",
        {
          c: GEAR_PRICE.common,
          r: GEAR_PRICE.rare,
          m: GEAR_PRICE.mythic,
          relic: VENDOR_PRICE.relic,
          boon: VENDOR_PRICE.boon,
          heal: VENDOR_HEAL_PERCENT,
          healPrice: VENDOR_PRICE.heal,
          start: REROLL_START,
          step: REROLL_STEP,
        },
      ),
    ],
    [
      t("What is the difference between gold and Fishbones?"),
      t(
        "Gold is earned and spent inside one Run, at Vendors, and is lost when the Run ends: Room 1 pays {g1}, Room 2 {g2}, the boss none. Fishbones are permanent. Rooms pay {f1}, {f2} and {f3} on Normal; bank them by winning, or {share}% of the cleared Rooms on defeat. Retreat or reload pays nothing. Spend Fishbones in the camp on skills ({skill}), Gear, Relics, services and Skins.",
        {
          g1: ROOM_GOLD[0],
          g2: ROOM_GOLD[1],
          f1: roomReward(0).fishbones,
          f2: roomReward(1).fishbones,
          f3: roomReward(2).fishbones,
          share: DEFEAT_FISHBONES_PCT,
          skill: SKILL_PRICE,
        },
      ),
    ],
    [
      t("What are Relics?"),
      t(
        "A Relic is a bonus that lasts one Run; there are {n}, some with a drawback or tied to one cat. You pick one of three at the start, after an Elite and at a Treasure; Events and the Vendor can offer one too. Locked Relics join the pool when you unlock them in the camp for {price} Fishbones each. Fortune reading ({fortune} Fishbones) lets you reroll the starting offer once per Run.",
        {
          n: Object.keys(RELICS).length,
          price: RELIC_UNLOCK_PRICE,
          fortune: SERVICE_PRICE.fortune,
        },
      ),
    ],
    [
      t("What are Curses?"),
      t(
        "A Curse is a penalty some Events add for the rest of the Run: {list}. Separately, some enemies lower a cat's damage, healing or protection for two of its turns; healing from Healing purr or Circle of renewal lifts that curse.",
        {
          list: Object.entries(CURSES)
            .map(([name, { text }]) => `${t(name)}: ${t(text)}`)
            .join(" "),
        },
      ),
    ],
    [
      t("How do the difficulties work?"),
      t(
        "Before a Run you choose Normal, Hard or Nightmare; winning on one opens the next. Hard also swaps in tougher enemy compositions and Nightmare adds one more enemy in two Rooms (the first two in The Catacombs, the last two in Moss Warrens and in Bone Vault), and The Hollow King changes phase at {pct}% HP. Room Fishbones and Room gold are multiplied by x{hard} on Hard and x{nightmare} on Nightmare, rounded down.",
        {
          pct: NIGHTMARE_PHASE_PCT,
          hard: DIFFICULTY_FISHBONES.hard,
          nightmare: DIFFICULTY_FISHBONES.nightmare,
        },
      ),
    ],
    [
      t("What are Skins?"),
      t(
        "Skins change how a cat looks: {skins} are available at {skin} Fishbones each. They are only cosmetic. Finishing The Final Hall once also gives every cat a free Gilded Skin. The Packed satchel ({satchel} Fishbones) starts every Run with one Common Gear you own.",
        {
          skins: Object.keys(SKINS).length,
          skin: SKIN_PRICE,
          satchel: SERVICE_PRICE.satchel,
        },
      ),
    ],
    [
      t("How do critical hits, misses and evasion work?"),
      t(
        "Every hit and every heal has a {base}% chance to be critical and deal 50% more (rounded up). Every hit also has a {miss}% chance to miss, and fast units evade 1% for each point of initiative above 12, at most {max}%. A miss or an evasion deals no damage and its skill still costs energy; healing and shields never miss. CRITICAL!, MISS! and EVADED! show over the target and in Field Notes.",
        { base: BASE_CRIT_CHANCE, miss: MISS_CHANCE, max: evadeChance(99) },
      ),
    ],
    [
      t("What are Achievements, and how do I change the sound?"),
      t(
        "The camp lists {n} Achievements with your progress on each; a locked one shows what it asks for. They count the Runs you already played. The Sound button in the top bar sets the effects volume, the music volume and a mute; effects start at 50% and music starts off.",
        { n: ACHIEVEMENTS.length },
      ),
    ],
    [
      t("What is new in Moss Warrens?"),
      t(
        "Moss Warrens opens after {wins} wins in The Catacombs; choose it in the camp beside the Difficulty, and the choice is kept. Its Rooms pay x{mult} Fishbones. There the Spore imp poisons a cat: {dmg} damage at the start of each of its next {turns} turns, straight to HP past armor and Guard. Poisoning again renews it, never stacks, and it ends with the Room. The boss, a Royal wisp, calls a Moss slime once when it drops to {pct}% HP. The Warrens have their own {events} Events, {gear} Gear pieces found nowhere else, and {ach} Achievements.",
        {
          wins: WARRENS.unlock!.wins,
          mult: WARRENS.rewardMultiplier,
          dmg: POISON_DAMAGE,
          turns: POISON_TURNS,
          pct: Math.round(
            ENEMY_TRAITS["Royal wisp"]!.summon!.warrens!.at * 100,
          ),
          events: WARRENS.events?.length ?? 0,
          gear: GEAR_IDS.filter((id) => GEAR[id]!.expedition === "warrens")
            .length,
          ach: ACHIEVEMENTS.filter((a) => a.id.startsWith("warrens-")).length,
        },
      ),
    ],
    [
      t("What is new in Bone Vault?"),
      t(
        "Bone Vault opens after {wins} wins in Moss Warrens; choose it in the camp beside the Difficulty. Its Rooms pay x{mult} Fishbones. There the Bone sentry declares Shatter Guard at a cat: it strips that cat's Guard first, then hits, so the Guard cannot absorb the blow (Taunt moves it like an attack). The boss, a Bone sentry, also Reassembles once when it drops to {pct}% HP with a fallen ally: every fallen ally rises at half HP, and the Room is won only when all stand fallen. The Vault has its own {events} Events, {gear} Gear pieces found nowhere else, and {ach} Achievements.",
        {
          wins: VAULT.unlock!.wins,
          mult: VAULT.rewardMultiplier,
          pct: Math.round(
            ENEMY_TRAITS["Bone sentry"]!.reassemble!.vault!.at * 100,
          ),
          events: VAULT.events?.length ?? 0,
          gear: GEAR_IDS.filter((id) => GEAR[id]!.expedition === "vault")
            .length,
          ach: ACHIEVEMENTS.filter((a) => a.id.startsWith("vault-")).length,
        },
      ),
    ],
    [
      t("What is new in The Final Hall?"),
      t(
        "The Final Hall opens after {wins} wins in Bone Vault; choose it in the camp beside the Difficulty. It has two Rooms: a warm-up fight, then the boss, Dr. Soggybottom, the Vacuum Vet. Its Rooms pay x{mult} Fishbones, and the map offers only an Elite or a Treasure before the boss. Dr. Soggybottom curses a cat, warns, then lands a Cold shower; once, at {pct}% HP, he calls a Rubber duck. The first win shows the ending and pays {end} Fishbones once, and finishing the Hall unlocks the Gilded Skin for every cat. The Hall has {ach} Achievements.",
        {
          wins: HALL.unlock!.wins,
          mult: HALL.rewardMultiplier,
          pct: Math.round(ENEMY_TRAITS["Dr. Soggybottom"]!.phaseAt! * 100),
          end: HALL.ending!.fishbones,
          ach: ACHIEVEMENTS.filter((a) => a.id.startsWith("hall-")).length,
        },
      ),
    ],
  ];
}
