# Catacomb Cats: accepted decisions and behavior

Checked against the code on 2026-12-01. If a note here disagrees with the code, the code wins; fix the note. Working rules are in `CLAUDE.md`, the code layout in `docs/ARCHITECTURE.md`, vocabulary in `GLOSSARY.md`.

## The repository

`catacomb-cats2` is the MVP rebuild; the original `catacomb-cats` and its deployed game stay as they are. Storage keys start with `catacomb-cats2.` so both can share an origin; progress does not carry over by itself.

## The game

A party of cats explores a dungeon turn by turn, and brings the loot back to camp. The tone mixes a cosy shelter (**The Burrow**) with dark catacombs. Desktop browser game, English and Spanish. The generic dashboard look and cats drawn with CSS were explicitly rejected.

There are five cats and the player picks three: Miso (Vanguard), Luna (Mystic), Pursian (Scout), Mei (Healer) and Tuntun (Brawler). **Internal ids do not follow the visible names** (Mei is `clover`, Pursian is `pip`, Tuntun is `ember`); never rename them, since equipment, Skins and saves depend on them.

Flow: camp (choose a difficulty) → a starting Relic pick → three rooms (a Run map node choice before Rooms 1 and 2) → victory or defeat → camp. In The Catacombs the first room has two enemies, the second three, and the last The Hollow King with two companions.

## Combat rules to preserve

- One initiative queue with living cats and enemies. Each Companion has **3 energy**, refilled when its own turn begins and lost when it ends (`Unit.energy`, `ENERGY_PER_TURN`). There is no shared pool.
- A 1-energy skill can be used up to three times per own turn, a 2-energy skill up to twice. Costs are 1-3 energy. Some skills have tighter limits (Moon blessing: once per turn).
- At 0 energy (or with no affordable skill) the turn ends by itself; enemies act when their turn comes. The next Companion starts with its own 3 energy.
- **Auto pass:** a cat with energy but no usable skill ends its turn by itself (`canAct()`).
- Invalid attempts consume no energy, uses or cooldowns. The engine validates and the UI explains.
- Timed effects count only the **affected unit's own turns**, never per End turn click of others. Guard, reflection, Taunt and cooldowns advance when its turn **starts**; Inspired and curses count down when its turn **ends**, so they work during that turn (a cat that blesses itself spends one count on that same turn). Guard on Mei follows Mei's turns even when Miso casts it.
- **Guard** lasts 3 turns (`GUARD_TURNS`; Pocket lantern adds one to the shields its wearer casts). Shields never add. Casting Nine lives sets the amount and duration of the new cast, even if weaker; it is refused on a full-duration shield unless the new one is stronger. A side shield (Stand behind me, Shield stance, an enemy ward) never lowers a stronger one. A fully consumed shield can be applied again.
- **Inspired** (Moon blessing; internally `fury`, never shown as "Fury") improves damage, healing and Guard, not energy, taunt or another blessing. A recast sets both the amount and the duration of the new cast, minus any curse on the receiver. A full-duration effect blocks an accidental repeat.
- Single-target healing is refused on a full-HP cat; group healing when every living ally is full.
- **Curse** lowers the damage, healing and shields the cursed cat gives **and** the healing, shields and Inspired it receives (minimum 0). It lasts two of that cat's turns; a new one refreshes the duration and the stronger penalty stays, never added.
- **Mei lifts curses:** Healing purr and Circle of renewal clear the curse on whom they heal, and can be cast on a cursed ally at full HP.
- **Bramble ward** (`wardTurns`, plus `reflect` 3 for 2 turns): counts only the warded ally's own turns, like Guard. Each recovery is 4 HP minus any curse, never above maximum HP, and lifts the curse like other healing; Inspired does not change it. A recast renews and never stacks. Reflection ends when the second recovery happens.
- **Lifesteal:** Flame paw, Sweeping embers and Dagger line heal the caster for 30% of the damage that reaches HP, per target, rounded up, never from armor or shields nor above maximum HP. Critical hits do not raise the percentage.
- **Piercing (Needle strike)** ignores armor and Guard and spends no shield.
- **Dagger line** (1 energy, power 5, once per turn, cooldown 1): hits the target for 100%, the next living enemy to its right for 50% and the one after for 35% (`LINE_FALLOFF`). Armor and shields reduce each hit. It never hits enemies in front of the target.
- Damage order, shared by resolution and preview (`damagePreview()`): modified power → armor → Guard → HP lost.
- An attack keeps its living enemy target during the same cat turn.

