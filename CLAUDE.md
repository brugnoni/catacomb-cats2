# CLAUDE.md

Source of truth for how software is built in Catacomb Cats, for agents and people. A rule lives here once; other files link to it. If another document disagrees with this one about process, this one wins; about game behavior, the code (`src/game.ts`, `src/progression.ts`) wins. Fix the stale document when you notice it.

Personal browser roguelite: React 19, TypeScript, Vite, Node 24. Public repository, deployed to https://brugnoni.github.io/catacomb-cats2/. It is the MVP rebuild of github.com/brugnoni/catacomb-cats, which stays as it is: never push there.

## Read when

| Before                                           | Read                                                |
| ------------------------------------------------ | --------------------------------------------------- |
| Changing code                                    | `docs/ARCHITECTURE.md`                              |
| Changing gameplay or balance                     | `docs/HANDOFF.md` (accepted decisions and behavior) |
| Naming anything in code, UI or replies           | `GLOSSARY.md`                                       |
| Reworking a past decision                        | `docs/adr/`                                         |
| Touching saves, CSP, dependencies, CI or hosting | `SECURITY.md`                                       |
| Writing specs or tickets                         | `docs/agents/`                                      |

Markdown files are named `UPPER_SNAKE_CASE.md`, including files a skill generates. ADRs keep `NNNN-slug.md`, and names a tool requires (`SKILL.md`) stay as the tool expects.

## Workflow

Agents work autonomously, one ticket at a time. CI is the gate, not an approval question.

1. **Claim.** Read the ticket, run the overlap check (see Parallel agents), comment on the issue to claim it, and work on a branch. Never commit to `main`.
2. **Understand.** If the ticket is ambiguous, make the most reasonable choice and say so in the PR; ask the owner only for the stop-list items.
3. **Build.** Reuse the codebase, then the platform, then a dependency already installed. Fix a bug with a failing regression test first; gameplay changes need meaningful tests. Run targeted tests while working.
4. **Verify.** `pnpm check` once before merge; visible changes are also checked in the browser.
5. **Self-review** the branch diff with `.agents/skills/catacomb-review`.
6. **Publish.** Merge `origin/main` into the branch, rerun `pnpm check` if it changed, push, open the PR with `Closes #N` and enable auto-merge: `gh pr merge <number> --auto --squash`. GitHub merges when CI is green. No approval question.
7. **Confirm** the deploy succeeded, if the session is still open.

Stop and tell the owner if the merge conflicts, a check fails and cannot be fixed within the ticket, or the overlap check shows another agent touching the same files.

### Stop-list (ask the owner first)

- Deleting anything that would lose documentation.
- Anything that touches the owner's computer.
- Anything that would exceed the Claude Pro plan's limits.

Everything else proceeds without asking. Dependency, CI, hook, permission, balance, game-rule and save-format changes need no approval, but the PR description and `CHANGELOG.md` must name them.

### Models and usage

Agents run on Sonnet 5.5 at medium effort, at most 2 at once. Be token-efficient: read only what the ticket needs, run targeted tests while working and the full check once before merge.

### Done means

- Tests cover the change.
- `pnpm check` passes.
- Visible text exists in English and Spanish.
- Docs the change made wrong are updated.
- `docs/HANDOFF.md` describes any change in behavior or accepted decision, in the same PR.
- Visible changes were verified in the browser.
- `CHANGELOG.md` has one line for the PR, including any deleted branch or file.
- The report says what was not checked.

### Pull requests

One PR does one thing. Aim for under about 400 changed lines (a guide, not a limit). The description says what, why and how it was tested, and starts with `Closes #N`.

### Commits

A brief subject line, then a short description. No `Co-Authored-By` or other attribution lines, in commits or PRs.

### If production breaks

Revert the PR first, then fix calmly. Before reverting a change that touched saves, check that the older version can read saves written by the newer one.

## Commands

`pnpm` is often not on PATH; use the pinned version through npm:

```
npm exec --yes --package=pnpm@11.25.0 -- pnpm <script>
```

