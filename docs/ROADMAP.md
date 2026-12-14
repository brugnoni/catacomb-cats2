# Roadmap

Roadmap for Catacomb Cats 1.0, committed from spec [#18](https://github.com/brugnoni/catacomb-cats2/issues/18), agreed in a planning session on 2026-12-14. The [Milestones](https://github.com/brugnoni/catacomb-cats2/milestones) M0–M8 hold the tickets; only M0 and M1 are ticketed in detail now. Every later milestone starts with a short design session that adds its tickets and, where needed, its own child spec linked back here.

## Problem Statement

Catacomb Cats is a solid, well-tested MVP: one Expedition (The Catacombs, two Rooms and a boss), five Companions with small Skill pools, four Trinkets, 14 Relics, three Difficulties, a tutorial, English and Spanish. But as a game it runs out fast:

- **Combat goes flat.** The party shares 6 AP per round, so whoever acts first spends it; Mei idles on 49–84% of her turns and Miso and Tuntun on a third to a half of theirs.
- **A Run never grows.** Apart from a flat +1 damage per Room and one Relic per Room, the party ends a Run as it started. There is no shopping, no events, no choice of where to go beyond normal or dangerous.
- **Loot and gold run dry.** All four Trinkets are owned within a few Runs, and once the Skill pool is bought gold has no use. There is no endgame.
- **Little content.** Moss Warrens and Bone Vault exist only as data, with no art, and cannot be chosen. There is no audio, no achievements and no final goal.
- **The process does not scale to many agents.** Tickets lived in a git-ignored folder, every PR waited on the owner, and the balance bots ignore Relics and Trinkets.

The owner wants a finished, enjoyable roguelite that they and their partner play in the browser, built by several autonomous agents in parallel, inside the usage limits of a Claude Pro plan.

## Solution

Turn Catacomb Cats into a full roguelite, step by step, with every merge deployed:

- **Combat core:** each Companion gets **3 energy at the start of its own turn** (unspent energy is lost); skill costs stay 1–3 and per-turn limits stay. Enemy intents, Taunt, curses and the rest of the tactical rules stay.
- **Growth inside a Run (Boons):** after each won fight the player picks 1 of 3 **Boons**, upgrades to a skill an equipped Companion carries, in Common, Rare and Epic rarity, lasting the Run. Boons replace the flat +1 damage per Room.
- **A Run map:** each Expedition stays fight → fight → boss, with a branch before each fight leading to a stop: **Vendor**, **Campfire** (rest or upgrade a Boon), **Event** (a For the King style choice with a risk), **Treasure** or an **Elite** fight (today's dangerous Path).
- **Loot:** Trinkets become **Gear**: two slots per Companion, Common/Rare/Mythic, found in fights, Treasure and Vendors, lasting the Run. **Relics** stay as party-wide Run passives, offered after Elites and the boss, at Treasure and at Vendors (no longer before every Room).
- **Two currencies:** **gold** is earned and spent inside a Run and lost when it ends; **Fishbones** are permanent, earned every Run (more the deeper you get, some on defeat) and spent in camp on Skill pool unlocks, adding Gear and Relics to the loot pools, camp services and cosmetics.
- **Permanent progress gives options, never numbers** (ADR 0002 stays): power grows inside a Run; meta progress unlocks variety.
- **Skill pools** grow to 6 per Companion (2 free, 4 unlocked), still 2 equipped per Run.
- **Content:** Moss Warrens (after 3 Catacombs wins) and Bone Vault (after 5 Warrens wins), each with its own enemies, boss and art; a **final boss** after 5 Bone Vault wins, as a short Expedition of one warm-up Room and the boss, replayable, with an ending screen.
- **Feel:** synthesized sound effects, soothing CC0 music loops, volume and mute; 20–25 local **Achievements**, some unlocking cosmetics.
- **Two balance bots:** a **casual** bot and a **tryhard** bot play whole Runs, keep the targets and catch exploits in CI.
- **Process:** GitHub Issues and Milestones, a committed roadmap and changelog, autonomous agents that build, self-review and auto-merge, kept inside the Pro plan's limits.

Targets: desktop browser only, GitHub Pages, Runs of about 20–25 minutes. Normal is cosy (the casual bot wins about 85%, 3–5 rounds per Room, every trio can win), Hard is a challenge, Nightmare is for mastery.

### Milestones

| Milestone                                                                      | Goal                                                                                                            | Exit                                                                                                                                                         |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [M0 Foundation](https://github.com/brugnoni/catacomb-cats2/milestone/1)        | Process and the groundwork new content needs                                                                    | Roadmap and changelog committed; CLAUDE.md states the autonomy, model and usage rules; enemy behavior fully data-driven; browser tests run in cloud sessions |
| [M1 Combat core](https://github.com/brugnoni/catacomb-cats2/milestone/2)       | Per-Companion energy, Boons, Skill pools of 6, casual and tryhard bots, exploit tests, re-tune                  | Targets met by the bots; exploit tests in CI; owner playtest notes triaged                                                                                   |
| [M2 Run map](https://github.com/brugnoni/catacomb-cats2/milestone/3)           | Map with branches, Campfire, Events, Elites, Relic offers moved                                                 | Map playable end to end; bots play it; playtest triaged                                                                                                      |
| [M3 Loot and economy](https://github.com/brugnoni/catacomb-cats2/milestone/4)  | Gear with rarities, Vendor, gold and Fishbones, camp unlock shop, cosmetics; tutorial and Field Guide rewritten | Full loop playable; tutorial back; playtest triaged                                                                                                          |
| [M4 Feel](https://github.com/brugnoni/catacomb-cats2/milestone/5)              | Sound effects, music, mute; Achievements                                                                        | Audio and Achievements live; playtest triaged                                                                                                                |
| [M5 Moss Warrens](https://github.com/brugnoni/catacomb-cats2/milestone/6)      | Second Expedition: enemies, boss, placeholder art, Gear set, Achievements                                       | Bots meet targets there; playtest triaged                                                                                                                    |
| [M6 Bone Vault](https://github.com/brugnoni/catacomb-cats2/milestone/7)        | Third Expedition, same shape                                                                                    | Same                                                                                                                                                         |
| [M7 Final boss](https://github.com/brugnoni/catacomb-cats2/milestone/8)        | 5-win gate, warm-up Room, boss, ending                                                                          | Beatable by both bots within targets; playtest triaged                                                                                                       |
| [M8 Release candidate](https://github.com/brugnoni/catacomb-cats2/milestone/9) | Save hardening, full balance pass, accessibility, performance, final playtest, tag v1.0                         | Owner signs off                                                                                                                                              |

Each milestone ends with a playable deployed build tagged `v0.N` (history only; every merge to main deploys), a balance report, a short playtest script for the owner and partner, and their notes triaged into tickets.

## User Stories

**Player: combat**

1. As a player, I want every Companion to have its own 3 energy each turn, so that no cat sits idle because others spent the party's AP.
2. As a player, I want unspent energy to be lost at the end of a Companion's turn, so that each turn is a fresh decision rather than banking.
3. As a player, I want skill costs and per-turn limits to stay as they are, so that what I learned still applies.
4. As a player, I want enemy intents, threat threads and Taunt to keep working, so that I can still plan around what enemies will do.
5. As a player, I want energy shown on each Companion's card and in the skill bar, so that I always know what I can still do this turn.
6. As a player, I want skills that used to grant party AP (such as Moonwell) to grant energy to an ally instead, so that they still make sense.
7. As a player, I want every Companion to have something worthwhile to do on most turns, so that no cat feels like dead weight.
8. As a player, I want invalid actions to explain why and spend nothing, so that misclicks never cost me.

**Player: Boons**

9. As a player, I want to choose 1 of 3 Boons after each won fight, so that my party grows during a Run.
10. As a player, I want each Boon to upgrade a skill my party actually has equipped, so that every offer is relevant.
11. As a player, I want Boons in Common, Rare and Epic rarity, so that some offers feel exciting.
12. As a player, I want to see exactly what a Boon changes before picking it, so that I can plan a build.
13. As a player, I want Boons to show on the skill they upgrade during combat, so that I remember what I picked.
14. As a player, I want Boons to last the Run only, so that each Run starts fresh and plays differently.
15. As a player, I want Mei's heals to be able to overflow into shields through a Boon, so that a healer build has a proactive path.

**Player: Skill pools**

16. As a player, I want 6 skills per Companion (2 free, 4 to unlock), so that each cat supports several playstyles.
17. As a player, I want to equip 2 skills per Companion before a Run, so that loadout choice still matters.
18. As a player, I want new skills to open different playstyles rather than bigger numbers, so that unlocking feels like a new option.

**Player: Run map**

19. As a player, I want to see the Expedition as a small map before I start, so that I can plan my route.
20. As a player, I want to choose a branch before each fight, so that I decide between risk and reward.
21. As a player, I want a Campfire stop where I can rest or upgrade a Boon, so that I can recover or invest.
22. As a player, I want Event stops with a choice and a risk, so that Runs have surprises and stories.
23. As a player, I want Treasure stops that give loot or a Relic, so that some branches are a reward in themselves.
24. As a player, I want Elite fights (the old dangerous Path) that guarantee a Relic, so that taking the hard road pays off.
25. As a player, I want retreat and reload never to re-roll the map, offers or loot, so that I cannot cheat by reloading.
26. As a player, I want a Run to stay about 20–25 minutes, so that it fits an evening session.

**Player: loot and economy**

27. As a player, I want Gear with Common, Rare and Mythic rarity found in fights, Treasure and Vendors, so that loot is exciting.
28. As a player, I want two Gear slots per Companion, so that I can build each cat during a Run.
29. As a player, I want Gear to last the Run only, so that loot stays exciting in every Run.
30. As a player, I want Relics as party-wide passives offered after Elites and the boss, at Treasure and at Vendors, so that they feel special and menus stay few.
31. As a player, I want a Vendor with random stock, including rare and mythic items, Boons and services, so that gold has a use in every Run.
32. As a player, I want gold earned and spent inside a Run and lost at its end, so that I spend it rather than hoard it.
33. As a player, I want to earn Fishbones every Run, more the deeper I get and some even on defeat, so that every Run moves me forward.
34. As a player, I want to spend Fishbones in camp on skills, new Gear and Relics in the loot pools, camp services and cosmetics, so that I always have a next goal.
35. As a player, I want permanent progress to add options rather than raw stats, so that difficulty stays fair and every unlock feels new.

**Player: content and goals**

36. As a player, I want Moss Warrens to open after 3 Catacombs wins and Bone Vault after 5 Warrens wins, so that I have places to reach.
37. As a player, I want each Expedition to have its own enemies, boss, look and Gear, so that each feels like a new place.
38. As a player, I want a final boss after 5 Bone Vault wins, so that the game has a real ending.
39. As a player, I want the final boss to be a short Expedition (a warm-up Room, then the boss) that I can replay, so that the ending can be revisited.
40. As a player, I want an ending screen after the final boss, so that finishing feels like an achievement.
41. As a player, I want 20–25 Achievements on a camp page, so that I have extra goals.
42. As a player, I want some Achievements to unlock Skins and camp cosmetics, so that they are worth chasing.
43. As a player, I want Normal to be cosy, Hard a challenge and Nightmare for mastery, so that my partner and I can each pick our level.

**Player: feel and clarity**

44. As a player, I want sound effects for hits, heals, shields, picks and menus, so that actions feel responsive.
45. As a player, I want soothing, smooth music loops in camp and in Expeditions, so that the game is pleasant for long sessions.
46. As a player, I want volume and mute controls that are remembered, so that I can play quietly.
47. As a player, I want the tutorial and Field Guide to explain the new loop, so that a newcomer can learn it.
48. As a player, I want every new text in English and Spanish, so that my partner and I can each use our language.
49. As a player, I want new screens to be keyboard and screen-reader friendly, so that accessibility does not regress.
50. As a player, I want placeholder art to look intentional until the final art arrives, so that the game never looks broken.

**Owner and playtesters**

51. As the owner, I want every merge to deploy, so that I can play new work the same day.
52. As the owner, I want each milestone tagged with a short playtest script, so that my partner and I know what to try.
53. As the owner, I want a playtest issue template, so that our notes become tickets easily.
54. As the owner, I want a list of exactly which images each Expedition needs, with prompts from the art direction, so that I can make the art myself.
55. As the owner, I want a reminder about save handling when the game is about 90% done, so that saves are hardened before 1.0.
56. As the owner, I want a committed changelog of every change and deletion, so that I can follow what agents did.

**Agents (the development team)**

57. As an agent, I want each ticket to name its files, acceptance criteria and tests, so that I do not re-explore the codebase.
58. As an agent, I want tickets sized for one session and one PR of under about 300 changed lines, so that work stays reviewable and within usage limits.
59. As an agent, I want to claim a ticket with a comment, so that parallel agents do not collide.
60. As an agent, I want to self-review my diff and auto-merge when CI is green, so that work flows without waiting on the owner.
61. As an agent, I want the hot-spot files and lanes rules, so that two parallel agents do not edit the same files.
62. As an agent, I want enemy behavior, Boons, Gear, Relics, Events and map nodes as data, so that new content is cheap to add.
63. As an agent, I want save format changes to bump the version and migrate when cheap, so that I can move fast while saves do not matter yet.

**Balance**

64. As the owner, I want a casual bot that plays like a normal player, so that Normal can be tuned to about 85% wins.
65. As the owner, I want a tryhard bot that searches for the best moves and builds, so that the top end stays beatable but not trivial.
66. As the owner, I want exploit tests in CI, so that no infinite loop or dominant combination slips into a release.
67. As the owner, I want both bots to use Boons, Gear, Relics, the map and the Vendor, so that balance reflects the real game.
68. As the owner, I want a committed balance report regenerated each milestone, so that I can see how difficulty moved.

## Implementation Decisions

**Process (M0)**

- Tracker: GitHub Issues grouped by Milestones M0–M8, with triage labels plus `spec` and `map`. This issue is the roadmap spec; M0 commits it to the repository as the roadmap document.
- A committed changelog at the repository root replaces the git-ignored one: one line per PR, including deleted branches and files.
- CLAUDE.md is rewritten for autonomy: agents build, self-review (the project review skill), open the PR and enable auto-merge; CI is the gate. They stop and ask only before deleting anything that would lose documentation, or anything that would touch the owner's computer or exceed the plan's limits. Dependencies, CI, balance and save changes no longer need approval but must be named in the PR description and the changelog.
- Agents run on Sonnet 5.5 at medium effort. At most 2 run at once. Targeted tests while working, the full check once before merge.
- The owner starts each ticket session by hand at first; a scheduled task that picks the next ticket comes later, once the usage per ticket is known.
- Browser tests must run in cloud sessions whose preinstalled Chromium differs from the pinned Playwright browser (an executable path override when the pinned one is missing).
- The pre-commit hook must be executable in a fresh clone.
- Enemy behavior moves fully to data (actions, cycles, phases, special rules) so new enemies need no engine code.
- At the end of each milestone a QA session runs a broader review and the balance report.

**Engine (all milestones)**

- The pure engine behind the rules API stays the single seam for rules. New public actions join that API: picking a Boon, choosing a map node, buying at a Vendor, resolving an Event choice, resting or upgrading at a Campfire, equipping Gear, spending Fishbones. Invalid actions return the same object and spend nothing.
- **Energy:** the shared AP pool becomes per-Companion energy, 3 at the start of the Companion's own turn, lost at its end. Skill costs (1–3) and per-turn use limits are unchanged. The turn ends automatically when a Companion has no usable skill. Effects that granted AP are redesigned case by case into energy effects; each redesign is recorded in the handoff document.
- **Boons:** data per Companion (about 8 each, Common/Rare/Epic), each modifying one skill or a Companion rule. Offered 3 at a time after each won fight, weighted by rarity, drawn from their own seeded stream so they never disturb enemy targets, crits or loot. Stored on the Run. They replace the flat +1 damage after Rooms 1 and 2.
- **Skill pools:** 6 per Companion (2 free, 4 unlocked), 2 equipped. Internal ids of Companions, skills and effects never change.
- **Map (M2):** an Expedition is a fixed spine of fight, fight, boss, with a two-way branch before each fight leading to a stop (Vendor, Campfire, Event, Treasure) or an Elite. Node layout and rewards come from the Run's saved loot seed, so retreat and reload cannot re-roll them. The Path choice becomes the Elite branch.
- **Relics** move from "before every Room" to after Elites and the boss, Treasure and Vendors.
- **Gear (M3):** replaces Trinkets. Data with rarity, slot rules and the Expedition whose pool it belongs to. Two slots per Companion, Run only. Meta unlocks add Gear and Relics to their pools.
- **Currencies (M3):** Run gold on the Run; Fishbones on permanent progress. The payout rule stays a single function, claimed once per Run.
- **ADR 0002 stays:** permanent progress grants options only. No permanent stat upgrades.
- **Achievements (M4):** a pure check of permanent progress and Run records against data-defined conditions, stored in progress; rewards are cosmetic.
- **Audio (M4):** sound effects synthesized with the Web Audio API from the engine's combat events; 2–3 CC0 music loops with licenses recorded; volume and mute stored with the language setting, not with progress.
- **Expeditions (M5–M7):** Moss Warrens and Bone Vault become selectable with the existing unlock rules (3 and 5 wins); the final boss Expedition unlocks after 5 Bone Vault wins on any Difficulty.
- **Saves:** the format may change freely until M8. Each change bumps the version and adds a migration when cheap; otherwise a reset is acceptable. M8 hardens saves.
- **Art:** placeholders recolor existing art until the owner supplies images made from the art direction. Each Expedition milestone includes a human ticket listing every image it needs, with prompts.
- **Text:** every visible text goes through translation with a Spanish entry; engine messages get translation rules.

**Bots (M1, extended each milestone)**

- The simulator's medium bot becomes the **casual** bot; its lookahead planner becomes the **tryhard** bot. Both learn every new skill, Boon, Gear, Relic, node and Vendor choice as it lands.
- Targets on Normal: casual bot about 85% wins (each trio within a sensible band), 3–5 rounds per Room, up to 6 for the boss; every trio can win. Hard and Nightmare get lower casual targets; the tryhard bot must not win every Run on Nightmare.
- **Exploit checks** fail CI: no infinite energy, draw or damage loop (a per-turn action cap); no single Boon, Gear or Relic combination raising the tryhard bot's win rate far above the rest; no fight the tryhard bot wins without ever taking damage; every fight ends within a round cap.
- Balance is measured with luck off and 12 or more seeds; a committed balance report is regenerated by one command.

## Testing Decisions

- **Good tests check observable outcomes, not implementation:** call a public action on a seeded Run and assert on the returned state, the events and the log. Invalid actions are asserted to return the very same object. No tests of private helpers or internal data shapes.
- **Three seams, no new ones:**
  1. **The rules API** (the pure engine facade): almost every test. Energy, Boons, map nodes, Vendor, Events, Campfire, Gear, currencies, Achievements, unlocks, save parsing and migrations.
  2. **The balance simulator:** the casual and tryhard bots play whole seeded Runs; balance targets and exploit checks are tests here.
  3. **Browser tests** of the built game, with seeds and luck fixed through the existing window hooks: only the flows a player sees (map, picking a Boon, Vendor, Achievements page, mute) plus accessibility checks for each new screen.
- Audio is tested through the combat events it maps to; actual sound output is off under test.
- Each save format change adds a migration test at the save loader.
- Bugs are fixed with a failing regression test first. Gameplay changes need meaningful tests.
- **Prior art:** the engine rule tests (game, skill pool, Trinket, Tuntun skills tests) for the rules API; the simulator tests for balance; the existing Playwright game, difficulty, tutorial and accessibility specs for the browser; the storage tests for saves; the translation test for missing Spanish keys.

## Out of Scope

- A deckbuilder combat system (explored separately in a new project).
- Mobile, touch or small screens.
- Any backend, accounts, telemetry, cloud saves or online leaderboards.
- Monetization, store releases (itch.io, Steam) and desktop wrappers.
- Permanent stat upgrades (ADR 0002).
- Banking unspent energy between turns or rounds (tested before and dropped).
- Longer Runs: Expeditions stay two Rooms and a boss plus map stops.
- Separate preview deployments or release gating: every merge to main deploys.
- Agents generating raster art: the owner supplies final images.
- Save compatibility before M8.

## Further Notes

- **Terminology:** "Gear" replaces "Trinket", "Boon", "Fishbones", "Vendor", "Campfire", "Event", "Treasure", "Elite" and "energy" are new terms. M0 or the first ticket that introduces each adds it to the glossary (the glossary's "AP" entries change with energy).
- **Hot spots** for parallel agents remain the units, Spanish UI text, progression and style files; tickets touching them should not run in parallel.
- **Usage:** the first round of tickets is run by hand to measure usage per ticket; the plan for a scheduled task is revisited after M0.
- **Reminder:** at about 90% (M8), remind the owner that save handling needs attention.
- **Art brief:** the art direction document holds the style rules and prompts; Expedition milestones list the exact images needed.
- **Prior findings** that motivate this plan are in the game health audit and the balance report (no endgame, flat Rooms 1–2, idle Companions, bots blind to Relics and Trinkets).
