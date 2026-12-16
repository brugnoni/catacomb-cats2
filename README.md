# Catacomb Cats

Personal browser roguelite. React + TypeScript + Vite. No company data or integrations.

## Development

Use Node 24 LTS and pnpm. Run `pnpm install`, `pnpm exec playwright install chromium`, then `pnpm dev`.
`pnpm check` runs formatting, lint, types, unit/integration tests, production build and browser E2E. Git pre-commit runs the same command. The slow exploit simulations (`*.sim.test.ts`) run only in CI, or locally with `SIM=1`. Never bypass failing checks.

If dependencies are already installed, you can also start the game with `npm run dev`; this does not require pnpm on your terminal PATH. Open the local URL printed by Vite and keep the terminal running. Stop it with Ctrl+C.

Installing dependencies and running the full quality gate still require the pinned pnpm version from package.json. Do not run npm install or create a second lockfile.

Progress is stored only in this browser. Closing a dungeon loses that run. Banked Fishbones and Trinkets remain after defeat, and a defeat also pays 25% of the Room Fishbones of the cleared Rooms. No cloud backup.

## First expedition

Select three of five cats. Equipment has one slot per cat; assigning an owned item moves it from its previous owner. Choose Empty slot to remove it. There are four Trinkets, each changing a rule: Thorn ring, Pocket lantern, Snack bag and Brave bell.

Every cat has a basic attack and a pool of skills: two are free, the others cost 120 Fishbones, and you equip two per cat before a Run. Nothing is trained or levelled: there are no stat ranks, Hearth blessing, mastery or XP, and a cat's numbers are its base values plus the rule its Trinket changes.

Each round uses a global initiative queue. Each Companion gets 3 energy when its own turn begins and loses what it leaves unspent when the turn ends. Each 1-energy skill is limited to three uses per turn; each 2-energy skill to two. Some skills impose tighter per-turn or per-room limits. Guard and Inspired cannot be stacked. Full-duration effects reject duplicate player casts without spending energy or uses; once their duration drops they can be refreshed. A refresh sets both the duration and the new cast’s amount, minus any curse on the receiver. Inspired boosts damage, healing and Guard, but not energy, taunt or another blessing. Status values and remaining turns are visible in combat.

Mei’s 3 energy skills offer two choices (Circle of renewal is bought, and she carries it instead of one of her free skills): heal all living allies, or select a fallen ally and revive them at 60% maximum HP (rounded up). Only revival has a cooldown: after casting it, revival is unavailable for her next two own turns and returns on her third. Party healing and her regular single-target heal remain available subject to energy and per-turn use limits. Revived allies act from the next round. Tuntun's Cinder jab has no cooldown; Flame paw has a two-turn cooldown (ready again on his third own turn after use) and Sweeping embers a one-turn cooldown. Cooldowns reset between rooms.

Clearing either of the first two rooms revives fallen cats at ceil(25% maximum HP), minimum 1. Boss victory fully heals and revives the entire party, clears combat effects and leaves the next expedition ready at full HP. A full-party defeat never revives anyone. In the first two rooms, cats that survived recover up to 8 HP and the team gains +1 run damage; revived cats do not also receive the 8 HP. Gold and discovered items remain carried Expedition Loot until the final boss is defeated, which banks them in full. A defeat pays only 25% of the Room gold of the cleared Rooms (rounded down); retreat or reloading pays nothing; banked progress remains.

Only The Catacombs is offered and every run meets its base enemies; nothing the player owns makes them stronger.

## Architecture and workflow

Working rules are in [CLAUDE.md](CLAUDE.md) and the code layout in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Browser failure traces are retained under test-results; open them with `pnpm exec playwright show-trace <trace.zip>`.

Git hooks install (and become executable) during pnpm install; verify `git config core.hooksPath` returns `.githooks`. CI additionally audits dependencies and scans secrets; CodeQL and Dependabot configuration are included. The public remote is github.com/brugnoni/catacomb-cats2; `ci.yml` publishes to GitHub Pages only after every check passes.

This is a desktop vertical slice with raster pixel artwork and initial balance. CI targets Node 24 LTS; local verification may use compatible Node 26. Dependency versions are captured in pnpm-lock.yaml. See SECURITY.md for browser storage and future hosting boundaries.

## Visual assets

Scene backgrounds and a transparent 5×2 character atlas live in `public/art/`. See `public/art/ART_DIRECTION.md` for direction, generation provenance and prompt specifications. UI uses locally bundled pixel fonts. `outputs/lobby.png` and `outputs/combat.png` are review captures.

## Rules and feedback

The top navigation FAQ opens the Field Guide without discarding the current expedition. It explains skills, costs, limits, Inspired, enemy blessings/curses, room recovery, and carried rewards. Field Notes records actual numeric outcomes. Selected-enemy previews distinguish modified power, armor, Guard and actual HP damage. Attacks retain a living enemy target within the same cat turn; support actions, End turn, automatic turn changes, defeated targets and room results clear selection. Timed effects tick only at the affected unit’s turn starts. A Companion with no usable skill left passes its turn automatically. The Tutorial is back (12 steps, ticket #76); the Field Guide stays hidden until its rewrite (ticket #77). Status icons above each unit show game-styled tooltips on hover or keyboard focus. Full-health healing and redundant full-duration buffs are blocked. Room rewards remain carried until the Run ends in boss victory or defeat; they are displayed separately from banked progress.

The healer is displayed as Mei. Her internal `clover` ID remains stable to preserve existing saves.

## Portable project and continuation

Start with [docs/TRANSFER.md](docs/TRANSFER.md) to move the project to another computer, install without global pnpm and transfer browser progress. [docs/HANDOFF.md](docs/HANDOFF.md) records the design, final decisions and next requested iterations. The portable ZIP and SHA-256 manifest are under `outputs/transfer/`.

The project-owned skills, hidden workflow/hook configuration, final assets, initial character draft, font licenses, tests and documentation are included. No global Codex configuration or company data is required. Tool availability in a new Codex installation is separate from project files.

## Play online

The game is deployed to GitHub Pages on every push to `main`: https://brugnoni.github.io/catacomb-cats2/. Progress is stored in each visitor's own browser (`localStorage`) and is not shared between devices.

## Languages

The game is available in English and Spanish. The first visit asks for a language; the Language menu in the top bar changes it at any time. See docs/HANDOFF.md for how translations are organized.
