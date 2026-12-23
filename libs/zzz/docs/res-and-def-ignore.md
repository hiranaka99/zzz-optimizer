# Choosing a RES ignore, DEF ignore or Stun DMG Multiplier stat

Most effects that ignore the enemy's RES or DEF only work on direct hits. Attribute Anomaly, Disorder, Vortex, Abloom and Luminize don't get them (#378).

| The ignore covers | Stats |
| --- | --- |
| Direct hits only | `direct_resIgn_`, `direct_defIgn_` |
| Direct hits and Anomaly damage | `resIgn_`, `defIgn_` |
| Anomaly damage only | `resIgn_`, `defIgn_`, scoped to that damage: `addWithDmgType('anomaly', …)` |
| All Abloom that hits a marked enemy | The enemy's `resRed_`, `defRed_`, scoped to `abloom` |

Direct hits are Standard, Sheer and Sharp DMG. They add both kinds of ignore together. Sheer DMG has no DEF Multiplier, so DEF ignore does nothing there.

Hits by a Summon that go through `summonDmg`, such as those of Lucy's guard boars, are the exception. A Summon has stats of its own, so none of the ignore stats reach it, and neither does `direct_stun_`. What lowers the enemy's own RES or DEF (`resRed_`, `defRed_`) still counts.

## Find out which one it is

The skill text rarely says. Look up the effect in the ZenlessData dump (see [AGENTS.md](../../../AGENTS.md)) and find the hook around its `ModifyAttackDataAction`:

| Hook | Covers |
| --- | --- |
| `OnHitOther`, `OnHitOtherPre`, `OnBeingHit` | Direct hits |
| `OnBuffDamageHitOther`, `OnBuffDamageHitOtherPre`, `OnBuffDamageBeingHit` | Anomaly damage |

**This reading is an inference, not a documented rule.** It rests on how the kits are built: those that cover both kinds of damage register both hooks. Only Crimson Moon Casket also has a capture ([#272 Run B](https://github.com/hiranaka99/zzz-optimizer/issues/272#issuecomment-7891334213)). #378 lists the evidence for each source. If a capture disagrees, trust the capture.

- **Only the direct hook:** use the direct-only stats. [Crimson Moon Casket](https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14162.json#L18-L26) does this, and so does [Sunbringer M1](https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Sunbringer_Talent_01.json#L81-L88) with the `Pre` hook.
- **Both hooks:** use the shared stats. [Alice M4](https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Alice_Talent_03.json#L13-L24) does this. Check that both hooks set the same property under the same conditions.
- **A filter on the hit**, such as an EX Special Attack or an `AnimEventID`: scope the stat to that hit or damage type as well.
- **A `BeingHit` hook on the enemy that filters by Abloom**: use `enemyDebuff.common.defRed_` or `resRed_`, scoped to `abloom`. They join the same sum. A squad `defIgn_` scoped to `abloom` never reaches Aria's Perfect Pitch, which leaves out DEF ignores that cover only Abloom. [Promeia's Presumption of Guilt](https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_MathSkill.json#L152-L190) does this.

Link the hook in a comment next to the buff. If the dump doesn't settle it, say so in the comment rather than guessing.

## Stun DMG Multiplier

Read a buff to the Stun DMG Multiplier (`Actor_StunDamageTakeRatio`) the same way. It rests on the same inference, and no capture confirms it for this stat:

- **Set by a `ModifyAttackDataAction` in a direct hook only:** use `direct_stun_`. Only direct hits against a Stunned enemy get it, so the sheet doesn't check for Stunned itself. [Sigrid's Core Passive](https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Sigrid_UniqueSkill.json#L2696-L2719) does this.
- **Set in a modifier's `Properties` on the enemy:** every kind of damage gets it, so use `enemyDebuff.common.stun_`. [Roxy's Additional Ability](https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Pryce_MathSkill.json#L449-L455) does this.

## Use them in a sheet

The direct-only stats take the same attribute and damage type scopes as the shared ones:

```ts
ownBuff.combat.direct_resIgn_.wind.add(…)
teamBuff.combat.direct_defIgn_.add(…)
ownBuff.combat.direct_defIgn_.addWithDmgType('exSpecial', …)
```

An ignore limited to one Abloom source, such as Vivian's M2, doesn't go in a buff. Put it in that source's `bonuses`, and use `listAbloom` with the same name to show it on the Agent's sheet (both in `libs/zzz/formula/src/data/char/abloomSource.ts`):

```ts
abloomSource({
  …,
  bonuses: { resIgn_: { name: 'm2_resIgn_', value: m2AbloomResIgn } },
}),
listAbloom('m2_resIgn_', 'resIgn_', …),
```

If an ignore covers several of an Agent's sources, such as Phoenix's M6, add it to each one.

Keep the buff's registered name when you move an existing ignore, e.g. `m1_defIgn_`. Sheets and labels refer to it.

A sheet that builds its own Anomaly formula must read `res_mult_`, `def_mult_` and `stunned_mult_`. Never use `direct_res_mult_`, `direct_def_mult_` or `direct_stunned_mult_` there.

## Test it

Add a row for each source in `libs/zzz/formula/src/data/directIgnore/`:

- Direct-only ignores go in a `testDirectIgnores([...])` table, such as `robinAndCasket.test.ts`. Any `*.test.ts` file in that folder can hold its own table.
- Ignores that cover Anomaly damage go in a `testSharedIgnores([...])` table: `coversAnomaly.test.ts`, or a file of their own when an Agent needs many rows, such as `promeia.test.ts`.

`testIgnoreTable.ts` describes the fields of a row.

A `direct_stun_` buff gets a test next to its Agent's, such as `libs/zzz/formula/src/data/char/Sigrid.stunDmg.test.ts`.
