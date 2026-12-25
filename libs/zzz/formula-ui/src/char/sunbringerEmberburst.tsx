import { objMap } from '@genshin-optimizer/common/util'
import type { IConditionalData } from '@genshin-optimizer/game-opt/engine'
import type { Document, TagField } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey, SkillKey } from '@genshin-optimizer/zzz/consts'
import { allSkillKeys } from '@genshin-optimizer/zzz/consts'
import * as Sunbringer from '@genshin-optimizer/zzz/formula/meta/char/Sunbringer'
import dm from '@genshin-optimizer/zzz/stats/char/Sunbringer'
import type { ReactNode } from 'react'
import { trans } from '../util'

const key: CharacterKey = 'Sunbringer'
const [chg, ch] = trans('char', key)
const cond = Sunbringer.conditionals

export const sunbringerEmberburstField: TagField = {
  title: ch('emberburst_dmg'),
  fieldRef: Sunbringer.formulas.core_emberburst.tag,
}

/** `<ability>_uses` (Core Passive skills) or `m2_<ability>_uses` (other skills) */
const usesConditionalName = /^(m2_)?(.+)_uses$/

/** An input counting how many times an ability builds up Embermark before Emberburst */
export type EmbermarkUses = {
  skill: SkillKey
  ability: string
  /** Only builds up Embermark from Mindscape 2 */
  m2: boolean
  metadata: IConditionalData
}

/** Every Embermark use-count conditional of the formula sheet, in the order of the skill sheet */
const usesConditionals: EmbermarkUses[] = Object.values(cond)
  .flatMap((metadata) => {
    const match = metadata.name.match(usesConditionalName)
    if (!match) return []
    const [, m2, ability] = match
    const skill = allSkillKeys.find((skill) => ability in dm[skill])
    if (!skill)
      throw new Error(
        `[zzz-formula-ui] Sunbringer conditional ${metadata.name} counts an unknown ability`
      )
    return [{ skill, ability, m2: !!m2, metadata }]
  })
  .sort(
    (a, b) =>
      allSkillKeys.indexOf(a.skill) - allSkillKeys.indexOf(b.skill) ||
      Object.keys(dm[a.skill]).indexOf(a.ability) -
        Object.keys(dm[b.skill]).indexOf(b.ability)
  )

/** Use counts of the Core Passive skills, then of the skills that count from Mindscape 2 */
export const sunbringerEmbermarkUses = {
  core: usesConditionals.filter(({ m2 }) => !m2),
  m2: usesConditionals.filter(({ m2 }) => m2),
}

function conditionalDoc(
  metadata: IConditionalData,
  label: ReactNode
): Document {
  return {
    type: 'conditional',
    conditional: {
      label,
      metadata,
      fields: [sunbringerEmberburstField],
    },
  }
}

// One label for all counters of a kind, so that a list can name them once.
const usesLabel = ch('embermarkUses')
const m2UsesLabel = ch('m2_embermarkUses')

/** Use counts shown under each skill ability, for `createBaseSheet`'s `perSkillAbility` */
export const sunbringerEmberburstUsesPerAbility = usesConditionals.reduce(
  (bySkill, { skill, ability, m2, metadata }) => {
    const byAbility = (bySkill[skill] ??= {})
    byAbility[ability] = [
      ...(byAbility[ability] ?? []),
      conditionalDoc(metadata, m2 ? m2UsesLabel : usesLabel),
    ]
    return bySkill
  },
  {} as Partial<Record<SkillKey, Record<string, Document[]>>>
)

export const sunbringerMaimDocuments: Document[] = [
  conditionalDoc(cond.maimInstances, ch('maimInstances')),
  conditionalDoc(cond.teammateMaimDmg, ch('teammateMaimDmg')),
]

type M4BonusSkill = (typeof cond.devoteesPhantom.list)[number]

/** The ability each `devoteesPhantom` option gives the Mindscape 4 bonus to */
export const sunbringerM4BonusAbilities: Record<
  M4BonusSkill,
  { skill: SkillKey; ability: string }
> = {
  torchOfEternalDay: {
    skill: 'special',
    ability: 'EXSpecialAttackKindledLightTorchOfEternalDay',
  },
  reshapeTheWorld: {
    skill: 'chain',
    ability: 'UltimateThisWishShallReshapeTheWorld',
  },
}

const m4BonusSkillLabels = objMap(
  sunbringerM4BonusAbilities,
  ({ skill, ability }): ReactNode => chg(`${skill}.${ability}.name`)
)

export const sunbringerM4Documents: Document[] = [
  {
    type: 'conditional',
    conditional: {
      // Value 0 is "not used", and value `i` is `list[i - 1]`
      label: (_, value) => {
        const skill = cond.devoteesPhantom.list[value - 1]
        return skill ? m4BonusSkillLabels[skill] : ch('devoteesPhantom')
      },
      metadata: cond.devoteesPhantom,
      fields: [sunbringerEmberburstField],
    },
  },
]
