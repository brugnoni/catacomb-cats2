# Playtest script: M6 Bone Vault (v0.6)

Play at https://brugnoni.github.io/catacomb-cats2/ on a desktop browser. About 45 minutes for two people. Note anything that confuses, bores or breaks, then send the notes to the owner, who triages them into tickets (see `docs/agents/ISSUE_TRACKER.md`).

Bone Vault opens after 5 Moss Warrens wins, and Moss Warrens after 3 Catacombs wins. To skip them, ask the owner for an exported save that has them and load it with **Import progress** in the camp.

## Before you start

- Use a fresh browser profile or a private window, so your own save is not replaced by an import.
- Play in one language first; switch and look at the new texts in the other.

## 1. Expedition selector (3 min)

1. With fewer than 5 Warrens wins, look at the Expedition choice. Bone Vault should be locked and show your progress (for example 2/5).
2. With 5 wins, choose Bone Vault. Check the camp heading changes to it.
3. Reload the page. Bone Vault should still be chosen.

Questions: Is it clear how to open the locked Vault?

## 2. A Vault Run on Normal (25 min)

1. Start a Run in Bone Vault on Normal with your usual party. Check the stone door background and the skeleton, bat, imp and wisp art look different from the Catacombs and Warrens.
2. **Shatter.** Watch the Bone sentry. In some rounds it declares "Shatter Guard" at a cat (red thread). Give that cat a Guard first: the Guard should be gone before the hit lands, so the hit does full damage. Use Taunt and check it moves the Shatter like an attack.
3. **Events.** Choose an Event stop when the map offers one. It should be one of the four Vault Events (ossuary, coffin, lantern, crown). Try a roll and a fixed choice.
4. **Gear.** Look at the Gear that drops or that a Vendor sells. Bone whistle, Rib plate, Femur club, Lantern charm, Captain's crest and Vault key are found only here.
5. **Boss.** In the last Room the boss is shown as the Bone captain (it is a Bone sentry). Knock out an ally of the captain, then bring the captain to half HP. At the start of the next round it should announce "Reassemble", then raise every fallen ally at half HP, once. The Room is won only when all of them stand fallen.

Questions: Is Normal Vault harder than the Warrens but still fair? Did Shatter feel readable and answerable? Did Reassemble feel like a turn in the fight, or like a trick?

## 3. Achievements (5 min)

1. In the camp, open **Achievements** and find the three Vault ones: a first win there, a win there on Hard, and a win there with no Companion falling.
2. After a Vault win, look for the unlock notice. Vault Achievements give no decoration, since decorations are hidden for now.

Questions: Is each condition clear?

## 4. A Vault Run on Hard or Nightmare (optional, 15 min)

If Hard or Nightmare is open, play one Vault Run on it. Hard swaps a Bone caller into the last two Rooms; Nightmare adds a foe in Rooms 2 and 3. Check the difficulty feels steeper but not unfair. The casual bot wins about 66-73% of Normal, 60% of Hard and 21-24% of Nightmare (see `outputs/BALANCE_RESULTS.md`).

## 5. Spanish (3 min)

Switch to Spanish and read the Expedition selector, the Shatter and Reassemble labels, the Vault Events, the six Vault Gear pieces, the Vault Achievements and the Field Guide entry "What is new in Bone Vault?".

## Report

For each problem: what you did, what you expected, what happened, and the screen. Mark balance or taste feelings ("too hard", "Shatter too strong") separately from bugs.
