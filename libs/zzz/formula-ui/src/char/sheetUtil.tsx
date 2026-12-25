import { ImgIcon } from '@genshin-optimizer/common/ui'
import { objKeyMap } from '@genshin-optimizer/common/util'
import type { IFormulaData } from '@genshin-optimizer/game-opt/engine'
import type {
  Document,
  UISheetElement,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  commonDefIcon,
  mindscapeDefIcon,
} from '@genshin-optimizer/zzz/assets/common'
import type { CharacterKey, SkillKey } from '@genshin-optimizer/zzz/consts'
import { allSkillKeys } from '@genshin-optimizer/zzz/consts'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import { own } from '@genshin-optimizer/zzz/formula'
import { potential as potentials } from '@genshin-optimizer/zzz/stats/shared'
import { tagToTagField, trans } from '../util'
import type { CharUISheet } from './consts'
import { skillAbilityTextDocument } from './sheetDocuments'

type AddlDocuments = {
  /** Hits with a generated name whose description belongs to the parent skill. */
  headerOnlyAbilities?: readonly string[]
  /** Abilities to hide until Potential Lv. 1, which adds them. */
  enhancedOnlyAbilities?: readonly string[]
  perSkillAbility?: Partial<
    Record<SkillKey, Partial<Record<string, Document[]>>>
  >
  core?: Document[]
  ability?: Document[]
  potential?: Document[]
  /** Hide the Potential section at the levels without a Potential Awakening */
  hidePotentialUntilAwakened?: boolean
  m1?: Document[]
  m2?: Document[]
  m3?: Document[]
  m4?: Document[]
  m5?: Document[]
  m6?: Document[]
}

// Creates the base sheet for a character, including all skill dmg, daze and anom values
export function createBaseSheet(
  key: CharacterKey,
  dm: Record<SkillKey, object>,
  addlDocuments: AddlDocuments = {}
): CharUISheet {
  return {
    ...createSkillsSheets(key, dm, addlDocuments),
    core: createCoreAndAbilitySheet(
      key,
      addlDocuments?.core,
      addlDocuments?.ability
    ),
    ...(potentials[key].length > 0
      ? {
          potential: {
            ...createPotentialSheet(key, addlDocuments.potential),
            hidden: addlDocuments.hidePotentialUntilAwakened
              ? (calc) =>
                  !isPotentialAwakened(
                    key,
                    calc.compute(own.char.potential).val
                  )
              : undefined,
          },
        }
      : {}),
    m1: createMindscapeSheet(key, 1, addlDocuments?.m1),
    m2: createMindscapeSheet(key, 2, addlDocuments?.m2),
    m3: createMindscapeSheet(key, 3, addlDocuments?.m3),
    m4: createMindscapeSheet(key, 4, addlDocuments?.m4),
    m5: createMindscapeSheet(key, 5, addlDocuments?.m5),
    m6: createMindscapeSheet(key, 6, addlDocuments?.m6),
  }
}

export function fieldForBuff(buff: IFormulaData<Tag>) {
  return tagToTagField(buff.tag)
}

/** Fields titled with the agent's own label for each buff, from `char_<key>.json` */
export function buffFieldFor<Buffs extends Record<string, { tag: Tag }>>(
  key: CharacterKey,
  buffs: Buffs
) {
  const [, ch] = trans('char', key)
  return (name: keyof Buffs & string) => ({
    ...tagToTagField(buffs[name].tag),
    title: ch(name),
  })
}

/**
 * The damage of one Abloom source (`abloomSource`), shown under its setting.
 * It is titled with the agent's own label, from `char_<key>.json`
 */
export function abloomDmgDocument(
  key: CharacterKey,
  { name, tag }: IFormulaData<Tag>
): Document {
  const [, ch] = trans('char', key)
  return {
    type: 'fields',
    fields: [{ title: ch(name), fieldRef: tag, showZero: false }],
  }
}

function createSkillsSheets(
  charKey: CharacterKey,
  dm: Record<SkillKey, object>,
  { perSkillAbility, headerOnlyAbilities, enhancedOnlyAbilities }: AddlDocuments
) {
  const [chg, _ch] = trans('char', charKey)
  return objKeyMap(
    allSkillKeys,
    (skill): UISheetElement => ({
      title: skill, // TODO: Translate. Though this doesn't seem to be shown anywhere
      img: commonDefIcon(`${skill}Flat`),
      documents: Object.keys(dm[skill]).flatMap((ability): Document[] => [
        skillAbilityTextDocument({
          abilityKey: ability,
          enhancedOnly: enhancedOnlyAbilities?.includes(ability),
          header: {
            icon: <ImgIcon src={commonDefIcon(`${skill}Flat`)} size={1.5} />,
            text: chg(`${skill}.${ability}.name`),
          },
          text: headerOnlyAbilities?.includes(ability)
            ? null
            : chg(`${skill}.${ability}.desc`),
        }),
        ...(perSkillAbility?.[skill]?.[ability] ?? []),
      ]),
    })
  )
}

function createCoreAndAbilitySheet(
  charKey: CharacterKey,
  addlCoreDocuments: Document[] = [],
  addlAbilityDocuments: Document[] = []
): UISheetElement {
  const [chg, _ch] = trans('char', charKey)
  return {
    title: 'core',
    documents: [
      {
        type: 'text',
        header: {
          icon: <ImgIcon src={commonDefIcon('coreFlat')} size={1.5} />,
          text: chg('core.name'),
        },
        text: (calc) => chg(`core.desc.${calc.compute(own.char.core).val}`),
      },
      ...addlCoreDocuments,
      {
        type: 'text',
        header: {
          icon: <ImgIcon src={commonDefIcon('coreFlat')} size={1.5} />,
          text: chg('ability.name'),
        },
        text: chg('ability.desc'),
      },
      ...addlAbilityDocuments,
    ],
  }
}

function createMindscapeSheet(
  charKey: CharacterKey,
  mindscape: 1 | 2 | 3 | 4 | 5 | 6,
  addlDocuments: Document[] = []
): UISheetElement {
  const [chg, _ch] = trans('char', charKey)
  return {
    title: `mindscape${mindscape}`,
    documents: [
      {
        type: 'text',
        header: {
          icon: <ImgIcon src={mindscapeDefIcon(mindscape)} size={1.5} />,
          text: chg(`mindscapes.${mindscape}.name`),
        },
        text: (
          <>
            {chg(`mindscapes.${mindscape}.desc`)}
            <br />
            <br />
            <i>{chg(`mindscapes.${mindscape}.flavor`)}</i>
          </>
        ),
      },
      ...addlDocuments,
    ],
  }
}

/**
 * Whether the agent has a Potential Awakening at Potential level `level`. Below
 * it, every Potential param is 0 and the generated text is empty.
 */
function isPotentialAwakened(key: CharacterKey, level: number): boolean {
  return potentials[key].some((params: readonly number[]) => params[level])
}

function createPotentialSheet(
  charKey: CharacterKey,
  addlPotentialDocuments: Document[] = []
): UISheetElement {
  const [chg, _ch] = trans('char', charKey)
  return {
    title: 'potential',
    documents: [
      {
        type: 'text',
        header: {
          icon: <ImgIcon src={commonDefIcon('coreFlat')} size={1.5} />,
          text: chg('potential.name'),
        },
        text: (calc) => {
          const level = calc.compute(own.char.potential).val
          // i18next would show the key of an empty text. The text loads
          // asynchronously, so this checks the params, not the text
          return isPotentialAwakened(charKey, level)
            ? chg(`potential.desc.${level}`)
            : null
        },
      },
      ...addlPotentialDocuments,
    ],
  }
}
