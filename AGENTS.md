# AGENTS.md

## Game content

Never assume character facts or numerical values. Verify each one against a reliable source for the relevant game version before using it, and cite the source. Prefer in-game data or official documentation. If sources conflict or a detail cannot be verified, flag the uncertainty and leave it unresolved rather than guessing.

Adding or wiring up a ZZZ W-Engine: follow `libs/zzz/docs/adding-a-wengine.md` (steps, generators, positional-param gotcha).

## Releasing

Releases and the public site follow `RELEASING.md`. Tags are `vX.Y.Z`; ignore the inherited upstream tags.

## Agent skills

### Issue tracker

GitHub Issues on `hiranaka99/zzz-optimizer` (never upstream `frzyc/genshin-optimizer`), via `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Multi-context: root `GLOSSARY-MAP.md` points at one glossary per library area under `libs/`. See `docs/agents/domain.md`.
