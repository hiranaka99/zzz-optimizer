import { ImgIcon } from '@genshin-optimizer/common/ui'
import { evalIfFunc } from '@genshin-optimizer/common/util'
import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import {
  DocumentContent,
  DocumentGroupProvider,
  isTagField,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { read } from '@genshin-optimizer/pando/engine'
import { commonDefIcon } from '@genshin-optimizer/zzz/assets/common'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allSkillKeys } from '@genshin-optimizer/zzz/consts'
import { type Calculator, own } from '@genshin-optimizer/zzz/formula'
import { ZCard } from '@genshin-optimizer/zzz/ui/card'
import { Box, Stack, Typography } from '@mui/material'
import { type ReactNode, useMemo } from 'react'
import {
  useCharCatalogRows,
  useSetupColumns,
  useZzzCalcContext,
} from '../hooks'
import {
  skillSectionFlatIconKey,
  talentSheetElementIcon,
  talentSheetElementLabel,
} from '../optPanelSections'
import { isKitSheetSectionUnlocked } from '../teammate/teamBuffDocuments'
import { charSheets } from '../teamSheets'
import { st } from '../util'
import {
  allMindscapeSheetElementKeys,
  allTalentSheetElementKey,
} from './consts'
import { injectAllAbilityFieldsIntoSkillDocuments } from './skillDocuments'

const nonSkillSheetKeys = allTalentSheetElementKey.filter(
  (
    k
  ): k is Exclude<
    (typeof allTalentSheetElementKey)[number],
    | (typeof allSkillKeys)[number]
    | (typeof allMindscapeSheetElementKeys)[number]
  > =>
    !allSkillKeys.includes(k as (typeof allSkillKeys)[number]) &&
    !allMindscapeSheetElementKeys.includes(
      k as (typeof allMindscapeSheetElementKeys)[number]
    )
)

const talentSheetDocumentsSx = {
  mb: 1,
  overflow: 'hidden',
} as const

const mechanicsSectionCardSx = {
  overflow: 'hidden',
} as const

function CharMechanicsSectionHeader({
  iconSrc,
  children,
}: {
  iconSrc?: string
  children: ReactNode
}) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        px: 2,
        py: 1.25,
        borderBottom: (theme) =>
          `1px solid ${theme.palette.contentLight.light}`,
      }}
    >
      {iconSrc && <ImgIcon src={iconSrc} size={1.5} />}
      <Typography
        variant="h6"
        component="h3"
        sx={{ fontSize: '1.1rem', fontWeight: 700, lineHeight: 1.3 }}
      >
        {children}
      </Typography>
    </Box>
  )
}

function documentStartsSection(doc: Document): boolean {
  return (doc.type === 'text' || doc.type === 'fields') && doc.header != null
}

/** Split flat sheet documents into subsections */
function groupDocumentsBySection(documents: Document[]): Document[][] {
  const groups: Document[][] = []
  for (const doc of documents) {
    if (documentStartsSection(doc) || groups.length === 0) {
      groups.push([doc])
    } else {
      groups[groups.length - 1].push(doc)
    }
  }
  return groups.filter((group) => group.length > 0)
}

/** Whether a document shows a text, a setting or a value that isn't 0. */
function hasContent(document: Document, calc: Calculator): boolean {
  switch (document.type) {
    case 'text':
      return evalIfFunc(document.text, calc) != null
    case 'fields':
      return document.fields.some(
        (field) =>
          !isTagField(field) || !!calc.compute(read(field.fieldRef)).val
      )
    case 'conditional':
      return true
  }
}

function TalentSheetDocuments({ documents }: { documents: Document[] }) {
  if (!documents.length) return null
  return (
    <DocumentGroupProvider heading="h4">
      <ZCard bgt="normal" sx={talentSheetDocumentsSx}>
        {documents.map((document, i) => (
          <DocumentContent
            key={i}
            document={document}
            typoVariant="body2"
            collapse={document.type === 'text'}
          />
        ))}
      </ZCard>
    </DocumentGroupProvider>
  )
}

function GroupedTalentSheetDocuments({ documents }: { documents: Document[] }) {
  const groups = useMemo(() => groupDocumentsBySection(documents), [documents])
  if (!groups.length) return null
  if (groups.length === 1) {
    return <TalentSheetDocuments documents={groups[0]} />
  }
  return (
    <Stack spacing={1.5}>
      {groups.map((group, i) => (
        <TalentSheetDocuments key={i} documents={group} />
      ))}
    </Stack>
  )
}

function CharMechanicsSectionCard({
  iconSrc,
  title,
  children,
}: {
  iconSrc?: string
  title: ReactNode
  children: ReactNode
}) {
  return (
    <ZCard bgt="light" sx={mechanicsSectionCardSx}>
      <CharMechanicsSectionHeader iconSrc={iconSrc}>
        {title}
      </CharMechanicsSectionHeader>
      <Box sx={{ px: 1.5, py: 1.5 }}>{children}</Box>
    </ZCard>
  )
}

