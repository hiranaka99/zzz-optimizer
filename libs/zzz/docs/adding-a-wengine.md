# Adding a W-Engine

Use this to add a new W-Engine, or to wire up one that is already in `libs/zzz/dm/HakushinData` but has no sheet. Each step lists what it writes and when it is done.

Pick a **model engine** first: an existing W-Engine with the same specialty and the same kind of effect (for example, Crimson Thirst for "EX Special Attack grants Sharp DMG"). Every hand-written file below follows the model engine's file in the same folder. Running `git grep -l <ModelEngine> libs/zzz` lists all its touchpoints.

## Steps

1. **Key.** Find the W-Engine in the generated [ID map](../dm/src/dm/wengine/wengineIdMap.json) and add its key to `allWengineKeys` in [wengine.ts](../consts/src/wengine.ts). After updating HakushinData locally, run `nx run zzz-stats:gen-file` to refresh the map. The generator derives the ID from the English name in `weapon.json`.
   _Done when_ the key appears once in alphabetical order.

2. **Stats.** Run `nx run zzz-stats:gen-file`. It writes `libs/zzz/stats/src/wengineStat_gen.json` and `libs/zzz/stats/Data/Wengine/<Key>.json`. The combined runtime table stores `phaseParams[position][phase]`, with index 0 reserved in each phase row. The individual file keeps the source order.
   _Done when_ `Data/Wengine/<Key>.json` exists with 5 phases of `params`.

3. **Stat map.** Run `nx g @genshin-optimizer/zzz/stats:gen-map wengine <Key>`. Then name each entry in `libs/zzz/stats/src/mappedStats/wengine/maps/<Key>.ts`.
   The params are scraped **by position** from the phase description: the Nth number in the text is `params[N]`. The order is not by stat type. Name the entries in the order the numbers appear in the text, and a trailing duration becomes `duration: data_gen[o++][1]`.
   _Done when_ every number in the phase-1 text maps to one named entry. Check each one against `Data/Wengine/<Key>.json`.

4. **Formula sheet.** Run `nx g @genshin-optimizer/zzz/formula:gen-sheet wengine <Key>`. It writes the sheet and the index. Import the stat map directly from `@genshin-optimizer/zzz/stats/wengine/<Key>`. Fill in the buffs in `libs/zzz/formula/src/data/wengine/sheets/<Key>.ts`.
   - Passives use `buff('passive_<stat>', ...)`, conditionals use `buff('cond_<stat>', ...)`. `buff` comes from `wengineBuffs(key)` and hides the buff when the W-Engine isn't equipped or the specialty doesn't match.
   - For one row that applies per matching damage type, use `dmgTypeBuff(name, stat, types, value)` from `wengineBuffs(key)`. If the row needs a different display stat, pass it last as in [Lunar Pleniluna](../formula/src/data/wengine/sheets/LunarPleniluna.ts).
   - Read every value as `subscript(phase, dm.<entry>)`. Numbers always come from the stat map, never typed by hand.
   - RES or DEF ignore: most only work on direct hits. Follow [Choosing a RES or DEF ignore stat](res-and-def-ignore.md).
   - Squad or enemy effect whose text says "Passive effects of the same name do not stack" or "Only one instance of this effect can exist in the same squad": use `.addOnce(key, ...)` instead of `.add(...)`, and add it to `libs/zzz/formula/src/data/nonStackingGear.test.ts`. If two wearers differ in Phase or stacks, `addOnce` counts the last one in the squad order. Most of these buffs use `Replace` in the game data. Whether the latest trigger wins in game is unconfirmed ([#908](https://github.com/hiranaka99/zzz-optimizer/issues/908)).
   - Wrap every buff's value in `gate(...)`, also from `wengineBuffs(key)`. It makes the value 0 in the same cases. `registerWengine` adds the base stats itself.
     _Done when_ every effect in the description has a buff.

5. **Formula meta.** Run `nx run zzz-formula:gen-file`. It writes `libs/zzz/formula/src/meta/wengine/<Key>.ts` and updates the saved-team validation catalogs. Runs skip byte-identical files.
   _Done when_ `meta/wengine/<Key>.ts` lists every conditional and buff that the sheet registers.

6. **UI sheet.** Run `nx g @genshin-optimizer/zzz/formula-ui:gen-sheet wengine <Key>`. Import the sheet metadata from `@genshin-optimizer/zzz/formula/meta/wengine/<Key>`. In `libs/zzz/formula-ui/src/wengine/sheets/<Key>.tsx`, pass `wengineSheet` a `fields` block for the passives and one `conditional` block per conditional. It adds the phase text itself.
   _Done when_ every buff from step 4 appears in a field.

7. **Labels.** Add `libs/zzz/localization/assets/locales/en/wengine_<Key>.json`, mapping each conditional name to its label. Use the in-game wording: "Equipper uses an <strong>EX Special Attack</strong> …".
   _Done when_ every conditional has a label.

8. **Generated text and assets.**
   - Run `nx run zzz-dm-localization:gen-file`, which writes the name and phase descriptions.
   - Add `icon.png` and `big.png` under `libs/zzz/assets/src/gen/wengines/<Key>/`. `nx run zzz-assets:gen-file` copies them from a local dump in `libs/zzz/dm/assets`. Without a dump, add them by hand with an `index.ts` like the model engine's, and register the folder in `wengines/index.ts`.
     _Done when_ `wengineNames_gen.json` includes the key and `libs/zzz/assets/src/gen/wengines/index.ts` imports it.

9. **Test.** Add a case to `libs/zzz/formula/src/data/wengine/wengine.test.ts`. Read the stats with `wearing('<Key>', { gearConds: { … } })`, which equips the engine at phase 5 on an Agent of its specialty. Turn each conditional on in `gearConds`, and assert the `final` stats each buff changes, with values from the phase-5 text.
   _Done when_ `nx test zzz-formula` and `nx run zzz-formula:typecheck` pass.
