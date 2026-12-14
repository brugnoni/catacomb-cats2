# Issue tracker: GitHub Issues

Specs, tickets and playtest notes live in GitHub Issues on `brugnoni/catacomb-cats2`, grouped by Milestones. Every agent, cloud or local, reads and claims from there. The repository is public: never put secrets, personal data or anything private in an issue.

Use `gh api` (REST) for every operation; GraphQL and `gh issue` may be unavailable.

## Conventions

- **Milestones** are the roadmap phases (`M0 Foundation`, `M1 Combat core`, ...), described in `docs/ROADMAP.md`. Every ticket belongs to one.
- **Spec**: one issue per feature or milestone, labelled `spec`. Its body is the spec. When the spec defines the roadmap, it is also committed as `docs/ROADMAP.md`.
- **Ticket**: one issue per unit of work, sized for one agent session and one PR (under about 300 changed lines). The body names the parent spec (`Spec: #N`), the files to change, the acceptance criteria and the tests.
- **Triage state** is a label from `TRIAGE_LABELS.md`.
- **Blocking**: a `Blocked by: #N, #M` line near the top of the body. A ticket is unblocked when every issue it lists is closed.
- **Comments and history** are issue comments.

## When a skill says "publish to the issue tracker"

Create a GitHub issue:

```
gh api repos/brugnoni/catacomb-cats2/issues -f title='<title>' -f body='<body>' -f 'labels[]=<label>' -F milestone=<number>
```

Find milestone numbers with `gh api repos/brugnoni/catacomb-cats2/milestones`.

## When a skill says "fetch the relevant ticket"

`gh api repos/brugnoni/catacomb-cats2/issues/<number>`, and its comments at `.../issues/<number>/comments`. The user normally passes the number.

## Claiming and closing

- **Frontier**: open issues labelled `ready-for-agent`, unblocked and unassigned, in the current Milestone; lowest number first.
- **Claim**: comment `Claimed by <branch>` before any work, so a parallel agent skips it.
- **Close**: the PR body says `Closes #N`, so the merge closes the ticket.

## Wayfinding operations

Used by `/wayfinder`. The **map** is an issue labelled `map` (Notes / Decisions so far / Fog); each **child** is an issue whose body starts with `Map: #N`, a `Type:` line (`research`/`prototype`/`grilling`/`task`) and any `Blocked by:` line. Claim and close as above; on closing, append the answer as a comment and add a one-line pointer to the map's Decisions so far.
