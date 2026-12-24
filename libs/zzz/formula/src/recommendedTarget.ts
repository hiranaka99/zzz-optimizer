import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { FormulaRef } from './persistence'
import { STAT_SHEET } from './persistence'

/** `[hit, metric]`, or a stat */
type Recommendation = readonly [name: string, dim: string] | string

/**
 * The target each Agent's team uses until the player chooses one. It must be
 * available and above 0 at Mindscape 0 with default settings, alone and next to
 * any teammate. The reasons and sources are in libs/zzz/docs/recommended-targets.md. Update them,
 * and `recommendedReason` in page_optimize.json, together with this list.
 */
const recommendations: Record<CharacterKey, Recommendation> = {
  Alice: ['anomalyDmgInst', 'anomalyDmg'],
  Anby: ['EXSpecialAttackLightningBolt_0', 'dazeBuildup'],
  Anton: ['BasicAttackEnthusiasticDrillsBurstMode_1', 'standardDmg'],
  Aria: ['anomalyDmgInst', 'anomalyDmg'],
  AstraYao: 'atk',
  Banyue: ['EXSpecialAttackEarthShaker_0', 'sheerDmg'],
  Ben: 'def',
  Billy: ['UltimateStarlightShineBright_0', 'standardDmg'],
  Burnice: ['core_afterburn_dmg', 'standardDmg'],
  Caesar: 'impact',
  Cissia: ['CorrodeBone_0', 'standardDmg'],
  Claret: ['SpecialAttackBloodbloomOathCleavingGoldAndIron_2', 'sharpDmg'],
  Corin: ['UltimateVeryVerySorry_0', 'standardDmg'],
  Dialyn: ['EXSpecialAttackPaper_0', 'dazeBuildup'],
  Ellen: ['BasicAttackFlashFreezeTrimming_2', 'standardDmg'],
  Evelyn: ['ChainAttackLunaluxSnare_0', 'standardDmg'],
  Grace: ['anomalyDmgInst', 'anomalyDmg'],
  Harumasa: ['DashAttackHitenNoTsuruSlash_2', 'standardDmg'],
  Hugo: ['EXSpecialAttackSoulHunterPunishment_0', 'standardDmg'],
  Jane: ['anomalyDmgInst', 'anomalyDmg'],
  JuFufu: 'atk',
  Kafka: ['exSpecial_lightningSurge_dmg', 'anomalyDmg'],
  Koleda: ['EXSpecialAttackBoilingFurnace_1', 'dazeBuildup'],
  Lighter: 'impact',
  Lucia: 'hp',
  Lucy: 'atk',
  Lycaon: ['EXSpecialAttackThrillOfTheHunt_1', 'dazeBuildup'],
  Manato: ['BasicAttackBlazingWindMistySlash_3', 'sheerDmg'],
  Miyabi: ['BasicAttackShimotsuki_2', 'standardDmg'],
  NangongYu: ['BasicAttackAdorableExplosiveImpact_2', 'dazeBuildup'],
  Nekomata: ['EXSpecialAttackSuperSurpriseAttack_0', 'standardDmg'],
  Nicole: 'enerRegen',
  Norma: ['EXSpecialAttackEnNahBarrage_1', 'dazeBuildup'],
  OrphieMagus: ['EXSpecialAttackHeatCharge_0', 'standardDmg'],
  PanYinhu: 'atk',
  Phoenix: ['anomalyDmgInst', 'anomalyDmg'],
  Piper: ['anomalyDmgInst', 'anomalyDmg'],
  Promeia: ['anomalyDmgInst', 'anomalyDmg'],
  Pulchra: ['SpecialAttackRendingClawNightmareShadow_0', 'dazeBuildup'],
  Pyrois: ['UltimateEternalImprisonment_0', 'standardDmg'],
  Qingyi: ['BasicAttackEnchantedMoonlitBlossoms_0', 'dazeBuildup'],
  Remielle: 'anomProf',
  Rina: 'pen_',
  Robin: 'hp',
  Roxy: 'crit_',
  Seed: ['BasicAttackFallingPetalsDownfallSecondForm_0', 'standardDmg'],
  Seth: 'atk',
  Severian: ['BasicAttackAzureWindsShadowhunt_0', 'standardDmg'],
  Sigrid: ['BasicAttackConvergingSpear3rdStage_0', 'standardDmg'],
  Soldier0Anby: ['SpecialAttackAzureFlash_0', 'standardDmg'],
  Soldier11: ['BasicAttackFireSuppression_3', 'standardDmg'],
  Soukaku: 'atk',
  StarlightBilly: ['EXSpecialAttackHighTractionWheels_0', 'sheerDmg'],
  Sunbringer: ['EXSpecialAttackNightburnEternalDarknesssDemise_0', 'sharpDmg'],
  Sunna: 'atk',
  Trigger: ['BasicAttackHarmonizingShot_0', 'dazeBuildup'],
  Velina: ['anomalyDmgInst', 'anomalyDmg'],
  Vivian: ['anomalyDmgInst', 'anomalyDmg'],
  Yanagi: ['disorderDmgInst_electric', 'anomalyDmg'],
  YeShunguang: [
    'BasicAttackEnlightenedMindSunderlightAnnihilation_0',
    'standardDmg',
  ],
  Yidhari: ['BasicAttackFrostbiteEmbrace_2', 'sheerDmg'],
  Yixuan: ['EXSpecialAttackCloudShaper_0', 'sheerDmg'],
  Yuzuha: 'atk',
  Zhao: 'hp',
  ZhuYuan: ['BasicAttackPleaseDoNotResist_5', 'standardDmg'],
}

/** The target that stands for what an Agent brings to the squad */
export function recommendedTarget(key: CharacterKey): FormulaRef {
  const target = recommendations[key]
  return typeof target === 'string'
    ? { sheet: STAT_SHEET, name: target, dim: 'final' }
    : { sheet: key, name: target[0], dim: target[1] }
}
