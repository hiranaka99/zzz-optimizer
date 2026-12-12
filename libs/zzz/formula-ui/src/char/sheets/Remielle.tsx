import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { Calculator } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  own,
  Remielle,
  remielleFluxAttribute,
  remielleStoredVoidflares,
} from '@genshin-optimizer/zzz/formula'
import { useZzzCalcContext } from '../../hooks/useZzzCalcContext'
import { st, trans } from '../../util'
import {
  OrdinaryLuminizeStatus,
  ordinaryStore,
} from '../OrdinaryLuminizeStatus'
import { specialStoreDocument } from '../remielleSpecialVoidflares'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Remielle'
const [, ch] = trans('char', key)
const cond = Remielle.conditionals
const buff = Remielle.buffs
const formula = Remielle.formulas

// Each occurrence edits the same saved selection, including on teammate cards.
const phaseFlow = {
  metadata: cond.phaseFlow,
  label: (_: unknown, value: number) =>
    ch(`phaseFlow.${cond.phaseFlow.list[value - 1] ?? 'inactive'}`),
}
const prismatic = {
  metadata: cond.prismatic,
  label: (_: unknown, value: number) =>
    ch(`prismatic.${cond.prismatic.list[value - 1] ?? 'inactive'}`),
}

/** A document with one Luminize formula, titled from char_Remielle */
function luminizeDocument(
  name: keyof typeof formula
): Document & { requiresFormula: string } {
  return {
    type: 'fields',
    requiresFormula: name,
    fields: [
      {
        title: <LuminizeTitle name={name} />,
        fieldRef: formula[name].tag,
        showZero: true,
      },
    ],
  }
}

const luminizeInputDocuments: Document[] = [
  { type: 'text', text: ch('luminizeNote') },
  {
    type: 'fields',
    fields: [
      {
        title: ch('voidflareSource'),
        fieldValue: <OrdinaryLuminizeStatus showLegacy />,
      },
    ],
  },
  {
    type: 'conditional',
    conditional: {
      // Unset also counts as the maximum, so mark it apart from that option
      label: (_, value) =>
        ch(value ? 'storedVoidflares' : 'storedVoidflares_default', {
          count: remielleStoredVoidflares(value),
        }),
      metadata: cond.storedVoidflares,
    },
  },
]

function specialAttribute(calc: Calculator) {
  const attribute = String(calc.compute(remielleFluxAttribute).val)
  return attribute === 'lumiflux' ? undefined : attribute
}

function LuminizeTitle({
  name,
  special = false,
}: {
  name: keyof typeof formula
  special?: boolean
}) {
  // Saved targets can render without a squad calculator.
  const calc = useZzzCalcContext()
  const attribute =
    calc &&
    (special ? specialAttribute(calc) : ordinaryStore(calc).source?.attribute)
  return attribute ? (
    <>
      {st(`attributes.${attribute}`)} · {ch(name)}
    </>
  ) : (
    ch(name)
  )
}

/** Special Voidflares: how they differ, and their Luminize for each skill */
const specialLuminizeDocuments: Document[] = [
  {
    type: 'text',
    text: (calc) =>
      ch(
        specialAttribute(calc) ? 'specialLuminizeNote' : 'specialLuminizeSolo'
      ),
  },
  specialStoreDocument,
  {
    type: 'fields',
    fields: (
      [
        'assist_specialLuminize_dmg',
        'ult_specialLuminize_dmg',
        'basic_rainbowsEnd_specialLuminize_dmg',
        'basic_fleetingGrace_specialLuminize_dmg',
      ] as const
    ).map((name) => ({
      title: <LuminizeTitle name={name} special />,
      fieldRef: formula[name].tag,
      showZero: (calc) =>
        calc
          .listFormulas(own.listing.formulas)
          .some(({ tag }) => tag.sheet === key && tag.name === name),
    })),
  },
]

const sheet = createBaseSheet(key, {
  perSkillAbility: {
    basic: {
      BasicAttackRainbowsEnd: [
        luminizeDocument('basic_rainbowsEnd_luminize_dmg'),
      ],
      BasicAttackFleetingGrace: [
        luminizeDocument('basic_fleetingGrace_luminize_dmg'),
      ],
    },
    special: {
      SpecialAttackOdeToDawnRadiantTurn: [
        { type: 'text', text: ch('radiantTurnNote') },
        {
          type: 'conditional',
          conditional: {
            ...phaseFlow,
            fields: [fieldForBuff(buff.special_common_dmg_)],
          },
        },
      ],
    },
    chain: {
      UltimateDazzlingCurtainCall: [luminizeDocument('ult_luminize_dmg')],
    },
    assist: {
      AssistFlowerFeatherDance: [luminizeDocument('assist_luminize_dmg')],
    },
  },
  core: [
    {
      type: 'fields',
      fields: [
        // Not fieldForBuff: the stat label would read as her own Anomaly Effect Strength
        {
          title: ch('refringeCoefficient'),
          fieldRef: buff.core_refringeCoefficient.tag,
        },
      ],
    },
    { type: 'text', text: ch('refringedNote') },
    {
      type: 'conditional',
      conditional: {
        label: ch('refringed'),
        metadata: cond.refringed,
        fields: [fieldForBuff(buff.core_refringed_anomEffect_)],
      },
    },
    ...luminizeInputDocuments,
  ],
  ability: [
    {
      type: 'fields',
      // Not fieldForBuff: the stat label would read as plain ATK, not the squad's
      fields: [{ title: ch('ability_atk'), fieldRef: buff.ability_atk.tag }],
    },
    {
      type: 'conditional',
      conditional: {
        ...phaseFlow,
        fields: [fieldForBuff(buff.ability_dazeInc_)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        ...prismatic,
        fields: [fieldForBuff(buff.ability_anomBuildup_)],
      },
    },
  ],
  m1: [
    ...specialLuminizeDocuments,
    {
      type: 'conditional',
      conditional: {
        ...phaseFlow,
        fields: [
          // Not fieldForBuff: the stat label would drop "other squad members'"
          {
            title: ch('m1_anomaly_dmg_'),
            fieldRef: buff.m1_anomaly_dmg_.tag,
          },
        ],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        ...prismatic,
        fields: [
          // Not fieldForBuff: the stat label would drop "Anomaly agents'"
          {
            title: ch('m2_anomaly_defIgn_'),
            fieldRef: buff.m2_anomaly_defIgn_.tag,
          },
        ],
      },
    },
  ],
})

export default sheet
