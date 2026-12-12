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
