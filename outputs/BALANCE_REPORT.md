# Balance report

Measured with `src/sim.ts` (two bots, all ten teams, seeded) and checked by `src/balance.test.ts`.
Reproduce a sweep (results go to a file; vitest hides console output). `SIM_CONFIGS` is `difficulty:path:loadout`, with path `none`, `normal`, `dangerous` or `mixed` (dangerous only in Room 2) and loadout `free` (starting pair), `bought` (the two bought skills) or `mixed` (basic-slot free skill plus one bought):

```
BALANCE_REPORT=1 SIM_OUT=report.txt SIM_SEEDS=30 SIM_BOT=casual \
  SIM_CONFIGS=normal:none:free,hard:dangerous:free,nightmare:none:mixed \
  pnpm exec vitest run src/sim.test.ts -t "rounds per room"
```

Regenerate the current numbers with one command, `pnpm balance`: it writes `BALANCE_RESULTS.md` (win rate, rounds per Room, weakest and strongest trio, idle-turn rate per Companion; Normal, Hard and Nightmare). Sections below keep the names "medium" and "optimal" they were measured under.

## Bots

- **Casual** (called medium before ticket 24): attentive casual player. Revives, heals below 60% HP, shields the cat the strongest enemy has marked, blesses, then spends AP on the best damage per AP. Target: **75-85%** wins.
- **Tryhard** (called optimal before ticket 24): beam search over the rest of each round using the deterministic engine (crits off). Target: **92-97%**.
- `playerAfter(wins, team)` builds a typical save: after the first victory the team wears Trinkets. Before December 2026 it also spent gold on training and the Hearth; the sections below that mention ranks, Hearth, mastery, XP or Ascension describe removed rules.

## Trio spread (#45, December 2026)

Casual bot, Normal, free skills, 30 seeds. Before: 87% overall, Luna trios 100%, Miso + Pursian + Mei 37%, Miso + Pursian + Tuntun 63%, Miso + Mei + Tuntun 70%. Cause: Mirage (disabling it dropped Luna trios to 3-73%; disabling Moon blessing changed nothing). Changes: Mirage costs 3 and has a 1-turn cooldown; Stand behind me's shield 5 to 8. After: 86% overall, every trio 60-97% (Miso + Pursian + Mei 60%, Miso + Luna + Pursian 73%, Miso + Luna + Mei, Luna + Pursian + Mei, Luna + Mei + Tuntun and Pursian + Mei + Tuntun 97%). Rounds per Room 3.1 / 4.7 / 7.3: the boss is longer than the old 6 target.

## Current: balance pass of ticket 17 (December 2026)

Setup: The Catacombs, luck off, starting save (no Trinkets), all ten trios. The simulator now plays equipped skills (the bot has a rule for each new skill), the path choice and all three difficulties. It measures HP **before** the room recovery: the old figure was read after the 33% recovery, so "Room 1 costs almost no HP" was a measurement artifact, not a balance fact (Room 1 ended at about 80% HP with the numbers it already had).

**Before** (medium bot, 20 seeds, free skills, no paths): Normal 85% win, 4.0 / 6.2 / 7.8 rounds per Room; Hard 81%; Nightmare 27%. Room 2 and the boss were too long and Hard was barely harder than Normal.

**After** (medium bot, 30 seeds, 10 trios; HP before recovery after Rooms 1 / 2):

| Setting                     | Win rate | Rounds per Room (1 / 2 / boss) | HP left after Rooms 1 / 2 |
| --------------------------- | -------- | ------------------------------ | ------------------------- |
| Normal, normal path         | 85%      | 4.0 / 4.8 / 5.9                | 80% / 52%                 |
| Normal, dangerous paths     | 82%      | 3.2 / 5.3 / 5.8                | 82% / 39%                 |
| Normal, dangerous in Room 2 | 79%      | 4.0 / 5.3 / 5.9                | 80% / 39%                 |
| Hard, normal path           | 61%      | 4.9 / 5.5 / 6.1                | 68% / 45%                 |
| Hard, dangerous paths       | 67%      | 4.6 / 5.7 / 6.1                | 70% / 35%                 |
| Nightmare, normal path      | 41%      | 6.6 / 6.3 / 5.9                | 38% / 48%                 |
| Nightmare, dangerous paths  | 31%      | 6.2 / 6.9 / 5.7                | 38% / 27%                 |

