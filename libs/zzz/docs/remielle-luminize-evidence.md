# Checking Remielle’s Luminize damage

The [data import](../dm/src/executors/gen-hakushin/hakushin.ts) pins version 3.4.
Use the [in-game tooltips](../dm-localization/assets/locales/en/tooltips_gen.json)
for Anomaly Effect Strength (1000023), Refringe (1000031), Voidflare (1000033)
and Luminize (1000034). The [skill map](../stats/src/mappedStats/char/maps/Remielle.ts)
links each skill’s DMG Multiplier to the [game text](../dm-localization/assets/locales/en/char_Remielle_gen.json).

## What an ordinary hit can tell us

The [Gachabase mechanics guide](https://zzz.gachabase.net/guides/1/covenant-of-dayat-remielle-dan-guide)
identifies ATK, AP, DMG Bonus, flat PEN, PEN Ratio and Refringe as inputs from
the stored Anomaly. The [Prydwen analysis](https://www.prydwen.gg/zenless/characters/remielle)
describes resolving each stored attribute separately. A Physical hit still deals
Luminize damage. [Jane’s Gnawed effect](../dm-localization/assets/locales/en/char_Jane_gen.json)
specifies Assault.

The [4399 mechanics write-up](https://a.4399.cn/gl/53681368_359313.html)
assigns Anomaly DMG bonuses and DEF and RES ignore to Remielle in section
“耀变结算公式”. Its additive Core AP calculation disagrees with the observed
Assist ratio below and the Special entry captures. Use the multiplicative
Core scaling for both. The 3.4 [Ode of Resurrected Wings text](../dm-localization/assets/locales/en/wengine_OdeOfResurrectedWings_gen.json)
distinguishes the squad DMG bonus during buildup from the wearer’s Anomaly
DMG bonus at impact. Both effects last 30 seconds from the wearer’s most recent
Refringe. For ordinary Luminize, the buildup setting applies to all stored hits
and defaults to the current switch. A Refringe after buildup can grant the
wearer’s bonus without changing the stored DMG Bonus.
[Sear](../dm-localization/assets/locales/en/char_Phoenix_gen.json)
applies to Anomaly DMG. [Grace’s Additional Ability](../dm-localization/assets/locales/en/char_Grace_gen.json)
applies only to Shock. For equal-level sources both possible owners give
the same level factors. Withhold unequal-level hits pending a controlled test.

One [player report](https://www.reddit.com/r/ZZZ_Discussion/comments/1vbbooc/need_clarification_on_how_voidflares_actually/)
gives Dialyn’s Assault as 42,780 and the following Assist Luminize as 26,598
with 215 AP and level 11 Assist. The ratio agrees with replacing the
[Assault multiplier](../formula/src/data/char/util.ts) with the Assist multiplier
at maximum Core level (`42,780 × 3.1 × 1.43 ÷ 7.13 = 26,598`). This checks
the multiplier relationship only. The report omits the game build, contributor
stats and enemy settings. It cannot establish level ownership or calibrate
absolute damage. [The community calculator’s author](https://www.reddit.com/r/RemielleMains/comments/1vfk0yw/i_made_a_remielle_luminize_damage_calculator_for/)
also describes the ordinary result as an estimate.

We lack complete independent 3.4 captures for two ordinary attributes.
Equal-level results remain estimates. For a reproducible check, record two
single-source casts with different attributes. Save the game version, squad
order, levels, Mindscapes, Core and triggering skill levels, equipment,
combat ATK, AP, PEN, PEN Ratio and active
bonuses at buildup and at impact. Record enemy level, DEF, attribute RES,
debuffs, Stun and CRIT state. Capture each Luminize number separately from the
direct hit. A comparison with different agent levels is needed to distinguish
whose level sets the Anomaly and DEF multipliers. Keep calculated fixtures
separate from these observations.

## Special entry store

The [published test setup](https://codecc2.github.io/Remielle-Cal-DMG/)
uses Guardian MK II at level 70 with 857.5 DEF and
[5,488 combat ATK, 448 AP and 27 PEN](https://codecc2.github.io/Remielle-Cal-DMG/remielle-test-stats.png).
Rainbow’s End shows [325,244 at M1](https://codecc2.github.io/Remielle-Cal-DMG/remielle-test-m1.png),
[379,925 at M2](https://codecc2.github.io/Remielle-Cal-DMG/remielle-test-m2.png)
and [452,110 at M4](https://codecc2.github.io/Remielle-Cal-DMG/remielle-test-m4.png)
per hit. The M4 comparison accounts for both the Basic Attack level increase
at M3 and the M4 multiplier (`379,925 × 1.7 ÷ 1.6 × 1.12 ≈ 452,111`).
These captures support the entry calculation. They do not establish the
attribute of an ordinary hit, the rules for mixed stores or the source of
level scaling for a teammate’s Voidflare.

## Solo damage

Without a teammate, Remielle has no Attribute Flux. Direct hits and Special
Voidflare Luminize stay Lumiflux against neutral base RES. Two sets of captures
in version 3.4 (`CNPRODWin3.4.0_R21395382`) confirm this:

- [Direct hits](https://github.com/hiranaka99/zzz-optimizer/issues/263#issuecomment-7891927539)
  at M0. Effect Details was empty. Enemies weak or resistant to five attributes
  took the damage neutral RES predicts, and +10% Wind DMG had no effect.
- [Special Voidflare Luminize](https://github.com/hiranaka99/zzz-optimizer/issues/263#issuecomment-7892306503)
  in Lost Void, also at M0. It dealt 243,542 per hit at 857.52 DEF and 264,203
  at 730.48 DEF. The second target is weak to Ice and Ether. The mode that
  granted these Voidflares scales them by 0.85, which the calculator leaves out.

Enemy DEF is estimated from the monster tables. The
[tests](../formula/src/data/char/remielleFlux.test.ts) reproduce these numbers,
rounded up per hit. The captures leave these points unconfirmed:

- Solo M1 wasn’t recorded. The calculator assumes its RES ignore works as it
  does in a squad.
- Special Voidflares from Remielle’s Mindscapes are assumed to follow the same
  rule as the ones Lost Void granted.
- Special Voidflare Luminize was only tested against neutral targets and
  Ice and Ether weaknesses, with no Attribute DMG Bonus. The rest follows from
  the direct hits.
- Effects that lower RES to all attributes weren’t tested solo. The calculator
  applies them.
- Zero Lumiflux RES and skipping RES altogether would give the same numbers.
  The calculator uses zero, plus any Lumiflux or general RES entered by hand.

## 3.4 game data

The ZenlessData dump at build `CNPRODWin3.4.0_R21230404`
(commit [`e3945772`](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4)) confirms the mechanics below. The
[data import](../dm/src/executors/gen-hakushin/hakushin.ts) is pinned to the
same build. Ability files hold placeholder values. The numbers come from
[Remielle’s runtime ability config rows](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L18072-L18318),
which match HakushinData and the [skill map](../stats/src/mappedStats/char/maps/Remielle.ts).
The dump does not carry the tags that give each hit its damage type.

- **One shared store of three.** Remielle’s Core Passive sets the maximum of
  a single Voidflare store (`MaxLumenBullet`) from the mapped Core value of 3:
  [UniqueSkill L736–748](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_UniqueSkill.json#L736-L748).
  Special Voidflares go into the same store: the entry grant, the M4 refill
  and the M6 4th hit all add three with `AddDiyLumenElementBulletAction`
  ([Talent_01 L239–250](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_01.json#L239-L250),
  [Talent_04 L94–115](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_04.json#L94-L115)).
  The [Voidflare tooltip](../dm-localization/assets/locales/en/tooltips_gen.json)
  (1000033) keeps the three most recent.
- **What a Voidflare stores.** The Special Voidflare record has ATK
  (`Attack`), AP (`ElementMystery`), flat PEN (`PenDelta`), PEN Ratio,
  DMG Bonus (`AddedDamageRatio`) and a level (`AttackerLevel`):
  [Talent_01 L239–248](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_01.json#L239-L248).
  It reads Remielle’s in-combat ATK, AP, PEN and PEN Ratio, and DMG Bonus is
  0.025 × her level:
  [Talent_01 L199–237](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_01.json#L199-L237).
  The Special grants set `AttackerLevel` to 0. Whose level then scales the
  hit is open, see [#262](https://github.com/hiranaka99/zzz-optimizer/issues/262).
- **Remielle is the attacker when Luminize hits.** Her Core Passive triggers
  the Luminize hits, tagged `RemielleLumenAbnormalAttack`, with the skill’s
  Luminize multiplier in place of the Anomaly’s:
  [UniqueSkill L218–249](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_UniqueSkill.json#L218-L249).
  Her M1 RES ignore modifies those hits from her own `OnBuffDamageHitOther`
  hook, which fires on hits she deals:
  [Talent_01 L149–164](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_01.json#L149-L164).
- **Luminize multiplier.** Skill multiplier × (1 + Core rate × in-combat AP)
  × the M4 coefficient (`TalentBonusCoeff`, 1.12 from M4, otherwise 1):
  [UniqueSkill L417–470](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_UniqueSkill.json#L417-L470).
  The skill multiplier is base + per-level × skill level:
  [UniqueSkill L763–794](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_UniqueSkill.json#L763-L794).
  The Refringe Coefficient in the same block adds up its parts: base,
  Core rate × in-combat AP, the Additional Ability’s squad bonus and M2.
- **M4 refill.** The refill fires when the store’s count drops to 0, so only
  once the whole store, both kinds, is empty:
  [Talent_01 L420–438](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_01.json#L420-L438).
  The refill window opens only at M4, after the entry grant:
  [Talent_01 L393–404](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_01.json#L393-L404).
- **M6 per-Voidflare ratio.** The 4th-hit Special Voidflares carry their own
  damage ratio (`LumenElementBulletDamageRatio`, 0.25 at runtime):
  [Talent_04 L94–104](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_04.json#L94-L104),
  [row 15811104](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L18129-L18147).
  M6 also adds a second Luminize trigger to Rainbow’s End and Fleeting Grace:
  [UniqueSkill L231–249](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_UniqueSkill.json#L231-L249).
- **M6 and Invitation to Bloom.** M6 replaces Invitation to Bloom’s 1- and
  2-agent values:
  [Talent_04 L132–185](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_04.json#L132-L185).
  In 3.4 the replacements equal the originals (ATK 6% and 12%, Daze 6% and
  12%, Refringe 0 and 0), so M6 changes nothing:
  [row 15811104](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L18129-L18147),
  [row 15811301](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L18281-L18299). Re-check after data bumps.
- **Invitation to Bloom reads initial ATK.** The squad ATK bonus is
  `min(property(Attack) × ratio, cap)`, not `Atk_Battle`:
  [MathSkill L215–234](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_MathSkill.json#L215-L234).
- **M1 and M2 apply to Anomaly DMG only.** M1’s teammate bonus and M2’s DEF
  ignore both match the attack pattern `AbnormalDamage`
  ([Talent_01 L439–456](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_01.json#L439-L456),
  [Talent_02 L72–101](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_02.json#L72-L101)).
  Disorder and Abloom have their own patterns, for example
  [`Disorder`](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/AbyssS2ThirdLoop_Anomaly_Card_A02.json#L15-L29) and
  [`Abloom`](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Burnice_CardS3_Base_01_Zenkov.json#L50-L53).

Runtime rows: M1 and the M4 refill
([15811101](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L18072-L18090)), M2 ([15811102](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L18091-L18109)),
M4 ([15811103](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L18110-L18128)), M6 ([15811104](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L18129-L18147)),
Core Passive by Core level ([15811201–15811207](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L18148-L18280)),
Additional Ability ([15811301](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L18281-L18299)) and Phase Flow with
Radiant Turn ([15811401](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L18300-L18318)).
Feathered Fate’s 4-piece effect
([50434100](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L33671-L33689)) and Ode
of Resurrected Wings by phase
([81415801–81415805](https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L45337-L45431))
match HakushinData, the [disc sheet](../formula/src/data/disc/sheets/FeatheredFate.ts)
and the [W-Engine stats](../stats/src/wengineStat_gen.json).

### Still open

- Which attribute ordinary Luminize resolves against:
  [#260](https://github.com/hiranaka99/zzz-optimizer/issues/260).
- Feathered Fate and Ode’s wearer bonus on Wind-sourced and Special Voidflare
  Luminize: [#261](https://github.com/hiranaka99/zzz-optimizer/issues/261).
- Whose level scales ordinary Luminize, and its absolute damage:
  [#262](https://github.com/hiranaka99/zzz-optimizer/issues/262).
