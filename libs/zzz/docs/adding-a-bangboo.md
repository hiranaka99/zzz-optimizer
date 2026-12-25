# Adding a Bangboo

Only add a Bangboo that raises an Agent's DMG, as its own DMG isn't calculated. Snap is the model: `git grep -lw Snap libs/zzz` lists every file. Knightboo also has a squad condition. Run each generator on its own with `--excludeTaskDependencies`.

1. **Keys.** Add the key to `allBangbooKeys` in `libs/zzz/consts/src/bangboo.ts` and its game ID to `libs/zzz/dm/src/dm/bangboo/consts.ts`.
2. **Stats.** Run `nx run zzz-stats:gen-file`. It writes `bangbooStat_gen.json` and `Data/Bangboo/<Key>.json` in `libs/zzz/stats`. It fails on a number written in a way it doesn't know. Add that way to `paramShapes` in `bangbooData.ts`, with a test.
3. **Stat map.** Name the numbers in `libs/zzz/stats/src/mappedStats/bangboo/maps/<Key>.ts` and add it to the index next to `maps`. They come in the order of the skill's text.
4. **Formula sheet.** Run `nx g @genshin-optimizer/zzz/formula:gen-sheet bangboo <Key>` and fill in the buffs.
   - Each Agent in the squad reads the sheet as their own, with their own conditionals. So `ownBuff` is a buff for each of them, and `teamBuff` would count it several times.
   - The levels are `own.bangboo.lvl`, `activeSkill` and `additionalAbility`.
   - If the effect needs certain Agents in the squad, or reaches only some, add that to `squadNeeds` in `libs/zzz/formula/src/bangbooReach.ts` and only count the buff if `own.bangboo.reached` is 1. The slot takes its reason from the same place. A new faction needs its text under `bangboo.missing.faction` in `page_optimize.json`.
   - A DMG Bonus that "is calculated independently" is `ownBuff.combat.indep_dmg_`, which has a multiplier of its own. Every DMG formula has to include it once, see `independentDmgMult` in `libs/zzz/formula/src/data/common/dmg.ts`.
   - Cite the game data that shows who gets the buff.
5. **Formula meta.** Run `nx run zzz-formula:gen-file`.
6. **UI sheet and labels.** Add `libs/zzz/formula-ui/src/bangboo/sheets/<Key>.tsx`, with a section for each skill that has a buff. A buff without a setting is a `fields` document, which the slot shows once for all the Agents it reaches. Add `bangboo_<Key>.json` with a label for each conditional to `libs/zzz/localization/assets/locales/en`. The formula panel names the source from both.
7. **Text and icon.** Run `nx run zzz-dm-localization:gen-file`. Add `icon.png` with an `index.ts` under `libs/zzz/assets/src/gen/bangboos/<Key>/`, add it to the index there, then run `nx run zzz-assets-data:gen-file`.
8. **Test.** Add a test next to the sheet in `libs/zzz/formula/src/data/bangboo`, with values from the skill's text at its lowest and highest level, and with its squad condition met and not met.
