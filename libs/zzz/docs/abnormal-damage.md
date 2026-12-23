# Which hits an `AbnormalDamage` effect covers

Many effects apply only to hits that match `ByBuffAttackProperty` with `PatternKey: "AbnormalDamage"`. That filter covers Attribute Anomaly, Vortex and **Abloom**, but not Disorder (#449, game version 3.4). In a sheet, scope these effects to the `anomaly` damage type, which includes Abloom.

Checked against ZenlessData `eb8d56d0` (`CNPRODWin3.4.0_R21487683`) and HakushinData `c89ce79`.

## Why Abloom is covered

1. **Phoenix's Abloom can crit only if it is.** The skill text says "When this instance of Abloom triggers a critical hit, its CRIT DMG is increased by an additional 40%" ([Basic Attack](https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1641.json#L278), [Ultimate](https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1641.json#L1072)). In Phoenix's kit, only Sear gives Anomaly CRIT Rate, and Sear is [limited to `AbnormalDamage`](https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Pheony_UniqueSkill.json#L700-L756). The [+40%](https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Pheony_UniqueSkill.json#L391-L418) adds CRIT DMG but no CRIT Rate. Outside special game modes, the only other sources of Anomaly CRIT Rate are Jane, for Assault, and [Aria's M1](https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Aria_Talent_01.json#L28-L38), for Aria's own Abloom. If Sear left Abloom out, the text would describe something that can't happen without Jane.
2. **An Abloom hit keeps the group of the Anomaly it comes from.** `ByBuffAttackProperty` checks that group. In [#272 Run B](https://github.com/hiranaka99/zzz-optimizer/issues/272#issuecomment-7891334213), Velina's Abloom gained the bonuses of [Tea Party](https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Velina_MathSkill.json#L96-L116) and [Joyau Dore](https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Weapon_Ability_14156.json#L112-L132), which use this check with the `Wind` group. `AbnormalDamage` filters that list their groups name the same kind of group, for example [Velina's team buff](https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Velina_CardS3_Base_01.json#L129-L152). The game also treats Abloom this way when it wants it left out: Jane's Potential filters on the `Strike` group, then [excludes hits with Abloom's `ExtraElementAbnormalAttack` tag](https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/JaneDoe_Awaken_Math.json#L9-L45). None of the `AbnormalDamage` effects in this repo's sheets has that exclusion.
3. **The game calls it Attribute Anomaly DMG.** Abloom "deals an additional instance of Attribute Anomaly DMG" ([tooltip](https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/noun.json#L395)). The texts of these effects say "Attribute Anomaly DMG" or "Anomaly DMG".

The first point is a deduction from official text and game data. The second is measured, but on a filter without the `AbnormalDamage` key. Nobody has measured an `AbnormalDamage` effect on an Abloom hit yet. A CRIT on Phoenix's Abloom without Jane in the squad would confirm it directly.

## What looks like evidence against it

- **`PatternKey: "Abloom"`** never filters damage. The game data uses it only to trigger an Abloom and to check whether the enemy has an Anomaly that can be used for one, as in [Phoenix's trigger](https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Pheony_UniqueSkill.json#L198-L222). Effects for Abloom alone check the hit's `Abloom` tag instead, as [Frostfall Sickle](https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Weapon_Ability_14154.json#L100-L117) does.
- **Three event buffs** accept an `AbnormalDamage` hit or a hit with the `Abloom` tag, for example [this one](https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Level_Buff_DiscBattle13.json#L11-L48). The tag is redundant if `AbnormalDamage` covers Abloom, but it changes nothing, so it doesn't contradict the points above.

## Disorder

Effects that cover Disorder as well list it as a separate case, as [Promeia's ability](https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Promeia_MathSkill.json#L73-L87) does. Two filters, Feathered Fate's and [Ode of Resurrected Wings'](https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Weapon_Ability_14158.json#L43-L63), name Disorder in their group list. See the comment on Ode's sheet.

## Not covered here

- Whether an Abloom made from Burn passes a filter that names only `Burn`, as Burnice's M6 does.
- Whose bonuses apply when an Agent triggers Abloom on a teammate's Anomaly (#406).
