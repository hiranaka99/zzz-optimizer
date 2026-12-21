# Choosing a RES or DEF ignore stat

Most effects that ignore the enemy's RES or DEF only work on direct hits. Attribute Anomaly, Disorder, Vortex, Abloom and Luminize don't get them (#378).

| The ignore covers | Stats |
| --- | --- |
| Direct hits only | `direct_resIgn_`, `direct_defIgn_` |
| Direct hits and Anomaly damage | `resIgn_`, `defIgn_` |
| Anomaly damage only | `resIgn_`, `defIgn_`, scoped to that damage: `addWithDmgType('anomaly', …)` |

Direct hits are Standard, Sheer and Sharp DMG. They add both kinds of ignore together. Sheer DMG has no DEF Multiplier, so DEF ignore does nothing there.

## Find out which one it is

The skill text rarely says. Look up the effect in the ZenlessData dump (see [AGENTS.md](../../../AGENTS.md)) and find the hook around its `ModifyAttackDataAction`:

| Hook | Covers |
| --- | --- |
| `OnHitOther`, `OnBeingHit` | Direct hits |
| `OnBuffDamageHitOther`, `OnBuffDamageBeingHit` | Anomaly damage |

- **Only the direct hook:** use the direct-only stats. Crimson Moon Casket does this.
- **Both hooks:** use the shared stats. Alice M4 does this. Check that both hooks set the same property under the same conditions.
- **A filter on the hit**, such as an EX Special Attack or an `AnimEventID`: scope the stat to that hit or damage type as well.

Link the hook in a comment next to the buff. If the dump doesn't settle it, say so in the comment rather than guessing.

## Use them in a sheet

The direct-only stats take the same attribute and damage type scopes as the shared ones:

```ts
ownBuff.combat.direct_resIgn_.wind.add(…)
teamBuff.combat.direct_defIgn_.add(…)
ownBuff.combat.direct_defIgn_.addWithDmgType('exSpecial', …)
```

Keep the buff's registered name when you move an existing ignore, e.g. `m1_defIgn_`. Sheets and labels refer to it.

A sheet that builds its own Anomaly formula must read `res_mult_` and `def_mult_`. Never use `direct_res_mult_` or `direct_def_mult_` there.

## Test it

Add a row for each source in `libs/zzz/formula/src/data/directIgnore/`:

- Direct-only ignores go in a `testDirectIgnores([...])` table, such as `robinAndCasket.test.ts`. Any `*.test.ts` file in that folder can hold its own table.
- Ignores that cover Anomaly damage go in `coversAnomaly.test.ts`.

`testIgnoreTable.ts` describes the fields of a row.
