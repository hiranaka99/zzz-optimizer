import { objMap } from '@genshin-optimizer/common/util'
import {
  compileTagMapValues,
  setDebugMode,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  charTagMapNodeEntries,
  discTagMapNodeEntries,
  teamData,
  wengineTagMapNodeEntries,
  withMember,
} from '..'
import { Calculator } from '../calculator'
import { data, keys, values } from '.'
import {
  conditionalEntries,
  convert,
  type DmgTag,
  damageTypes,
  own,
  ownTag,
  skillTypes,
  type Tag,
} from './util'

setDebugMode(true)
Object.assign(values, compileTagMapValues(keys, data))

type Stat =
  | 'anomBuildup_'
  | 'buff_'
  | 'dazeInc_'
  | 'defIgn_'
  | 'dmg_'
  | 'resIgn_'
  | 'sheer_dmg_'

type SharedBonus = {
  wearer: CharacterKey
  /** The settings it needs, and their values */
  conds?: Record<string, number>
  row: string
  stat: Stat
  /** The hits it covers */
  hits: DmgTag[]
  /** Hits of those types that don't get it, for their attribute */
  otherHits?: DmgTag[]
  /** The bonus with other settings. Without it, 0 with every setting off */
  otherwise?: { conds: Record<string, number>; value: number }
  value: number
}

// Values are of Phase 5, from phaseDescs[4] of
// dm-localization/assets/locales/en/wengine_<key>_gen.json (3.4)
const wengines = {
  PeacekeeperSpecialized: {
    wearer: 'Seth',
    row: 'passive_exSpecial_assistFollowUp_anomBuildup_',
    stat: 'anomBuildup_',
    hits: [{ damageType1: 'exSpecial' }, { damageType1: 'assistFollowUp' }],
    value: 0.55,
  },
  RoaringFurnace: {
    wearer: 'JuFufu',
    row: 'exSpecial_chain_ult_dazeInc_',
    stat: 'dazeInc_',
    hits: [
      { damageType1: 'exSpecial' },
      { damageType1: 'chain' },
      { damageType1: 'ult' },
    ],
    value: 0.448,
  },
  TremorTrigramVessel: {
    wearer: 'PanYinhu',
    row: 'exSpecial_ult_dmg_',
    stat: 'dmg_',
    hits: [{ damageType1: 'exSpecial' }, { damageType1: 'ult' }],
    value: 0.4,
  },
  CordisGermina: {
    wearer: 'Seed',
    conds: { basic_exSpecial_used: 2 },
    row: 'cond_basic_ult_defIgn_',
    stat: 'defIgn_',
    hits: [{ damageType1: 'basic' }, { damageType1: 'ult' }],
    value: 0.32,
    otherwise: { conds: { basic_exSpecial_used: 1 }, value: 0 },
  },
  HeartstringNocturne: {
    wearer: 'Evelyn',
    conds: { heartstring: 2 },
    row: 'chain_ult_resIgn_fire_',
    stat: 'resIgn_',
    hits: [
      { attribute: 'fire', damageType1: 'chain' },
      { attribute: 'fire', damageType1: 'ult' },
    ],
    otherHits: [{ attribute: 'ice', damageType1: 'chain' }],
    value: 2 * 0.2,
  },
  QingmingBirdcage: {
    wearer: 'Yixuan',
    conds: { qingmingCompanionStacks: 2 },
    row: 'qingmingCompanionStacks_ult_exSpecial_ether_sheer_dmg_',
    stat: 'sheer_dmg_',
    hits: [
      { attribute: 'ether', damageType1: 'ult' },
      { attribute: 'ether', damageType1: 'exSpecial' },
    ],
    otherHits: [{ attribute: 'ice', damageType1: 'ult' }],
    value: 2 * 0.16,
  },
  AngelInTheShell: {
    wearer: 'Aria',
    conds: { onFieldOrSpecialUsed: 1 },
    row: 'cond_anomaly_disorder_dmg_',
    stat: 'buff_',
    hits: [{ damageType1: 'anomaly' }, { damageType1: 'disorder' }],
    value: 0.16,
  },
  JoyauDore: {
    wearer: 'Velina',
    conds: { windExSpecialUsed: 2 },
    row: 'cond_vortex_windswept_buff_',
    stat: 'buff_',
    // Windswept is Wind's Attribute Anomaly, and Vortex takes the attribute of
    // the Anomaly it consumes (HakushinData c89ce79, noun.json:404-407 and 446-449)
    hits: [
      { attribute: 'fire', damageType1: 'vortex' },
      { attribute: 'wind', damageType1: 'anomaly' },
    ],
    otherHits: [{ attribute: 'fire', damageType1: 'anomaly' }],
    value: 2 * 0.11,
  },
} satisfies Record<string, SharedBonus>

// Values from desc4 of dm-localization/assets/locales/en/disc_<key>_gen.json (3.4)
const discs = {
  ShockstarDisco: {
    wearer: 'Anby',
    row: 'set4_basic_dash_dodgeCounter_daze_',
    stat: 'dazeInc_',
    hits: [
      { damageType1: 'basic' },
      { damageType1: 'dash' },
      { damageType1: 'dodgeCounter' },
      // The 6th hit of Jane's Dancing Blades, at Potential Lv. 1 (3.4,
      // HakushinData c89ce79, character/1261.json:270-274)
      { damageType1: 'basic', damageType2: 'dash' },
    ],
    value: 0.2,
  },
  PolarMetal: {
    wearer: 'Ellen',
    conds: { freeze_shatter: 1 },
    row: 'set4_basic_dash_dmg_',
    stat: 'dmg_',
    hits: [
      { damageType1: 'basic' },
      { damageType1: 'dash' },
      { damageType1: 'basic', damageType2: 'dash' },
    ],
    value: 0.2 + 0.2,
    otherwise: { conds: { freeze_shatter: 0 }, value: 0.2 },
  },
  ChaosJazz: {
    wearer: 'Burnice',
    conds: { while_off_field: 1 },
    row: 'set4_off_field_exSpecial_assist_dmg_',
    stat: 'dmg_',
    hits: [{ damageType1: 'exSpecial' }, { skillType1: 'assistSkill' }],
    value: 0.2,
  },
  NotesFromTheChained: {
    wearer: 'Miyabi',
    conds: { triggersFreeze: 1 },
    row: 'set4_anomaly_disorder_buff_',
    stat: 'buff_',
    hits: [{ damageType1: 'anomaly' }, { damageType1: 'disorder' }],
    value: 0.16,
  },
} satisfies Record<string, SharedBonus>