Per trio on Normal (normal path): 60-100%, weakest Luna + Pursian + Mei (60%) and Miso + Luna + Pursian (70%), strongest the trios with Tuntun and Mei.

**Optimal bot** (beam search, 2 seeds, 10 trios, free skills): 100% on Normal, Hard and Nightmare on the normal path and on Normal and Hard dangerous paths, in about 3.2 / 3.5 / 4.3 rounds on Normal. Nightmare on dangerous paths: 85% (Miso + Pursian + Mei lost both seeds, Luna + Pursian + Mei one of two). Every trio can win with the starting skills; no Companion is required.

**Numbers changed** (HP / initiative / power unless noted):

| What                                   | Before   | After    |
| -------------------------------------- | -------- | -------- |
| Bone sentry                            | 49/13/10 | 36/13/12 |
| Grave charger (Room 2 and dangerous)   | 48/10/8  | 34/10/10 |
| Spore imp                              | 41/9/9   | 32/9/11  |
| The Hollow King                        | 92/11/11 | 64/11/23 |
| Royal wisp                             | 37/17/9  | 32/17/13 |
| Bone caller (boss, dangerous Room 2)   | 46/8/10  | 36/8/14  |
| Bone caller (Hard swap, Rooms 1 and 2) | 46/8/10  | 36/8/20  |
| Hollow King second-phase blow, per cat | 14       | 16       |

Unchanged on purpose: Room 1 (Crypt rat, Moss slime and the Nightmare extras), Bone caller raise (once per Room, 12 HP), phase thresholds, the Hard support cycles, skill numbers, path rewards. The pattern: fights were too long, so HP went down to meet the 3-5 / 6 round targets, and power went up so Normal stays near 85% and Hard separates from it.

**Targets still missed or only partly met**

- Hard and Nightmare Rooms are longer than the Normal target (Hard Room 2 5.5, Hard boss 6.1, Nightmare Rooms 1-2 about 6.5): the target is only enforced on Normal; Nightmare has four or five enemies per Room.
- The medium bot plays the bought skills badly (22% on Normal with both bought skills, 44% with one of each, against 85% with the starting pair), while the optimal bot wins 95-100% on Normal with them. That gap is the bot, not necessarily the skills: the rules for Shield wall, Counter stance, Mirage, Lunar mark, Scorch, War roar, Smoke bomb and Bramble ward are simple triggers. Nightmare with both bought skills and perfect play: 50% (trios with no damage skill, such as Miso + Luna + Mei with Shield wall, Counter stance, Lunar mark, Moonwell, Circle of renewal and Bramble ward).
- Nightmare is far below the 75-85% band on purpose (41% medium, 100% optimal); whether that is the right difficulty needs players.
- Critical hits, misses, evasion, Relics and Trinkets are not simulated.

**What only playing can check:** run length in minutes (a Run is about 15 rounds plus planning); whether fights are fun and the decisions (paths, skills, Taunt, Mirage) are interesting; the first-Run win rate of real players (the medium bot says 85% on Normal, a human with no knowledge of the Companions will be lower); whether Hard and Nightmare feel fair rather than only harder; the value of the bought skills for a human choosing a pair; whether the dangerous reward (+30 gold or a full heal) pays for its risk, since dangerous paths barely lower the win rate here but cost HP; and how a Run feels with Relics.

## Before the pass: no numeric progression (1 December 2026)

Training, the Hearth, mastery and XP were removed and every skill is available from the start. No balance value changed. Medium bot, 20 seeds, 10 teams, luck off. These figures were taken with a bot that equipped the free pair only and read HP after the recovery (see above).

| Stage (wins) | Win rate | Rounds per Run | HP left after rooms 1 / 2 |
| ------------ | -------- | -------------- | ------------------------- |
| 0            | 99%      | 15.2           | 98% / 81%                 |
| 1            | 100%     | 15.6           | 98% / 85%                 |

## Before (initial balance)

| Stage (wins) | Tier | Medium win rate | Notes                                                   |
| ------------ | ---- | --------------- | ------------------------------------------------------- |
| 0            | 0    | 100%            | trivial, 14 rounds, almost no deaths                    |
| 1-3          | 1-3  | 99-100%         | trivial                                                 |
| 3            | 5    | 55%             | cliff: tier 5 added a reinforcement to every room       |
| 6            | 10   | 26%             | second reinforcement; difficulty grew faster than power |
| 12           | 12   | 72%             | teams without a healer 0-15%                            |

