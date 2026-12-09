import type { IConditionalData } from '@genshin-optimizer/game-opt/engine'
import type { Document, TagField } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey, SkillKey } from '@genshin-optimizer/zzz/consts'
import { allSkillKeys } from '@genshin-optimizer/zzz/consts'
import { Sunbringer } from '@genshin-optimizer/zzz/formula'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import type { ReactNode } from 'react'
import { trans } from '../util'

const key: CharacterKey = 'Sunbringer'
const dm = mappedStats.char[key]
const [chg, ch] = trans('char', key)
const cond = Sunbringer.conditionals

export const sunbringerEmberburstField: TagField = {
  title: ch('emberburst_dmg'),
  fieldRef: Sunbringer.formulas.core_emberburst.tag,
}

/** `<ability>_uses` (Core Passive skills) or `m2_<ability>_uses` (other skills) */
const usesConditionalName = /^(m2_)?(.+)_uses$/

/** Every Embermark use-count conditional of the formula sheet, with the ability it counts */
const usesConditionals = Object.values(cond).flatMap((metadata) => {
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

/** Use counts shown under each skill ability, for `createBaseSheet`'s `perSkillAbility` */
export const sunbringerEmberburstUsesPerAbility = usesConditionals.reduce(
  (bySkill, { skill, ability, m2, metadata }) => {
    const byAbility = (bySkill[skill] ??= {})
    byAbility[ability] = [
      ...(byAbility[ability] ?? []),
      conditionalDoc(metadata, ch(m2 ? 'm2_embermarkUses' : 'embermarkUses')),
    ]
    return bySkill
  },
  {} as Partial<Record<SkillKey, Record<string, Document[]>>>
)

export const sunbringerMaimDocuments: Document[] = [
  conditionalDoc(cond.maimInstances, ch('maimInstances')),
  conditionalDoc(cond.teammateMaimDmg, ch('teammateMaimDmg')),
]

const m4BonusSkillLabels: Record<
  (typeof cond.devoteesPhantom.list)[number],
  ReactNode
> = {
  torchOfEternalDay: chg(
    'special.EXSpecialAttackKindledLightTorchOfEternalDay.name'
  ),
  reshapeTheWorld: chg('chain.UltimateThisWishShallReshapeTheWorld.name'),
}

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

/** All Emberburst inputs in one list, for pages that don't show the full sheet */
export const sunbringerEmberburstDocuments: Document[] = [
  { type: 'text', text: ch('emberburstDesc') },
  { type: 'fields', fields: [sunbringerEmberburstField] },
  ...usesConditionals.map(({ skill, ability, m2, metadata }) =>
    conditionalDoc(
      metadata,
      <>
        {chg(`${skill}.${ability}.name`)}
        {m2 && <> {ch('m2Only')}</>}
      </>
    )
  ),
  ...sunbringerMaimDocuments,
  ...sunbringerM4Documents,
]