- `pnpm install --frozen-lockfile`, then `pnpm exec playwright install chromium` once
- `pnpm dev`: Vite on http://127.0.0.1:5173
- `pnpm format`, then `pnpm check` (format, lint, types, unit tests, build, browser tests). Local runs skip the exploit simulations (`*.sim.test.ts`); CI runs them, `SIM=1` runs them locally
- One unit file: `pnpm exec vitest run src/game.test.ts` (one test: `-t "name"`)
- One browser test: `pnpm exec playwright test -g "name"` (run `pnpm build` first)

The pre-commit hook (executable in a fresh clone; `pnpm install` also sets its mode) runs `pnpm check` (format check only for documentation-only commits). Never bypass it or suppress a finding to make it pass.

## Dependencies

- A new one is the last resort. Name what it is for, its license, how maintained it is and its size in the PR description.
- Only `pnpm`, one lockfile, committed with the change.
- One major version upgrade per PR.
- GitHub Actions are pinned to a commit SHA with the version in a comment.

## Security

- The repository is public: never commit secrets, personal data or anything private.
- Personal project: never access or reuse company information, code, credentials or integrations.
- No backend, telemetry or remote services; those need a new threat review.
- One remote (`origin`, github.com/brugnoni/catacomb-cats2). Never force-push `main`. Deploy only to GitHub Pages through `.github/workflows/ci.yml`.
- Never write to `localStorage` of `http://localhost:5173` in a shared browser: it holds the user's real save of the original game. Storage keys here start with `catacomb-cats2.`. Seed saves on `127.0.0.1` or in Playwright.

## Code rules

- Game rules stay in the pure engine, independent of React.
- Internal ids (`clover` is Mei, `pip` is Pursian, `ember` is Tuntun, ability and effect ids) never change. Saves are versioned; keep migrations.
- Every visible text goes through `t()` with a Spanish entry.
- Balance values and their descriptions agree.
- Code, identifiers, commits and all documentation are in English (game translations live in `src/es/`).
- Generate images only when asked.

## Decisions

Write an ADR in `docs/adr/` only when a decision is hard to reverse, surprising without context and the result of a real trade-off.

## Parallel agents

One ticket = one branch = one PR, worked by one cloud agent in its own clone. There is no shared primary checkout.

- **Planning chats** (grilling, specs, tickets) write GitHub issues and nothing else; they need no branch.
- **Claim by comment.** Before the first edit run `gh pr list --state open` and read the issue comments; compare the files you expect to change with `git diff --name-only origin/main...<branch>` of open PRs. If another PR or claimed ticket touches one, stop and tell the owner. Otherwise comment on the issue to claim it. Repeat if the plan grows. Never edit another agent's branch.
- Hot spots: `src/engine/units.ts`, `src/es/ui.ts`, `src/progression.ts`, `src/styles/*.css`.
- Branch from `main`; stack on another branch only when B needs A's code, at most 3 deep.
- A behavior-free move or rename of shared files is its own short ticket: start it when no open PR touches them, merge it first, then every branch merges `main`.
- `CHANGELOG.md` (repository root) gets one line per PR: date, title, PR number, and any deleted branch or file. If two PRs conflict there, keep both lines.
- Each PR edits `docs/HANDOFF.md` itself; if two conflict there, keep both entries.
- `pnpm stack` (`scripts/stack.mjs`) is optional local tooling for the owner's own machine.

## Saves

The save format may change freely until milestone M8; bump the version and migrate when that is cheap. Never change storage keys without naming it in the PR.

## Agent skills

- Issue tracker: GitHub Issues and Milestones, see `docs/agents/ISSUE_TRACKER.md`.
- Triage labels: `docs/agents/TRIAGE_LABELS.md`.
- Domain docs: `GLOSSARY.md` and `docs/adr/`, see `docs/agents/DOMAIN.md`.
- Project skills: `.agents/skills/catacomb-feature` and `.agents/skills/catacomb-review`.