Optimal bot: 100% everywhere with about 96% HP left, so the game had no pressure at all. All losses happened in the boss room.

## Findings

1. Difficulty counted wins, gold spent and mastery: it double-counted power and rose about 2-3 tiers per victory while the player grew slower, producing the cliff and hard-stuck runs.
2. Tier 0-4 enemies were too weak, tier 5+ reinforcements were a discrete +33% enemy count.
3. The boss room was the only real check (every loss), while rooms 1-2 cost under 10% HP.
4. Team strength varied from 0% to 100%: the healer and Luna's AP skill carried; Miso was the weakest cat.
5. Room recovery (flat 8 HP) was the single biggest lever for teams without sustain.

## Changes

- **Difficulty follows Power**, the permanent power bought: ranks of the three best cats + Hearth + mastery level. One tier per 3 Power, up to tier 14 (full power). Wins, gold and losing never change it. Constants in `DIFFICULTY_TUNING`.
- Per tier: +12% HP (was 8%), +1 power every 2 tiers (was 4), +1 initiative every 4. One reinforcement per room from tier 10 (was two, from 5 and 10), +1 armor from tier 8 (was 6 and 12).
- Enemy base stats raised, rooms 1-2 more than the boss (Crypt rat 31/8, Moss slime 38/8, Bone sentry 43/9, Cave bat 31/8, Spore imp 36/8, Hollow King 80/10, Royal wisp 32/8, Bone squire 40/9; HP/power).
- Room recovery: 33% of max HP (at least 8), was a flat 8.
- Rewards 40/60/80 gold (180 per win, was 90); XP unchanged. Training pays back about twice as fast, matching the faster tier curve.
- Cats: Miso HP 40 (35), Valiant slash 5 (4), Nine lives 8 (6); Pursian HP 30 (27); Tuntun HP 35 (32).

## After

| Stage (wins) | Tier  | Medium win rate      |
| ------------ | ----- | -------------------- |
| 0            | 0     | ~80% (teams 25-100%) |
| 1-5          | 2-7   | 80-95%               |
| 6-8          | 8-9   | 83-98%               |
| 10-12        | 11-12 | 86-91%               |

Average about 88%; optimal bot 100% at stages 0-12 (measured before the final cat and recovery adjustments, so it is a lower bound).

## Known gaps (not tuned further)

- Teams without a healer and without Luna (for example Miso + Pursian + Tuntun) still win only about 25-70% of first descents.
- The optimal bot is above its 92-97% target (100%): the game is fully winnable with perfect play, but there is little margin at the top. Raising enemy HP and power by about 10% at high tiers is the first lever if the endgame feels easy.
- The Hearth is capped by `playerAfter` at half the training rank, so endgame stages are modelled with Hearth 4.
- Critical hits were off in every measurement (10% base in the real game adds variance but no average change).

## Round 2: sustain without a healer (lifesteal, 3-turn Guard, Miso's shield)

Changes: Tuntun's Flame paw and Sweeping embers heal the caster for 30% of the HP damage they deal; Pursian's Dagger line 15% (per target, rounded up, only damage that reaches HP, critical hits do not raise it). Nine lives lasts 3 turns (was 2). Stand behind me also gives Miso a 5 point shield for 3 turns. Enemy HP per tier 13% (was 12%).

Medium bot, 16 seeds, 10 teams, stages 0 / 3 / 6 / 10:

| Setup                      | Overall win rate                   | Weakest teams (average)                                       |
| -------------------------- | ---------------------------------- | ------------------------------------------------------------- |
| Before round 2             | about 88%                          | Miso + Pursian + Tuntun 37-69%, Pursian + Clover + Tuntun 68% |
| Round 2 at 12% HP per tier | 85 / 95 / 96 / 99% (too easy)      | all teams 85% or more                                         |
| 17%                        | 85 / 88 / 86 / 59% (too hard late) | Miso + Pursian + Tuntun 50%                                   |
| 14.5%                      | 85 / 81 / 87 / 63%                 | Miso + Pursian + Tuntun 53%                                   |
| **13% (kept)**             | **85 / 89 / 96 / 86%**             | Miso + Pursian + Tuntun 77%, Miso + Pursian + Clover 80%      |

