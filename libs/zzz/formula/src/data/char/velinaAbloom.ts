import {
  cmpEq,
  cmpGT,
  cmpNE,
  dynTag,
  lookup,
  prod,
  subscript,
  sum,
} from "@genshin-optimizer/pando/engine";
import { mappedStats } from "@genshin-optimizer/zzz/stats";
import { ifWindswept } from "../common/anomaly";
import {
  allListConditionals,
  customDerivedDmg,
  hitDmgMult,
  own,
  percent,
  team,
} from "../util";
import { ifTeaParty, teaPartyAnomalyBonus } from "./velinaTeaParty";

const dm = mappedStats.char.Velina;
const events = ["condensed", "sweeping", "ultimate"];
const { windAbloom } = allListConditionals("Velina", events);
// Persisted list indices must remain stable when squad order changes.
const contributors = ["Velina", "Roxy", "Severian"];
const { windContributor } = allListConditionals("Velina", contributors);
const src = cmpEq(
  team.common.count.wind,
  1,
  "Velina",
  subscript(windContributor.value, ["", ...contributors]),
);
const present = cmpNE(src, "", dynTag(own.common.count.wind, { src }));

// OverrideFinalDamageRatio replaces the Windswept multiplier on this hit.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_UniqueSkill.json#L540-L687
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_MathSkill.json
const multiplier = cmpGT(
  present,
  0,
  ifWindswept(
    lookup(
      subscript(windAbloom.value, ["", ...events]),
      {
        condensed: subscript(own.char.core, dm.core.condensedAbloom),
        sweeping: subscript(own.char.core, dm.core.sweepingAbloom),
        ultimate: ifTeaParty(percent(dm.ability.ultimateAbloom)),
      },
      0,
    ),
  ),
);

// Keep the stored agent's ATK, AP, level, DMG bonuses and PEN together.
// Velina resolves the hit with her own Anomaly modifiers, including Tea Party.
const stored = dynTag(
  prod(
    own.final.atk,
    own.dmg.ap_mult_,
    own.dmg.anom_lvl_mult_,
    own.dmg.dmg_mult_,
    own.dmg.def_mult_,
  ),
  { src },
);

export const velinaAbloom = customDerivedDmg(
  "windAbloomDmg",
  cmpGT(
    multiplier,
    0,
    prod(
      hitDmgMult(multiplier),
      stored,
      own.dmg.anom_base_mult_,
      own.dmg.anomaly_crit_mult_,
      sum(own.dmg.buff_mult_, teaPartyAnomalyBonus),
      own.dmg.res_mult_,
      own.dmg.dmg_taken_mult_,
      own.dmg.stunned_mult_,
      own.dmg.direct_dmg_mult_,
    ),
  ),
  {
    cond: cmpGT(multiplier, 0, "infer", ""),
    dmgTag: {
      attribute: "wind",
      damageType1: "anomaly",
      damageType2: "abloom",
    },
  },
);
