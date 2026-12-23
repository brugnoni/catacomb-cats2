# Playtest script: M7 The Final Hall (v0.7)

Play at https://brugnoni.github.io/catacomb-cats2/ on a desktop browser. About 40 minutes for two people. Note anything that confuses, bores or breaks, then send the notes to the owner, who triages them into tickets (see `docs/agents/ISSUE_TRACKER.md`).

The Final Hall opens after 5 Bone Vault wins, Bone Vault after 5 Moss Warrens wins, and Moss Warrens after 3 Catacombs wins. To skip them, ask the owner for an exported save that has them and load it with **Import progress** in the camp.

## Before you start

- Use a fresh browser profile or a private window, so your own save is not replaced by an import.
- Play in one language first; switch and look at the new texts in the other.

## 1. Expedition selector (3 min)

1. With fewer than 5 Vault wins, look at the Expedition choice. The Final Hall should be locked and show your progress (for example 2/5).
2. With 5 wins, choose The Final Hall. Check the camp heading changes to it and that it shows two chambers and one crown.
3. Reload the page. The Hall should still be chosen.

Questions: Is it clear how to open the locked Hall?

## 2. A Hall Run on Normal (20 min)

1. Start a Run on Normal with your usual party. Check the golden hall background and the gold sentry, squire and imp look different from the Vault.
2. **Warm-up.** The first Room is a short fight with three foes. After it the map offers only an Elite or a Treasure.
3. **Boss.** Dr. Soggybottom, the Vacuum Vet, fights with a Bone squire. Watch his intent: he curses a cat, warns, then lands a "Cold shower". Once he drops to half HP he should announce "Call a Rubber duck" and a duck joins the fight.
4. **Ending.** After winning, an ending screen shows "THE END", a short text and a Fishbones payout (200 extra on the first win only). The button returns to camp.

Questions: Did the boss feel like a finale? Was the Cold shower readable and answerable? Did the warm-up leave you too hurt, or too fresh?

## 3. After the win (5 min)

1. In the camp, the Hall should show a "Finished" badge.
2. Open the cat skins: every cat should now offer the Gilded Skin (Gilded Knight, Witch, Rogue, Healer, Brawler). It is not sold in the shop.
3. Open **Achievements** and find "Squeaky clean" (win the Hall) and "Soaked to the bone" (win it on Hard or Nightmare).
4. Win a second time. The ending screen should not pay the 200 Fishbones again.

Questions: Does finishing the Hall feel rewarding?

## 4. Hard or Nightmare (optional, 15 min)

Play one Hall Run on Hard or Nightmare. Hard swaps the boss Room's Bone squire for a Bone sentry; Nightmare adds a Spore imp to the boss Room. The casual bot wins about 56-63% of Normal, 36-41% of Hard and 18% of Nightmare (see `outputs/BALANCE_RESULTS.md`). Check it feels steeper but not unfair.

## 5. Spanish (3 min)

Switch to Spanish and read the Expedition selector, the ending screen, the boss name (Dr. Culomojado), "Llamar a un Patito de goma", the two Achievements, the Gilded Skin names and the Field Guide entry "What is new in The Final Hall?".

## Report

For each problem: what you did, what you expected, what happened, and the screen. Mark balance or taste feelings ("too hard", "ending too short") separately from bugs.