### Enemy plans, Taunt and intent

- When each round starts, every enemy declares what it will do and to whom (`planRound`, seeded by `Run.rng`): attacks and curses pick a random living cat, support picks an ally. An enemy that has acted shows no target until the next round.
- If the chosen cat falls first, another is drawn on the enemy's turn. If the chosen ally falls first, the benefit is lost.
- **Taunt** (Stand behind me, which also gives Miso an 8 shield (was 5; #45)) moves the **pending attacks** to Miso, and attacks declared while it lasts aim at him; curses and benefits keep their target. It ends at Miso's next turn start. Support skills ignore Taunt.
- `enemyIntent()` previews the declared plan. Threads are red toward an attacked cat, green toward a helped ally and violet for a curse, and the target's name is written above the enemy.
- **Grave charger** (Room 2 of The Catacombs, in place of the Cave bat; 34 HP, initiative 10, power 10): cycle `round % 3` is 1 Wind up (no damage; marks a random living cat, shown by the thread and the intent note), 2 Heavy blow (the marked cat takes 2x the enemy's attack, `SLAM_SCALE`), 0 normal attack. Taunt does not move the blow; if the marked cat has fallen, another is drawn. Killing the charger or shielding the marked cat answers it. It reuses the Bone sentry art.
- **The Hollow King, second phase:** once its HP is at or below `phaseAt` of max (50%, a trait in `ENEMY_TRAITS` that difficulties can change), checked as each round is planned, it announces the phase once and alternates a curse with a blow to every living cat. The curse round carries `warns`, so the blow is warned one round ahead (the intent note and a log line); the next round declares the `blow` (16 damage per cat, `ENEMY_TRAITS.blow`; armor and Guard apply, its own curse lowers it). The phase never ends; the first-phase cycle is not used again.
- Enemy behavior is data in `ENEMY_TRAITS` (`src/engine/data.ts`): a cycle by `round % 3` (an attack when there is no one to act on), armor, opening shield and curse power. Roles include armored tanks, fast attackers, attack buffs, curses, protection, reflection (fixed return damage, never reflected again) and ally healing limited to twice per room.
- **Bone caller** (boss room of The Catacombs, in place of the Bone squire; 36 HP, power 14, armor 2; the Hard swap is stronger, see Difficulty): each round it plans `raise` when an enemy is down, announced like any plan (green thread to the fallen enemy). It acts once per Room (`RAISE_LIMIT`) and the enemy returns with 12 HP (`RAISE_HP`, capped at its max) and no effects, joining the initiative order next round. A Room still ends the moment the last enemy is down. Limit and revive HP were kept by the balance pass (ticket 17). Both are trait defaults that an enemy overrides with `raiseLimit` and `raiseHp`; a `boss` trait keeps an enemy from being raised.
- **Adding an enemy (ticket 22):** every per-enemy rule lives in `ENEMY_TRAITS` (`src/engine/data.ts`): `cycle`/`hardCycle`, `armor`, `openingGuard`, `curse`, `phaseAt`, `nightmarePhaseAt`, `blow`, `boss`, `healPower`/`healLimit`, `raiseHp`/`raiseLimit`, `inspirePower`, `wardPower`, `mirrorPower`, `rallyPower`. Defaults reproduce the previous behavior, so existing enemies are unchanged. A new enemy needs a stats row in `src/expeditions.ts`, its traits, a sprite size in `src/Sprite.tsx` and Spanish names; no engine change.

### Luck

- Every hit and heal (cats and enemies) has a 10% critical chance (`BASE_CRIT_CHANCE`), ×1.5, rounded up, before armor. Some Relics and Trinkets add to it for cats. Each target of an area attack rolls separately.
- In the real game each hit also has a 5% miss chance (`MISS_CHANCE`), and the target evades 1% per initiative point above 12, at most 12%. Healing, shields and blessings never miss.
- Luck uses `Run.critRng`, so it never disturbs marks. The engine, tests and simulator run with luck off or fixed, so **measured balance does not include misses or evasion**.

## Skills

Each Companion has a fixed **basic attack** (always carried) and a **skill pool**. The player equips two skills of the pool; the rest are unlocked with 120 gold (`SKILL_PRICE`). Only the basic attack and the two equipped skills appear in a Run. Equipping puts an owned skill in place of an equipped one, so a Companion always has exactly two. Buying does not equip. Purchases and choices are saved (`boughtSkills`, `skills`); a missing or unusable entry falls back to the free pair. A Relic about a skill is offered only while some party Companion has it equipped (`Relic.skills`). Every Companion has a full pool of 6 (2 free, 4 to unlock). The newest skills reuse existing effects: Starfall and Flurry are cleaves, Moon mend a heal, Poison dart a burn, Bonfire dare a taunt and Cinder brand a mark.

| Cat     | Theme            | Basic attack  | Free                               | Bought (120 gold)                                          |
| ------- | ---------------- | ------------- | ---------------------------------- | ---------------------------------------------------------- |
| Miso    | Knight           | Valiant slash | Nine lives, Stand behind me        | Shield wall, Counter stance, Shield bash, Rallying cry     |
| Luna    | Moon             | Moon bolt     | Moon blessing, Mirage              | Moonwell, Lunar mark, Starfall, Moon mend                  |
| Pursian | Rogue            | Claw strike   | Dagger line, Needle strike         | Finisher, Smoke bomb, Poison dart, Flurry                  |
| Mei     | Herbs and hearth | Thorn swipe   | Healing purr, Return to the hearth | Circle of renewal, Bramble ward, Thorn bloom, Clover charm |
| Tuntun  | Fire             | Cinder jab    | Flame paw, Sweeping embers         | Scorch, War roar, Bonfire dare, Cinder brand               |

| Skill                | Limits                                                                                                                                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Starfall             | 3 energy, once per turn, then 1 turn cooldown: 5 damage to every enemy (Luna).                                                                                                                                                                                                        |
| Moon mend            | 1 energy, once per turn: heals an ally for 4 (Luna).                                                                                                                                                                                                                                  |
| Poison dart          | 2 energy, once per turn: burns 1 enemy for 5 at the start of each of its next 2 turns (Pursian).                                                                                                                                                                                      |
| Flurry               | 2 energy, once per turn, then 1 turn cooldown: 4 damage to every enemy (Pursian).                                                                                                                                                                                                     |
| Bonfire dare         | Taunt, 2 energy, once per turn: gives Tuntun a 4 shield (Tuntun).                                                                                                                                                                                                                     |
| Cinder brand         | 1 energy, once per turn: marks 1 enemy, +3 damage from the party this round (Tuntun).                                                                                                                                                                                                 |
| Stand behind me      | Taunt, 2 energy, once per turn.                                                                                                                                                                                                                                                       |
| Shield wall          | 2 energy, once per turn: a 4 shield on every living ally; never lowers a stronger shield (like a taunt shield).                                                                                                                                                                       |
| Counter stance       | 1 energy, once per turn: until Miso's next turn, each attack that damages him returns 4 damage to the attacker (the existing reflection: applied directly, never reflected again; a fully absorbed hit returns nothing).                                                              |
| Shield bash          | 2 energy, once per turn: 8 damage to 1 enemy, then Miso gains a 4 shield (`BASH_SHIELD`; a side shield that keeps a stronger one).                                                                                                                                                    |
| Rallying cry         | 2 energy, once per turn: every living ally gains Inspired +2 for 3 turns (does not stack; Inspiration does not amplify it).                                                                                                                                                           |
| Thorn bloom          | 2 energy, once per turn: 7 damage to 1 enemy, then the most wounded living ally recovers 4 HP (`BLOOM_HEAL`, lowered by a curse; nothing if all are full).                                                                                                                            |
| Clover charm         | 1 energy, once per turn: Inspired +2 for 3 turns on 1 ally (Moon blessing's effect, cheaper).                                                                                                                                                                                         |
| Moonwell             | 1 energy, once a room, once per turn: a chosen ally gets +2 energy. On the caster it is added at once; on another ally (`Unit.bonusEnergy`) it is added to its refill when its next turn begins.                                                                                      |
| Mirage               | 3 energy, once per turn, then 1 turn cooldown (#45): an announced single attack of one enemy lands on the next living enemy (`plan.mirageId`); refused with one living enemy, a plan that is not an attack, or a whole-team blow (`plan.wide`). `enemyIntent()` shows the new target. |
| Lunar mark           | 1 energy, once per turn: one enemy takes +3 damage per hit (`LUNAR_MARK`, in previews too) until the round ends.                                                                                                                                                                      |
| Circle of renewal    | Heals all living allies, 3 energy, once per turn, no cooldown.                                                                                                                                                                                                                        |
| Bramble ward         | 2 energy, once per turn: the ally recovers 4 HP at the start of each of its next 2 turns and returns 3 damage to attackers until the second one starts.                                                                                                                               |
| Return to the hearth | Revives a fallen ally at 60% HP, rounded up, 3 energy.                                                                                                                                                                                                                                |
| Needle strike        | 2 energy, ignores armor and shields, once per turn.                                                                                                                                                                                                                                   |
| Finisher             | 2 energy, 18 damage, only on an enemy below 40% HP (refused otherwise, nothing spent), once per turn.                                                                                                                                                                                 |
| Smoke bomb           | 2 energy, once per turn, cooldown 2: the next attack against a chosen ally misses (`Unit.smoke`, shown as a Smoke badge, consumed by one attack, cleared when a room starts). Refused on an ally already hidden.                                                                      |
| Scorch               | 2 energy, once per turn: 6 damage at the start of each of the target's next 2 turns.                                                                                                                                                                                                  |
| War roar             | 2 energy, once per turn, cooldown 1: every enemy deals 3 less damage until the round ends.                                                                                                                                                                                            |
| Sweeping embers      | 3 energy, power 8, all living enemies, once per turn, cooldown 1.                                                                                                                                                                                                                     |

- **Only Mei's revive has a two-turn cooldown**, not shared with her heals. Used on turn N, it is blocked on N+1 and N+2. The revived cat acts from the next round.
- **Tuntun:** Cinder jab has no cooldown. Flame paw (power 24, 3 energy) has cooldown 1 and must deal more damage per energy than repeating Cinder jab (tested).
- **Scorch** burns directly from HP (armor and Guard do not stop it), at the start of the enemy's turn before it acts, so a burn can kill it and the Room ends as usual. Burning again renews the 2 turns, never stacks. **War roar** applies to enemy damage only (floor 0), also in the intent preview; it ends when the round counter advances or a new Room starts.
- Cooldowns count the owner's turn starts and reset between rooms.
- Nine lives costs 1 energy.
- **Shield stance** reads its duration from whichever of Miso's equipped skills is a shield (Nine lives, Stand behind me or Shield wall), so it and the Pocket lantern still work without Nine lives.

Base HP: Miso 40, Luna 30, Pursian 40, Mei 36, Tuntun 42. Tuntun's initiative is 12.

## Progression

Permanent progress gives no numbers (`docs/adr/0002-options-instead-of-numeric-progression.md`): training ranks and passives, the Hearth blessing (with Second Wind and the extra energy), mastery and XP were removed. A cat's numbers are its base values; a Trinket changes a rule, never a stat. Gold is earned, kept and spent on skills of the pool.

## Trinkets and Relics

- **Trinkets:** four, all rule-changing: Thorn ring, Pocket lantern, Snack bag, Brave bell. Permanent, one per cat, equipped from the Bag; a new save starts with none. A cleared room before the boss drops one 50% of the time, the boss always; never a duplicate; once all four are owned the drop is 20 gold. How Trinkets are obtained is to be redesigned after the MVP. Never rename one: an unknown name invalidates the save (the 16 stat and skill Trinkets were removed, so a save holding one is unreadable). The Bag shows who wears each one, which cat it suits best and when it does nothing for its wearer. Rules that need care: Brave bell works strictly below half HP; Thorn ring only if the hit removes HP.
- **Relics** (`src/engine/relics.ts`): 14, five with a drawback. Up to three are offered and one must be picked: at the start of the Run, after an Elite (following its Boon) and at a Treasure stop (before its fight); there is no longer an offer before every room. They last for that Run. Companion Relics appear only with that cat in the party. Own generator (`Run.relicRng`). `RunOptions.relics` turns every offer on or off.
- **Boons** (`src/engine/boons.ts`): upgrades to a skill an equipped Companion carries, in `common`, `rare` and `epic` rarity, lasting the Run. After a won fight that is not the boss, the Run stops at `status: "boon"` with three offers (`Run.boonOffer`, drawn by `rollBoons`); `pickBoon()` stores the pick in `Run.boons`, applies it to the party's skill and moves to `"reward"`. Invalid picks return the same object. Offers only hold Boons for skills the party has equipped, none already taken; with no usable Boon the fight goes straight to the reward (every Companion has some). Own generator (`Run.boonRng`, seeded from the loot seed), the whole table shuffled before filtering so equipment never changes it; never disturbs enemy targets, crits, Relics or drops. Off unless `RunOptions.boons` (the game turns it on; `window.__CATACOMB_BOONS__` overrides in browser tests). Picked Boons show as "Boons: ..." on the skill button in battle. All five Companions have 8 each. Tuntun: Warm coals, Fanned flame, Heavy paw, Hungry flame, Wide embers, Banked fire, Deep burn, Rolling thunder. Miso: Sharpened claws, Dense coat, Ninth life, Loud purr, Unmoved, Tower shield, Spiked fur, Heavy bash. Luna: Bright bolt, Silver glint, Gentle glow, Brimming moon, Folded light, Overflowing well, Tidal pull, Waxing mark. Pursian: Quick knives, Keen edge, Long dagger, Hungry blade, Needle point, Hollow needle, Killing edge, Thick smoke. Mei: Sharper thorns, Warm purr, Brimming purr, Wide circle, Easy circle, Warm hearth, Deep bloom, Four-leaf charm. Each is a plain skill rewrite (power, cost, limit, lifesteal), except Brimming purr, which sets `Ability.overflowShield`: Healing purr turns healing beyond the target's full HP into a side shield (it keeps a stronger one; a curse still lowers the heal first); the bots value them by rarity, so no per-Boon bot rule is needed. Both bots pick: casual the first offer, tryhard the rarest.
- Offers and drops use a loot seed saved per Expedition until a Run there is won or lost, so retreating or reloading cannot re-roll them.

## Rooms, rewards and saves

- **Run map** (`src/engine/map.ts`, `Run.map`): replaces the Path choice and the pre-Room Relic offer. `generateMap(expedition, seed)` is pure: the same seed always gives the same map, built from the saved loot seed on its own stream when `createRun` runs with `options.map` (the game turns it on; `window.__CATACOMB_MAP__ = false` skips it in browser tests). Each step before the boss (Step 1 and Step 2) holds two nodes in a seeded order: an **Elite** and a **stop**. The stop is drawn from `Expedition.stops` (kinds and weights as data, ready for Campfire, Event and Vendor; only `treasure` exists now; a step re-draws when its stop repeats the previous one and another kind exists). Step 3 is the boss and has no choice. The Run stops on `status: "map"` and `chooseNode(run, index)` takes a node (invalid choices return the same object): an **Elite** swaps one enemy for a harder one (`Expedition.elite`: Room 1 Moss slime becomes a Grave charger, Room 2 Spore imp a Bone caller) and, once won, pays the Boon offer and then a 1-of-3 Relic offer (`Run.relicSource` `"elite"`); a **Treasure** stop gives a 1-of-3 Relic offer before the normal fight (`"treasure"`). The starting Relic pick stays (`"start"`). The old dangerous-path rewards (+30 gold, full heal, `PATH_GOLD`, `Run.pathReward`, `Run.pathRng`) are gone. `Run.route` keeps the node kind taken per Room. The map screen (`MapPick`) lists all steps, marks the current one and past choices, and each node describes itself with its enemies; it is an ordered list with real buttons, so keyboard and screen readers work. The rest of this ticket's stops (Campfire, Event, healing changes) arrive in later M2 tickets; automatic recovery is unchanged for now.
- Room rewards: 40, 60 and 80 gold (`ROOM_REWARD`), multiplied by the Expedition (x1 in The Catacombs) and then by the difficulty (`DIFFICULTY_GOLD`: x1, x1.25, x1.5), rounded down per Room (Hard 50/75/100, Nightmare 60/90/120). Duplicate-drop gold is not multiplied.
- Gold and Trinkets are **carried loot**, banked in full the moment the boss falls. Trinkets found mid-Run cannot be equipped yet.
- A defeat pays 25% (`DEFEAT_GOLD_PCT`) of the multiplied Room gold of the cleared Rooms, rounded down: 0, 10 or 25 on Normal, 0, 12 or 31 on Hard, 0, 15 or 37 on Nightmare. Duplicate-drop gold and Trinkets are lost. Retreat and reload pay nothing. `runPayout()` is the single rule; a Run is claimed once (`claimedRuns`).
- After rooms one and two, surviving cats recover 33% of maximum HP (at least 8, `ROOM_HEAL`; Warm broth adds 20 points) (the flat +1 damage of "Expedition Strength" is gone; Boons replace it), and fallen cats rise at 25% HP without the extra recovery.
- Beating the boss heals and revives everyone and clears effects. A full-party defeat revives no one.
- Permanent progress is in `localStorage` under `catacomb-cats2.progress.v1`. The active Run is never saved. It depends on origin, port and browser profile.
- Save version 2, under the same storage key: gold, Trinkets and who wears them, claimed Runs, victories, Skins, lantern uses loot seeds and the hardest difficulty unlocked (`unlockedDifficulty`, an index in `DIFFICULTIES`; missing or unusable reads as 0, Normal; older version 2 saves still read). Version 1 saves and files are not migrated; they count as unreadable.
- An unreadable save is copied to `catacomb-cats2.progress.backup`. The camp can **export and import** progress as a file. Keep migrations and validation.
- A local Run record (`catacomb-cats2.runs`, last 1000) travels in the export. It has no screen and nothing is sent anywhere. Each record holds the party, the two equipped skills of each Companion (`skills`), `difficulty`, `route` (the node kind taken per Room played: `elite` or a stop kind) and `rounds` per Room played, besides the Room where it ended and whether it was won; records from before lack the new fields (older ones kept `paths`, dangerous or not per Room) and still read.
- **Burrow lantern easter egg:** ten quick clicks give +1000 gold, at most five times. It is a testing shortcut.
- Skins: two extra color variants per cat, cosmetic only.

## Difficulty and Expeditions

- Only **The Catacombs** is offered. The balance simulator is `src/sim.ts`.
- **Difficulty** (`Run.difficulty`, chosen in the camp, `DifficultyPick`): Normal, Hard, Nightmare. Only Normal is open in a new save; winning a Run on a difficulty raises `unlockedDifficulty` to the next one (never lowers it, claimed once with the gold). `createRun` refuses a locked one. A choice above the save's unlock (after an import) falls back to Normal.
  - **Hard** (`Expedition.hard`, `ENEMY_TRAITS.hardCycle`): Room 1 and Room 2 swap their first enemy for a Bone caller, on every node (the Elite swap then applies on top: Hard Room 1 Elite is Bone caller plus Grave charger; Room 2 Elite holds two Bone callers). Support enemies plan their support more often: Royal wisp heals, Moss slime inspires and Bone squire rallies in rounds `% 3` of 0 and 1 instead of 1 only (the wisp's heal still stops after two per Room). Gold x1.25.
  - **Nightmare**: Hard plus one extra enemy in Rooms 1 and 2 (`Expedition.nightmare`: a Crypt rat, then a Moss slime; Room 2 then has four enemies), and The Hollow King's second phase at 75% (`nightmarePhaseAt`). Gold x1.5.
  - Hard's two Bone callers have 36 HP and power 20 (the boss and Elite Bone caller has power 14), which is what separates Hard from Normal; the extra Nightmare enemies are the Room 1 rat and slime at their Normal numbers. Measured by ticket 17, see `outputs/BALANCE_REPORT.md`.
  - A Bone caller never raises a boss (a foe with a second phase), and Stone den strengthens only Nine lives and Stand behind me, not Shield wall.
  - Bramble ward's returned damage no longer shares a field with Counter stance: both apply together (4 + 3). A raised foe comes back without burn, Lunar mark or wound-up blow.
- Moss Warrens and Bone Vault keep their data and unlock rule in `src/expeditions.ts`, but the camp has no way to choose them. Their balance is not maintained or tested.
- `Progress.expeditionWins` still counts wins; the old `wins` field is read only to migrate.

## Battle interface

- A loading screen preloads battle art before a Run or practice (0.9 s minimum, 5 s maximum).
- After an action, play is replayed step by step: a round banner, then each enemy attacking on its own. A room where enemies act first shows "The enemies strike first!". Hover is locked meanwhile.
- While enemies play, an "Enemy turn" panel replaces the skills and energy, keeping the same height. It shows only the acting enemy and, once its hit lands, a short version of its log line (no numbers breakdown, no actor name). The combat log keeps the full line.
- Threads are not always on: the Threats button shows every pending plan (hover, focus or click to pin), and hovering or focusing a unit shows only what concerns it.
- Hovering or focusing a skill outlines its reachable targets in yellow, after a short delay if the cursor was already resting there.
- The turn button says "Pass to {next cat}", or "End turn" for the last one. Each Companion card shows its energy pips; the counter beside the skills shows the acting Companion's energy. The chosen party is remembered.
- Hits flash red and heals green on the card; a shield keeps a silver border; status icons show tooltips on hover or focus; cooldown badges sit above each cat; "ready", "MISS!" and "EVADED!" are announced.
- `src/abilityText.ts` writes each skill's type, target and a short sentence; durations are stated in turns.
- Accessibility (`tests/a11y.spec.ts`): named controls and 4.5 contrast in camp, offer and battle (background images are not measured); targets describe their HP; the latest log line is announced; focus moves to the Relic offer and the result.

## Tutorial and languages

- **Tutorial:** 11 steps, 3 in camp and 8 in a practice battle (first room, enemies at 60% HP and power 3, never saved). Steps with a `gate` advance when the player does the action. Offered on first visit after the language choice; the top-bar button replays it except during a real Run.
- **Languages:** the first visit asks for English or Spanish (`catacomb-cats2.lang`, separate from progress); the top-bar menu changes it any time. Spanish terms: PV (HP), PA (energy), Guardia, Barrera de hielo, Madriguera (Burrow). How translation works: `docs/ARCHITECTURE.md`.

## Balance notes

- **Trio spread (#45):** Mirage was what drove every Luna trio to 100% for the casual bot on Normal: with Mirage disabled they fell to 3-73%, with Moon blessing disabled nothing changed, and Luna's HP, Moon bolt and enemy numbers barely moved them. Mirage (2 energy, no limit) was cast every turn against the strongest attacker. It now costs 3 and rests 1 turn. The Luna-less trios (37-70% before) got Stand behind me's shield 5 to 8. Result (30 seeds): every trio 60-97%, overall 86%. Rooms got longer (Room 1 / Room 2 / boss about 3.1 / 4.7 / 7.3 rounds), so the boss limit in `src/balance.test.ts` is 7.5. `src/balance.test.ts` enforces 60-98% per trio and about 85% overall.

Re-measured by the balance pass (ticket 17; full numbers, bots and limits in `outputs/BALANCE_REPORT.md`). Targets on Normal: 3-5 rounds per Room and up to 6 for the boss, every trio can win, no Companion required.

| Enemy (HP / initiative / power)                | Normal numbers              |
| ---------------------------------------------- | --------------------------- |
| Room 1: Crypt rat, Moss slime                  | 43/14/10, 53/7/10           |
| Room 2: Bone sentry, Grave charger, Spore imp  | 43/13/13, 41/10/11, 38/9/12 |
| Boss: The Hollow King, Royal wisp, Bone caller | 77/11/25, 38/17/14, 43/8/15 |
| Hard swaps (Room 1 and 2, first enemy)         | Bone caller 43/8/22         |

- Medium bot (a casual player; free skills, 30 seeds, all ten trios, luck off): Normal wins 85% (70-100% per trio) in 4.0 / 4.8 / 5.9 rounds; Hard 61%; Nightmare 41%. The optimal bot wins every trio on every difficulty with the starting skills (2 seeds).
- **The old "Room 1 costs almost no HP" was a measurement artifact:** `hpAtClear` was read after the room recovery (33%), which hides any loss below a third. The simulator now reads HP before the recovery: Room 1 ends at about 80% and Room 2 at about 52% on Normal.
- **How to measure:** luck off. Compare parties with 12 or more seeds. The simulator plays skills, the Run map and all three difficulties (`withLoadout`, `PlayOptions`). Bots almost always win; absolute difficulty needs human games.
- **Not measured:** balance with Relics and the four Trinkets (the simulator picks no Relics; it does pick Boons), misses and evasion, and loadouts with bought skills played by the medium bot (it plays them badly; see the report).

- **Boons removed the flat +1 damage:** with Boons for Tuntun, Miso and Luna every trio again wins every difficulty with perfect play (the test is a normal test again); the other balance targets stay `it.fails` until ticket 13 retunes.

## Visual state and limits

Backgrounds and atlases are generated raster pixel art, reviewed and integrated; art direction is in `public/art/ART_DIRECTION.md`. Pixel fonts are bundled. No accounts, server, telemetry or cloud. Mobile is not a target.

## Run map in the simulator

Both bots route by party HP (`nodeChoice` in `src/sim.ts`): casual takes the Elite only above 80%, tryhard from 60%, otherwise the stop (`PlayOptions.route` can force `"elite"` or `"stop"`; `map: false` plays without the map). The bots do not pick Relics yet (`PlayOptions.relics` is off): with the first offered Relic taken at the start, Treasure and Elite, casual wins about 97% on Normal, so the M2 re-tune must model Relic picks. The older balance targets run on the stop route (the pre-map game); HP routing has its own looser check. With Relics off, HP routing gives about 81% casual on Normal (stop route 89%); trios without Luna that heal (miso+pip+clover) fall under 50% when forced through Elites, which belongs to #45.

## Next work

1. Playtest balance with humans, including the longer Inspired and curses, and tune absolute difficulty step by step. Mei still spends about half her turns idle with the competent bot.
2. Recalibrate bots, enemies and the boss for Relics and Trinkets, and teach the casual bot to play the bought skills.
3. Own sprites and backgrounds for Moss Warrens and Bone Vault; more rooms per Expedition; optional unlock goals.

- **Energy (1.0, ticket #23):** replaces shared AP. Moonwell now targets an ally. The tutorial and Field Guide (FAQ) entry points are hidden by `GUIDES_ENABLED` in `src/guides.ts` until M3 rewrites them. Balance targets in `src/balance.test.ts` are marked `it.fails` until ticket 13 retunes them; the bots play energy (Moonwell goes to a later ally). Runs are not saved, so the change has no save impact.
- **Casual and tryhard bots (1.0, ticket #24):** the simulator's medium bot is now the **casual** bot and the lookahead planner the **tryhard** bot (names only; behavior unchanged). `pnpm balance` regenerates `outputs/BALANCE_RESULTS.md` with idle-turn rate per Companion. The Normal targets (about 85% casual wins, every trio 50-98%, 3-5 rounds per Room, up to 6 for the boss) are `it.fails` tests until ticket 13 retunes for energy; Hard and Nightmare are reported, tests only require they are not easier than Normal. With energy the casual bot currently never idles (0% for every Companion).
- **Exploit checks (1.0, ticket #25):** `src/exploit.test.ts` runs the tryhard bot and fails CI if a turn exceeds 12 skills, a fight exceeds 20 rounds, or (once ticket 13 retunes; `it.fails` today) a fight is won with no HP lost. `dominantEntries` in `src/sim.ts` flags any loadout or Boon whose tryhard win rate beats the median of the others by more than a margin; `PlayOptions.boon` forces a Boon so later tickets (Gear, Relics, new Boons) add one more record of rates. Boons are covered automatically from `BOONS`.
- **M1 re-tune (1.0, ticket #31):** every Catacombs enemy has +20% HP and +10% power (rounded) over the ticket 17 numbers, because energy, Boons and full Skill pools made the party much stronger. Measured with the casual bot (luck off, free skills, 12 seeds, all ten trios): Normal wins 89% (weakest trio 50%) in 3.0 / 4.3 / 5.9 rounds; Hard 78%; Nightmare 71%. The tryhard bot wins every trio on every difficulty with seed 1 and 95% of Nightmare runs over 2 seeds. The `it.fails` balance targets are now ordinary tests; two were relaxed: no per-trio upper cap (Luna trios win 100%, the three trios without Luna sit at 50-80%), and Nightmare must be only 5 points below Hard. Open finding: with the tryhard bot the free skill pair wins 100% while the bought pair wins 25%, so the "no loadout dominates" exploit check was `it.fails` until #44; the trio spread is #45. The v0.1 tag marks the end of M1. Numbers: `outputs/BALANCE_RESULTS.md`.
- **Bought skills and the tryhard bot (1.0, ticket #44):** the loadout gap was the bot, not the skills. `evaluate` in `src/sim.ts` now scores setup the beam search could not see as HP: Fury and Bramble ward on cats, Moonwell energy lent forward, and Lunar mark or curse on foes. No skill numbers changed. Tryhard wins (8 seeds, Miso/Luna/Mei): free 100%, bought 88%, mixed 75%; "no loadout stands far above the rest" is an ordinary test. Guard is deliberately not scored, since that made flawless fights possible.