const teammate: CharacterKey = 'Nicole'

/** The wearer's or a teammate's stats, with the gear's settings on or off */
function setup(
  key: keyof typeof wengines | keyof typeof discs,
  { wearer, conds = {} }: Pick<SharedBonus, 'wearer' | 'conds'>,
  equipped = true
) {
  const character = (key: CharacterKey) =>
    charTagMapNodeEntries({
      key,
      level: 60,
      promotion: 5,
      mindscape: 0,
      potential: 0,
      basic: 0,
      dodge: 0,
      special: 0,
      assist: 0,
      chain: 0,
      core: 0,
    })
  const gear =
    key in wengines
      ? wengineTagMapNodeEntries({
          key: key as keyof typeof wengines,
          level: 60,
          modification: 5,
          phase: 5,
        })
      : discTagMapNodeEntries({}, { [key]: 4 })
  const calc = new Calculator(
    keys,
    values,
    compileTagMapValues(keys, [
      ...teamData([wearer, teammate]),
      ...withMember(wearer, ...character(wearer), ...(equipped ? gear : [])),
      ...withMember(teammate, ...character(teammate)),
      ...Object.entries(conds).map(([name, value]) =>
        conditionalEntries(key, wearer, null)(name, value)
      ),
    ])
  )
  const wearerCalc = calc.withTag({ src: wearer, dst: wearer })
  return {
    stat: (member: CharacterKey, stat: Stat, hit: Tag) =>
      calc
        .withTag({ src: member, dst: member })
        .compute(
          convert(ownTag, { et: 'own', src: member }).final[stat].withTag(hit)
        ).val,
    rows: wearerCalc
      .listFormulas(own.listing.buffs)
      .filter(({ tag }) => tag.sheet === key)
      .map((row) => ({ tag: row.tag, val: wearerCalc.compute(row).val })),
  }
}

/** Every kind of hit, by damage type and by skill type, and one with neither */
const allHits: DmgTag[] = [
  {},
  ...damageTypes.map((damageType1) => ({ damageType1 })),
  ...skillTypes.map((skillType1) => ({ skillType1 })),
]

it.each(
  Object.entries<SharedBonus>({ ...wengines, ...discs }) as [
    keyof typeof wengines | keyof typeof discs,
    SharedBonus,
  ][]
)(
  '%s lists its bonus once, and gives it once to each hit it covers',
  (key, bonus) => {
    const { wearer, row, stat, hits, otherHits = [], value } = bonus
    const on = setup(key, bonus)
    const off = setup(key, bonus, false)
    const gained = (member: CharacterKey, hit: DmgTag) =>
      on.stat(member, stat, hit) - off.stat(member, stat, hit)

    for (const hit of hits) {
      expect(gained(wearer, hit), JSON.stringify(hit)).toBeCloseTo(value)
      expect(gained(teammate, hit), JSON.stringify(hit)).toBeCloseTo(0)
    }

    // No other hit gets it, least of all from the listed row
    const isCovered = (hit: DmgTag) =>
      hits.some(
        ({ damageType1, skillType1 }) =>
          damageType1 === hit.damageType1 && skillType1 === hit.skillType1
      )
    const attributes = new Set([
      undefined,
      ...hits.map(({ attribute }) => attribute),
    ])
    const notCovered = [...attributes].flatMap((attribute) =>
      allHits
        .filter((hit) => !isCovered(hit))
        .map((hit) => (attribute ? { ...hit, attribute } : hit))
    )
    for (const hit of [...notCovered, ...otherHits])
      expect(gained(wearer, hit), JSON.stringify(hit)).toBeCloseTo(0)

    const otherwise =
      bonus.otherwise ??
      (bonus.conds && { conds: objMap(bonus.conds, () => 0), value: 0 })
    if (otherwise) {
      const other = setup(key, { wearer, conds: otherwise.conds })
      for (const hit of hits)
        expect(
          other.stat(wearer, stat, hit) - off.stat(wearer, stat, hit),
          JSON.stringify(hit)
        ).toBeCloseTo(otherwise.value)
    }

    const rows = on.rows.filter(
      ({ tag }) =>
        tag.name === row ||
        (tag.q === stat && (tag.damageType1 || tag.skillType1))
    )
    expect(rows.map(({ tag }) => tag.name)).toEqual([row])
    expect(rows[0].val).toBeCloseTo(value)
  }
)

it('Angel in the Shell gives nothing to a wearer who is not Ether', () => {
  const { conds, stat, hits } = wengines.AngelInTheShell
  const piper = { wearer: 'Piper', conds } as const
  const [on, off] = [true, false].map((equipped) =>
    setup('AngelInTheShell', piper, equipped)
  )
  for (const hit of hits)
    expect(on.stat('Piper', stat, hit)).toBeCloseTo(
      off.stat('Piper', stat, hit)
    )
})
