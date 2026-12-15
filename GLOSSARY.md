# Catacomb Cats

A browser roguelite where a party of cats fights through a fixed expedition and brings the loot back to the camp.

## Language

**Companion**:
A playable cat of the camp; three of them make the party of a Run. The five are Miso, Luna, Pursian, Mei and Tuntun.
_Avoid_: Cat (in visible text), hero, character

**Trinket**:
_Being replaced by Gear (milestone M3)._ A single piece of permanent gear a Companion can wear, dropped at random by the Rooms of an Expedition; it changes one rule for its wearer, each Companion wears one, and each one can be worn by only one Companion at a time. You never own the same Trinket twice.
_Avoid_: Item, equipment

**Bag**:
The grid in the camp, under the Companions, that shows every Trinket (the ones not found yet appear hidden) and where a Trinket is picked to equip it.
_Avoid_: Inventory screen, backpack

**Relic**:
A temporary bonus the player picks, one out of three on offer, at the start of a Run, after an Elite (following its Boon) and at a Treasure stop (at Vendors from milestone M3). It lasts only for that Run, and some Relics trade a drawback for their bonus.
_Avoid_: Trinket, perk, upgrade, buff

**Path** (retired):
_Retired in milestone M2: the Run map and the Elite node replaced it._ It was the choice before Room 1 and Room 2 between a normal and a dangerous path with a drawn reward.
_Avoid_: Route, branch

**Difficulty**:
Normal, Hard or Nightmare, chosen in the camp before a Run; winning one opens the next. Higher ones change enemy teams and patterns, not only numbers, and multiply each Room's gold (x1, x1.25, x1.5), never the path bonus.
_Avoid_: Difficulty level, tier, mode, Ascension, Threat

**Basic attack**:
The one fixed skill of a Companion (Claw strike, Valiant slash...), always carried into a Run.

**Skill pool**:
The skills of a Companion besides its basic attack. Two are free; the others are bought with gold in the camp. The player equips two of them, and only those appear in a Run.
_Avoid_: Loadout, spellbook

**Blessing**:
A Companion skill that gives the team a bonus, such as Moon blessing, Nine lives, Stand behind me or Moonwell. Healing and reviving skills are not Blessings.
_Avoid_: Buff, spell

**Field Guide**:
The rules screen opened from FAQ, with a short list of frequently asked questions and one sheet per Companion showing its skills.
_Avoid_: Help, manual, wiki

**Expedition**:
A named, fixed route of rooms with its own enemies, boss and rewards.
_Avoid_: Dungeon, level, stage, map

**Run**:
One attempt at an Expedition, from entering the first room until the party wins or is wiped.
_Avoid_: Game, session, descent

**Room**:
A single combat inside an Expedition; the last one holds the boss. The screen that shows a Room is called the Battle screen.
_Avoid_: Fight, encounter

**Round**:
One full pass through the turn order of a Room; announced on screen by a banner before the enemies act.
_Avoid_: Cycle, wave

**Enemy phase**:
The stretch where enemies take their turns one after another, each attack shown on its own before play moves on.
_Avoid_: Intro attack, enemy burst

**Threat thread**:
The line drawn under the battlefield from an enemy to the cat it chose when the Round started (or the enemy it will help), shown only once the Enemy phase has ended and until that enemy acts.
_Avoid_: Arrow, intent line, objective line

**Next target**:
The label hung under the start of an enemy's Threat thread that names who the thread points to, i.e. who it will act on when its turn comes in this Round.
_Avoid_: Threat objective, mark label

**Aim outline**:
The yellow outline on every unit the skill under the mouse or keyboard focus can reach. It stays hidden during the Enemy phase and the Threat thread preview, then appears after a short delay if the cursor is still resting on the skill.
_Avoid_: Target selector, highlight

**Skin**:
A color variant of a Companion, chosen at the camp; each Companion has its original look and two more, and a Skin changes only how the cat looks.
_Avoid_: Costume, outfit, palette

**Energy**:
The per-Companion resource spent on skills: each Companion gets 3 at the start of its own turn and loses what it leaves unspent at the end of that turn. It replaced the shared AP pool.
_Avoid_: AP, action points, mana, stamina

**Boon**:
An upgrade to a skill an equipped Companion carries, in Common, Rare or Epic rarity; the player picks one out of three after each won fight (not the boss) and it lasts only for that Run. It is shown on the skill it changes and replaced the flat +1 damage of Expedition Strength.
_Avoid_: Perk, buff, Relic

**Gear**:
Loot a Companion wears in one of its two slots, in Common, Rare or Mythic rarity, found in fights, Treasure and Vendors; it lasts only for the Run. It replaces the Trinket.
_Avoid_: Trinket, item, equipment

**Fishbones**:
The permanent currency, earned every Run (more the deeper the party gets, some even on defeat) and spent in the camp on skills, Gear and Relics for the loot pools, camp services and cosmetics. Gold, by contrast, is earned and spent inside a Run and lost when it ends.
_Avoid_: Coins, gems

**Vendor**:
A map stop that sells random stock for gold: Gear, Boons, Relics and services.
_Avoid_: Shop, merchant

**Campfire**:
A map stop where the party rests or upgrades a Boon.
_Avoid_: Camp (the Camp is the home screen between Runs), rest stop

**Event**:
A map stop that tells a short cosy-dark cat story with 2-3 choices. Each choice is fixed or a seeded roll with its odds shown, and can change HP, offer or grant a Boon, offer a Relic, apply a curse or start an extra fight. The result is shown before the Run goes on.
_Avoid_: Random encounter

**Curse**:
A lasting penalty a Run carries, usually from a lost Event roll (Hollow chill: enemies deal 2 more damage; Restless paws: -3 initiative). It is not the enemy status effect of the same name.

**Treasure**:
A map stop that gives loot or a Relic with no fight.
_Avoid_: Chest

**Campfire**:
A stop where the party Rests or Studies before a fight. A fixed Campfire always comes before the boss.

**Rest**:
The Campfire choice that heals living Companions by 40% of max HP and raises fallen ones at 50% (rounded up).

**Study**:
The Campfire choice that offers a new 1-of-3 Boon.

**Run map**:
The Expedition's route, generated from the Run's saved loot seed and visible from the start: Step 1 and Step 2 each offer two nodes, and Step 3 leads to the boss. Retreating or reloading never changes it.
_Avoid_: Path, route (the route is what the player took)

**Step**:
One Room of the Run map before the boss; the player takes one node of it.

**Node**:
One choice of a step: an Elite, or a stop followed by a normal fight.

**Stop**:
What a non-Elite node does before its normal fight. Event (50%), Treasure (a 1-of-3 Relic offer, 25%) and Campfire (25%) exist so far; the kinds and weights are data on the Expedition.

**Elite**:
A harder fight on a map node: the dangerous enemy swap of its Room, which pays the usual Boon and then a guaranteed 1-of-3 Relic offer. It replaced the dangerous Path.
_Avoid_: Mini-boss, dangerous path