export function CharMechanicsGroupedDisplay({
  charKey,
}: {
  charKey: CharacterKey
}) {
  const calc = useZzzCalcContext()
  const { abilityFieldsBySkill } = useCharCatalogRows(charKey, calc)

  const skillSections = useMemo(
    () =>
      allSkillKeys
        .map((skill) => {
          const staticDocs = charSheets[charKey]![skill]?.documents ?? []
          const documents = injectAllAbilityFieldsIntoSkillDocuments(
            staticDocs,
            skill,
            abilityFieldsBySkill
          )
          return { skill, documents }
        })
        .filter(({ documents }) => documents.length > 0),
    [abilityFieldsBySkill, charKey]
  )

  const mindscape = calc?.compute(own.char.mindscape).val ?? 0
  // Most Agents' Awakened Potential does nothing before Potential Lv. 2. Its
  // header alone would suggest otherwise.
  const hasPotential =
    !calc ||
    !!charSheets[charKey]!.potential?.documents.some((document) =>
      hasContent(document, calc)
    )
  const cards = useMemo(() => {
    const cards: MechanicsCard[] = [
      ...skillSections.map(({ skill, documents }) => ({
        key: skill,
        weight: documentsWeight(documents),
        node: (
          <CharMechanicsSectionCard
            key={skill}
            iconSrc={commonDefIcon(
              skillSectionFlatIconKey(skill) as Parameters<
                typeof commonDefIcon
              >[0]
            )}
            title={st(`skills.${skill}`)}
          >
            <GroupedTalentSheetDocuments documents={documents} />
          </CharMechanicsSectionCard>
        ),
      })),
      ...nonSkillSheetKeys.flatMap((sheetKey) => {
        const element = charSheets[charKey]![sheetKey]
        if (!element?.documents.length) return []
        if (sheetKey === 'potential' && !hasPotential) return []
        return [
          {
            key: sheetKey,
            weight: documentsWeight(element.documents),
            node: (
              <CharMechanicsSectionCard
                key={sheetKey}
                iconSrc={talentSheetElementIcon(sheetKey)}
                title={talentSheetElementLabel(sheetKey)}
              >
                <GroupedTalentSheetDocuments documents={element.documents} />
              </CharMechanicsSectionCard>
            ),
          },
        ]
      }),
    ]
    const mindscapes = allMindscapeSheetElementKeys.map((sheetKey) => {
      const documents = charSheets[charKey]![sheetKey]?.documents ?? []
      return {
        sheetKey,
        documents: isKitSheetSectionUnlocked(sheetKey, mindscape)
          ? documents
          : documents.filter((doc) => doc.type === 'text'),
      }
    })
    const mindscapeDocs = mindscapes.flatMap(({ documents }) => documents)
    if (mindscapeDocs.length)
      cards.push({
        key: 'mindscapes',
        weight: documentsWeight(mindscapeDocs),
        node: (
          <CharMechanicsSectionCard key="mindscapes" title={st('mindscapes')}>
            <Stack spacing={1.5}>
              {mindscapes.flatMap(({ sheetKey, documents }) =>
                groupDocumentsBySection(documents).map((group, i) => (
                  <TalentSheetDocuments
                    key={`${sheetKey}_${i}`}
                    documents={group}
                  />
                ))
              )}
            </Stack>
          </CharMechanicsSectionCard>
        ),
      })

    return cards
  }, [skillSections, charKey, mindscape, hasPotential])
  return <MechanicsColumns cards={cards} />
}

type MechanicsCard = { key: string; weight: number; node: ReactNode }

/** Narrowest a column of mechanics cards may get before dropping a column. */
const MECHANICS_MIN_COLUMN_PX = 520
/** Matches the columns' `gap: 2`. */
const MECHANICS_GAP_PX = 16

/** Rough height of a run of documents: one line each, plus one per field. */
function documentsWeight(documents: Document[]): number {
  return documents.reduce((sum, doc) => {
    const fields =
      doc.type === 'fields'
        ? doc.fields.length
        : doc.type === 'conditional'
          ? (doc.conditional.fields?.length ?? 0)
          : 0
    return sum + 1 + fields
  }, 0)
}

/**
 * Lays the mechanics cards out in as many columns as the width allows, read
 * top to bottom then left to right. Cards are cut into runs of roughly equal
 * estimated height; the split depends only on the column count, so expanding
 * a description never moves a card to another column.
 */
function MechanicsColumns({ cards }: { cards: MechanicsCard[] }) {
  const { ref, count } = useSetupColumns(
    MECHANICS_MIN_COLUMN_PX,
    MECHANICS_GAP_PX
  )
  const columns = useMemo(() => {
    const groups = Math.min(count, cards.length) || 1
    const target = cards.reduce((sum, card) => sum + card.weight, 0) / groups
    const result: MechanicsCard[][] = [[]]
    let height = 0
    for (const card of cards) {
      const current = result[result.length - 1]
      // Start the next column once adding this card overshoots the target
      // by more than stopping short of it would undershoot.
      if (
        result.length < groups &&
        current.length &&
        Math.abs(height + card.weight - target) > Math.abs(height - target)
      ) {
        result.push([card])
        height = card.weight
      } else {
        current.push(card)
        height += card.weight
      }
    }
    return result
  }, [cards, count])
  return (
    <Box
      ref={ref}
      sx={{
        display: 'grid',
        gap: `${MECHANICS_GAP_PX}px`,
        alignItems: 'start',
        gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
        pb: 1,
      }}
    >
      {columns.map((column) => (
        <Stack key={column[0]?.key ?? 'empty'} spacing={2}>
          {column.map((card) => card.node)}
        </Stack>
      ))}
    </Box>
  )
}
