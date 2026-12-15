import type { Translate } from "./i18n";
import {
  BASE_CRIT_CHANCE,
  MISS_CHANCE,
  evadeChance,
  ROOM_HEAL,
} from "./progression";
import {
  DIFFICULTY_GOLD,
  ENEMY_TRAITS,
  PATH_GOLD,
  RAISE_HP,
  SKILL_PRICE,
  TRINKET_DROP_CHANCE,
  TRINKET_DROP_GOLD,
} from "./game";
import { DEFEAT_GOLD_PCT, EXPEDITION_REWARD, roomReward } from "./expeditions";

const NIGHTMARE_PHASE_PCT = Math.round(
  ENEMY_TRAITS["The Hollow King"]!.nightmarePhaseAt! * 100,
);

/** The Field Guide's frequently asked questions, as [question, answer] pairs. */
export function buildEntries(t: Translate): [string, string][] {
  return [
    [
      t("How do turns and AP work?"),
      t(
        "All living cats and monsters act in initiative order. Your team normally shares 6 AP each round: AP belong to the whole party, not to one cat, and any cat can spend them on its turn. The turn button says Pass to the next cat in the order; on the last cat it says End turn and the enemies act. Each cat can use each 1 AP skill at most 3 times and each 2 AP skill at most twice during its own turn. Some skills have stricter limits, shown on the button. End turn leaves AP for later cats. Moonwell adds 2 AP to the current round only.",
      ),
    ],
    [
      t("What do the special skills do?"),
      t(
        "Miso's taunt costs 2 AP, once per turn: enemy damaging attacks still pending in the round, and those chosen when a round starts while it is active, target Miso; he gains a shield and the effect lasts until the start of his next turn. Curses and support spells are not redirected. Miso's Shield wall (bought at camp) costs 2 AP, once per turn: every living ally gains a 4 shield that never lowers a stronger one. His Counter stance (bought at camp) costs 1 AP, once per turn: until his next turn, each attack that damages him returns 4 damage to the attacker. Luna's Mirage costs 3 AP, once per turn, cooldown 1: an announced attack of one enemy lands on another enemy (not against a blow to the whole team). Her Moonwell (bought at camp) costs 1 AP, once per room, and grants 2 AP in the current round only. Her Lunar mark (bought at camp) costs 1 AP: one enemy takes 3 more damage per hit until the round ends. Mei's Circle of renewal (bought at camp) costs 3 AP and heals all living allies; her Bramble ward (bought at camp) costs 2 AP: the ally recovers 4 HP at the start of each of its next 2 turns and returns 3 damage to attackers meanwhile; her Return to the hearth costs 3 AP and revives one fallen ally at 60% of maximum HP (rounded up); click a fallen cat before reviving. Pursian has a 2 AP attack that ignores armor and shields; his bought skills are Finisher (2 AP, 18 damage to an enemy below 40% HP) and Smoke bomb (2 AP, cooldown 2: the next attack against an ally misses). Tuntun has a 3 AP attack against every living enemy. His bought Scorch (2 AP) burns an enemy for 6 at the start of each of its next 2 turns, and War roar (2 AP) makes every enemy deal 3 less damage until the round ends. The Companions section lists every skill with its limits and cooldowns.",
      ),
    ],
    [
      t("How do cooldowns work?"),
      t(
        "Some skills rest after use. A two-turn cooldown means: use it on turn N, it is unavailable on N+1 and N+2, and ready on N+3. Mei's revival has two turns; Tuntun's Flame paw, Sweeping embers and War roar have one. Each attack has its own cooldown, so another ready skill can still be used. Cooldowns count only that cat's own turn starts, never other characters' End turn clicks, and reset when entering a new room. Invalid casts do not start cooldowns or spend AP.",
      ),
    ],
    [
      t("How do Guard, Inspired and other timed effects work?"),
      t(
        "Timed effects count only the affected unit’s own turns, not End turn clicks by other units. Guard and reflection count down when its turn starts; Inspired and curses count down when its turn ends, so they work during that turn. A 3-turn Guard drops to 2 when the protected cat begins its next turn, to 1 at the turn after, and expires at the beginning of the third turn. Guard can also be depleted by damage. Taunt ends when Miso’s next turn begins or he is no longer alive. Inspired and shields do not stack: a target with a full-duration effect cannot receive it again; you may refresh a shield once its next turn begins, and Inspired once its turn ends. Refreshing Guard or Inspired sets both the amount and the duration of the new cast, minus any curse still on the receiver. A weaker shield from another source, such as Stand behind me, never lowers a stronger one. Inspired’s bonus (normally +2) raises damage, healing and Guard for every class, but not AP generation, taunt or another Inspired. Hover or keyboard-focus an effect icon above a character to see its rules and remaining turns.",
      ),
    ],
    [
      t("How do enemies choose who to attack?"),
      t(
        "When each round starts, every enemy declares what it will do and to whom: attacks and curses pick a living cat, support picks an ally. An enemy that has acted shows no target until the next round. If the chosen cat falls first, the enemy picks another on its turn; if the chosen ally falls, the help is lost. Taunt moves the attacks still pending to Miso, never curses, and targets already chosen stay when it ends. Hover or focus an enemy to see its thread and a note with its action, or a cat to see who is after it; the Threats button shows them all. A Bone caller announces a round ahead that it will raise a fallen enemy; the thread points at that enemy. It does so once per room and the enemy returns with {hp} HP, so defeat the caller first or finish the raised enemy again.",
        { hp: RAISE_HP },
      ),
    ],
    [
      t("How does the Grave charger's heavy blow work?"),
      t(
        "The Grave charger winds up for a round, with a thread and a note naming the cat it has marked, and deals no damage then. The next round it brings down a heavy blow on that cat for double its attack. Taunt does not move the blow. Defeat the Grave charger before it acts, or shield the marked cat, to answer it. If the marked cat has fallen, the blow picks another cat. After the blow it attacks normally for a round, then winds up again.",
      ),
    ],
    [
      t("How do curses work?"),
      t(
        "Some enemies reduce a cat's damage, healing or protection output by 1 or 2 for two turns of that cat. Output cannot go below zero. A cursed cat also receives that much less healing, shielding and Inspired. Reapplying a curse refreshes its duration without adding together penalties. Healing purr and Circle of renewal also lift a curse from whoever they heal, even at full HP. Unit labels and Field Notes report the amount and duration.",
      ),
    ],
    [
      t("What does The Hollow King do at half HP?"),
      t(
        "At half HP or below, The Hollow King begins a second phase, announced once in Field Notes. From then on it alternates a curse with a blow that hits every living cat ({blow} damage each). The curse round warns that the blow comes next round, so spend that round to heal or raise Guard. Armor and Guard reduce each hit of the blow as usual. On Nightmare this phase begins at {pct}% HP instead.",
        {
          pct: NIGHTMARE_PHASE_PCT,
          blow: ENEMY_TRAITS["The Hollow King"]!.blow!,
        },
      ),
    ],
    [
      t("How do critical hits, misses and evasion work?"),
      t(
        "Every hit and every heal, from cats and from enemies, has a {base}% chance to be critical and deal 50% more damage or healing (rounded up). Attack and healing bonuses do not change it; only the Lucky whisker Relic raises it for your cats. Every hit also has a {miss}% chance to miss, and fast units can evade: 1% for each point of initiative above 12, at most {max}% (for example Pursian with 20 initiative evades 8% of hits). A miss or an evasion deals no damage and its skill still costs AP; healing, shields and blessings never miss. Area attacks and Dagger line roll separately for each target. CRITICAL!, MISS! and EVADED! show over the target and are written in Field Notes.",
        { base: BASE_CRIT_CHANCE, miss: MISS_CHANCE, max: evadeChance(99) },
      ),
    ],
    [
      t("How do I choose a companion's skills?"),
      t(
        "Every companion has a basic attack that is always carried and a pool of skills. Two of the pool are free and the rest cost {price} gold each in the camp. Before a Run, pick two skills per companion: choose an owned skill and the one it replaces. Only the basic attack and the two equipped skills appear in the Run. Your choices are saved.",
        { price: SKILL_PRICE },
      ),
    ],
    [
      t("What are Relics?"),
      t(
        "A Relic is a bonus that lasts one expedition. Before each of the three rooms you are offered three and must pick one. Some belong to one companion or skill and only appear when that cat is in the party or that skill is equipped, and some take something in exchange.",
      ),
    ],
    [
      t("What are the normal and dangerous paths?"),
      t(
        "Before the first and the second room you choose a path, and each one shows its enemies and reward before you pick. The normal path has the usual enemies and no extra reward. The dangerous path swaps one enemy for a harder one (a Grave charger in the first room, a Bone caller in the second) and promises a reward that was drawn for you: {gold} extra gold when the room is cleared, or a full heal for your living cats (fallen cats still rise at 25% HP). The bonus gold is lost if you are defeated. The last room is always the boss. Retreating or reloading never changes the paths or rewards you are shown.",
        { gold: PATH_GOLD },
      ),
    ],
    [
      t("How do the difficulties work?"),
      t(
        "Before a run you choose Normal, Hard or Nightmare. Only Normal is open at first; winning a run on one difficulty opens the next. Normal uses the base enemies. Hard also swaps in compositions that combine, such as a Grave charger beside a Bone caller, and its support enemies act more often. Nightmare is Hard plus one more enemy in the first and second rooms, and The Hollow King changes phase at {pct}% HP. The gold of every room is multiplied: x{hard} on Hard and x{nightmare} on Nightmare, rounded down; the bonus gold of a dangerous path is not multiplied. A defeat pays {share}% of the multiplied gold of the rooms you cleared. The camp shows each difficulty's multiplier, and the local run record keeps the difficulty, skills, paths and rounds of every run.",
        {
          pct: NIGHTMARE_PHASE_PCT,
          hard: DIFFICULTY_GOLD.hard,
          nightmare: DIFFICULTY_GOLD.nightmare,
          share: DEFEAT_GOLD_PCT,
        },
      ),
    ],
    [
      t("How do I equip or remove a trinket?"),
      t(
        "Pick a Trinket in the Bag under the companions, then choose who wears it. Take off removes it and it stays in the Bag. Each Trinket can be worn by only one cat at a time. Trinkets are found at random: each room before the boss has a {pct}% chance to drop one you do not own, and the boss always drops one. Once you own them all, a drop gives {gold} gold instead.",
        { pct: TRINKET_DROP_CHANCE, gold: TRINKET_DROP_GOLD },
      ),
    ],
    [
      t("When do I receive loot, and what applies after a room?"),
      t(
        "Room rewards are provisional, carried loot. Clearing a room DOES NOT add its gold or items to your permanent lobby inventory. Room 1 adds {g1} gold, room 2 adds {g2} gold, and the boss adds {g3} gold to the expedition's carried total. To keep the loot, defeat the final boss: the full {gt} gold and discovered items are banked the moment it falls. A defeat pays only {share}% of the room gold of the rooms you cleared, rounded down, and no items. Retreat or reloading during a run pays nothing; previously banked progress is preserved. Separately, clearing either of the first two rooms immediately restores {pct}% of maximum HP (at least {flat}) to each surviving cat, revives fallen cats at 25% maximum HP (rounded up, minimum 1 HP) and grants +1 damage to all cat attacks for the rest of the run, stacking to +2 after room 2. Defeating the final boss fully heals and revives the whole party.",
        {
          g1: roomReward(0).gold,
          g2: roomReward(1).gold,
          g3: roomReward(2).gold,
          gt: EXPEDITION_REWARD.gold,
          share: DEFEAT_GOLD_PCT,
          pct: ROOM_HEAL.percent,
          flat: ROOM_HEAL.flat,
        },
      ),
    ],
  ];
}
