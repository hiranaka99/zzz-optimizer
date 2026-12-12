import {
  cmpGE,
  cmpNE,
  type NumNode,
  sum,
  tagVal,
} from "@genshin-optimizer/pando/engine";
import { mappedStats } from "@genshin-optimizer/zzz/stats";
import { own, ownBuff, percent, registerBuff, team, teamBuff } from "../util";

const dm = mappedStats.char.Velina;

// Velina contributes one count to each category. Any other match qualifies once.
export const ifTeaParty = (bonus: NumNode) =>
  cmpGE(
    sum(team.common.count.withSpecialty("anomaly"), team.common.count.wind),
    3,
    bonus,
  );

export const teaPartyAnomalyBonus = ifTeaParty(
  sum(
    percent(dm.ability.windAnomaly_dmg_),
    cmpGE(own.char.mindscape, 2, percent(dm.m2.windAnomaly_dmg_)),
  ),
);

// 3.4 OnBuffDamageHitOther checks the attacker for Tea Party. M1 instead
// grants the Wind filter to every member, independently of Tea Party.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_Talent_01.json
export const windsweptBuffs = [
  ...registerBuff(
    "ability_windswept_buff_",
    // Generic Abloom uses the buildup contributor's stats for a different attacker.
    ownBuff.combat.buff_.wind.addWithDmgType(
      "anomaly",
      cmpNE(tagVal("damageType2"), "abloom", teaPartyAnomalyBonus),
    ),
  ),
  ...registerBuff(
    "m1_windAnomaly_resIgn_",
    teamBuff.combat.resIgn_.wind.addWithDmgType(
      "anomaly",
      cmpGE(own.char.mindscape, 1, percent(dm.m1.windAnomaly_resIgn_)),
    ),
  ),
];
