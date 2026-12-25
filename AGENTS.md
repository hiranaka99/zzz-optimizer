# AGENTS.md

## Game content

Never assume character facts or numerical values. Verify each one against a reliable source for the relevant game version before using it, and cite the source. Prefer in-game data or official documentation. If sources conflict or a detail cannot be verified, flag the uncertainty and leave it unresolved rather than guessing.

Adding or wiring up a ZZZ W-Engine: follow `libs/zzz/docs/adding-a-wengine.md` (steps, generators, positional-param gotcha). For a Bangboo: `libs/zzz/docs/adding-a-bangboo.md`.

### Game data dump (ZenlessData)

For in-game behaviour that skill text and guides leave open (per-hit damage types, level formulas, what a Mindscape targets), search the ZenlessData dump.

- **Where**: a shallow clone of the latest dump lives at `C:\Coding\ZenlessData`, outside the repo and every worktree, so all sessions share it. If it is missing, clone it with `git clone --depth 1 https://git.mero.moe/dimbreath/ZenlessData.git` (about 1.6 GB).
- **Update first**: before using the dump, run `powershell.exe -NoProfile -Command '& $env:LOCALAPPDATA\ZZZ-Optimizer\Update-ZenlessData.ps1'` with a 10-minute timeout. It takes seconds unless there is a new build. Don't update the clone with git yourself: other sessions share it.
- **Version**: the script's last line names the installed build, e.g. `CNPRODWin3.4.0_…`. Check it matches the game version you need. If the update fails, use the installed build, and tell the user which one it is and why it wasn't updated.
- **Layout**:
  - `Data/_unsorted/<Agent>_*.json` holds readable ability configs:
    - `<Agent>_UniqueSkill.json` is the Core Passive and `<Agent>_MathSkill.json` the Additional Ability. Their `Expression` strings show the real formulas, e.g. whether a conversion is floored, and `property(X)` versus `property(X_Battle)` tells initial from in-combat stats.
    - `<Agent>_Talent_0N.json` holds the Mindscapes that have effects, numbered in order rather than by Mindscape level. Norma's M6 is `Norma_Talent_04.json`, so identify each file by what it does.
    - Bullet, emitter and summon files describe individual hits. Hits are linked across files by their `AnimEventID`.
    - The tags that give each hit its damage type are not in the dump.
  - `FileCfg/*TemplateTb.json` holds the game tables. Their field names are obfuscated and change between builds, so match rows by IDs and values, not by key names.
  - `TextMap/TextMap_ENTemplateTb.json` maps text IDs to English.
- **Caveat**: `AbilitySpecials` values are often placeholders that the game overrides at runtime. Norma's M6 file lists 0.2 where the game uses 30%, and her M1 duration is 0. Use the dump for logic (formulas, conditions, which hits an effect targets), and take numbers from HakushinData (`libs/zzz/dm/HakushinData`).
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
