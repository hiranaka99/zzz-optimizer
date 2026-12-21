import type { SquadMember } from '../char/testSquad'
import {
  anomalySquad,
  anomalySquadHits,
  characterId,
  defGain,
  phoenix,
  resGain,
  testDirectIgnores,
  windswept,
} from './testIgnoreTable'

const extra = () => [windswept]

/** 1.56 initial Energy Regen at Core F is 1.33 steps of 0.12 over 1.4 */
const m0_defIgn_ = 0.06 + (1.56 - 1.4) / 12
/** Mindscape 1 raises the DEF ignore to 140% and ignores 5% Electric RES */
const m1_defIgn_ = m0_defIgn_ * 1.4
const m1Gain = defGain(m1_defIgn_) * resGain(0.05)

const cissia = (mindscape: number, venom: boolean): SquadMember => ({
  key: 'Cissia',
  mindscape,
  conds: { venom: +venom },
})

/** Grace, an Electric teammate, whose Vortex and Wind Abloom Velina makes */
const withGrace =
  (mindscape: number) =>
  (on: boolean): SquadMember[] => [
    cissia(mindscape, on),
    { key: 'Grace' },
    {
      key: 'Velina',
      conds: { windAbloom: 2, vortexContributor: characterId('Grace') },
    },
  ]

// Values: HakushinData c89ce79, character/1521.json#L1478 and #L1588 (3.4).
// Hook: Cissia_UniqueSkill.json#L1059-L1083, linked in the sheet.
testDirectIgnores([
  {
    source: 'Cissia Core Passive',
    listed: ['Cissia', 'core_electric_defIgn_', m0_defIgn_],
    squad: (on) => anomalySquad(cissia(0, on)),
    extra,
    direct: [
      ['Cissia', 'standardDmgInst', defGain(m0_defIgn_)],
      ['Velina', 'standardDmgInst', 1],
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Cissia', 'electric'),
  },
  {
    source: 'Cissia Core Passive on teammates',
    listed: ['Grace', 'core_electric_defIgn_', m0_defIgn_],
    squad: withGrace(0),
    extra,
    direct: [
      ['Grace', 'standardDmgInst', defGain(m0_defIgn_)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Grace', 'anomalyDmgInst'], // Shock
      ['Grace', 'disorderDmgInst_electric'],
      ['Grace', 'vortexDmgInst_electric'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Cissia M1',
    listed: ['Cissia', 'm1_electric_resIgn_', 0.05],
    squad: (on) => anomalySquad(cissia(1, on)),
    extra,
    direct: [
      ['Cissia', 'standardDmgInst', m1Gain],
      ['Velina', 'standardDmgInst', 1],
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Cissia', 'electric'),
  },
  {
    source: 'Cissia M1 on teammates',
    listed: ['Grace', 'm1_electric_resIgn_', 0.05],
    squad: withGrace(1),
    extra,
    direct: [
      ['Grace', 'standardDmgInst', m1Gain],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Grace', 'anomalyDmgInst'], // Shock
      ['Grace', 'disorderDmgInst_electric'],
      ['Grace', 'vortexDmgInst_electric'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: "Cissia M1 with a teammate's Abloom",
    listed: ['Grace', 'm1_electric_resIgn_', 0.05],
    // Phoenix takes Velina's place, to trigger Grace's own Abloom
    squad: (on) => [cissia(1, on), { key: 'Grace' }, phoenix],
    direct: [['Grace', 'standardDmgInst', m1Gain]],
    anomaly: [['Grace', 'abloomDmgInst']],
  },
])