Per-team averages now range 77-99% (Luna teams 85-99%, Miso + Clover + Tuntun 99%). Lifesteal lifted the healer-less teams without making them better than the healer teams. Remaining gap: at tier 11+ Miso + Pursian + Clover and Miso + Pursian + Tuntun fall to about 38%. Not tuned further.

## Expeditions and Rank caps

Each Expedition is tuned for a party at its own Rank cap (`playerAtCap` in `src/sim.ts`): training and Hearth at the cap, mastery at its cap, all trinkets, the three reference teams (Miso + Luna + Clover, Luna + Pursian + Clover, Miso + Pursian + Tuntun), 16 seeds, medium bot. Cap Power is 20, 31 and 42.

| Party at the cap of | Plays         | Ascension | Win rate | Per team    |
| ------------------- | ------------- | --------- | -------- | ----------- |
| The Catacombs       | The Catacombs | 6         | 100%     | 100/100/100 |
| Moss Warrens        | Moss Warrens  | 10        | 58%      | 94/81/0     |
| Bone Vault          | Bone Vault    | 14        | 60%      | 100/81/0    |
| The Catacombs       | Moss Warrens  | 6         | 71%      | 100/100/13  |
| Moss Warrens        | Bone Vault    | 10        | 52%      | 56/100/0    |

Enemy stats of the two new Expeditions were tuned by scaling their base teams until the capped rows landed between 50% and 70% (tested in `src/balance.test.ts`). The Ascension formula was not touched.

**Known gap:** the target "under 30% with the previous cap" is not met. Ascension follows Power, so a party at the previous cap meets proportionally weaker enemies; going up a cap also crosses the tier 10 reinforcement and costs as much as it gives. The Rank cap, not enemy strength, is what stops farming The Catacombs to the maximum. The team without a healer (Miso + Pursian + Tuntun) loses almost every Moss Warrens boss fight and Bone Vault run.

## Round 3: audit of 24 November 2026

Full findings in `docs/AUDIT.md`. Measured with luck on (crits, misses, evasion), 12 seeds, 10 teams, and a width-3 planner as the competent player (`optimalPlan(run, 3)`).

**What changed** (data only): Nine lives 1 AP; Dagger line 1 AP, power 5, lifesteal 30%; Pursian HP 40, Mei 36, Luna 30, Tuntun 42 (initiative 12); Flame paw power 24 with a 1-turn cooldown; Sweeping embers power 8; Healing purr and Circle of renewal lift curses; every enemy +15% HP and +1 power, Bone Vault +10% HP more.

**Why:** with luck off, the same bot lost 0-13% with Pursian teams without Luna (sd 39 points between teams). That was mostly the luck setting and the greedy bot. With luck on the spread is already small, so the goals became relevance (turns without action per cat) and difficulty.

| Setting (competent bot, luck on) | Win  | Spread between teams |
| -------------------------------- | ---- | -------------------- |
| Catacombs first descent          | 100% | 0                    |
| Catacombs at cap                 | 100% | 0                    |
| Moss Warrens at cap              | 100% | 0                    |
| Bone Vault at cap                | 100% | 0                    |

Turns without action (percent of turns, same bot): Miso 36-56, Luna 5-9, Pursian 4-10, Mei 49-84, Tuntun 27-42. Mei is still high: heals are rarely needed.

**Dropped idea:** carrying unspent AP into the next round (bank of 3). With a width-24 planner, fights took 13% longer (26.6 to 30.1 rounds at the Warrens cap) and the idle turns of Tuntun rose from 26% to 69%.

**Rounds per room** (win-only means, crits on, 3 teams x 12 seeds, Catacombs enemies): fresh party Ascension 0 competent bot 3.3 / 5.2 / 6.9 (21 / 34 / 45% of rounds); capped party Ascension 10 5.2 / 7.4 / 9.7 (23 / 33 / 43%); Ascension 15 (formula beyond the current max tier 14) 6.4 / 9.3 / 12.5, 22% wins.

**Open:** the bots win almost everything, so absolute difficulty needs human play. The greedy bot with luck off still passes the capped-party targets in `src/balance.test.ts`.
