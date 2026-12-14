# AGENTS.md

## Game content

Never assume character facts or numerical values. Verify each one against a reliable source for the relevant game version before using it, and cite the source. Prefer in-game data or official documentation. If sources conflict or a detail cannot be verified, flag the uncertainty and leave it unresolved rather than guessing.

Adding or wiring up a ZZZ W-Engine: follow `libs/zzz/docs/adding-a-wengine.md` (steps, generators, positional-param gotcha).

### Game data dump (ZenlessData)

For in-game behaviour that skill text and guides leave open (per-hit damage types, level formulas, what a Mindscape targets), search the ZenlessData dump.

- **Where**: a shallow clone of the latest dump lives at `C:\Coding\ZenlessData`, outside the repo and every worktree, so all sessions share it. If it is missing, clone it with `git clone --depth 1 https://git.mero.moe/dimbreath/ZenlessData.git` (about 1.6 GB). Don't use the `libs/zzz/dm/ZenlessData` submodule for research: it is pinned to a 1.7.0 dump.
- **Version**: the commit subject names the build, e.g. `CNPRODWin3.4.0_…`. Check it matches the game version you need. To update, run `git fetch --depth 1 origin master && git reset --hard origin/master` in the clone.
- **Layout**:
  - `Data/_unsorted/<Agent>_*.json` holds readable ability configs. For example, `<Agent>_Talent_0N.json` is Mindscape N, `<Agent>_MathSkill.json` holds scaling expressions, and bullet, emitter and summon files cover individual hits.
  - `FileCfg/*TemplateTb.json` holds the game tables. Their field names are obfuscated and change between builds, so match rows by IDs and values, not by key names.
  - `TextMap/TextMap_ENTemplateTb.json` maps text IDs to English.
- **Caveat**: `AbilitySpecials` values can be placeholders (0, 9999) that the game fills in elsewhere. Cross-check numbers against HakushinData (`libs/zzz/dm/HakushinData`) before trusting them.
- **Citing**: cite the commit and path as a permalink, e.g. `https://git.mero.moe/dimbreath/ZenlessData/src/commit/<sha>/Data/_unsorted/<file>.json#L<a>-L<b>`.

## Releasing

Releases and the public site follow `RELEASING.md`. Tags are `vX.Y.Z`; ignore the inherited upstream tags.

## Agent skills

### Issue tracker

GitHub Issues on `hiranaka99/zzz-optimizer` (never upstream `frzyc/genshin-optimizer`), via `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Multi-context: root `GLOSSARY-MAP.md` points at one glossary per library area under `libs/`. See `docs/agents/domain.md`.
