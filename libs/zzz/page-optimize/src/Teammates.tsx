import { CardThemed, ImgIcon } from '@genshin-optimizer/common/ui'
import { range } from '@genshin-optimizer/common/util'
import type { Read } from '@genshin-optimizer/game-opt/engine'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  DocumentDisplay,
  FieldDisplayList,
  SetConditionalContext,
  type SetConditionalFunc,
  SrcDstDisplayContext,
  type SrcDstDisplayContextObj,
  TagFieldDisplay,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { characterInterknot } from '@genshin-optimizer/zzz/assets/characters'
import {
  factionDefIcon,
  specialtyDefIcon,
} from '@genshin-optimizer/zzz/assets/common'
import type { CharacterKey, DiscSetKey } from '@genshin-optimizer/zzz/consts'
import {
  useCharacter,
  useCharacterContext,
  useDatabaseContext,
  useDiscSets,
  useDiscs,
  useTeamSlice,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import { isSharedConditional, type Tag } from '@genshin-optimizer/zzz/formula'
import {
  TeammateDiscSheetDisplay,
  TeammateWengineSheetDisplay,
  tagToTagField,
  useSetConditionals,
  useTeammateBuffDisplayData,
} from '@genshin-optimizer/zzz/formula-ui'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { ElementIcon } from '@genshin-optimizer/zzz/svgicons/element'
import { ZCard } from '@genshin-optimizer/zzz/ui/card'
import {
  CharacterName,
  CharacterSingleSelectionModal,
  OptimizeLink,
} from '@genshin-optimizer/zzz/ui/character'
import { Box, Button, Grid, Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import {
  memo,
  Suspense,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { BangbooSlot } from './Bangboo'

const EXTRA_TEAMMATE_SLOTS = [1, 2] as const

// This file does three things for the squad, whose Bangboo has its own file:
// - Pick which characters are teammates
// - Scope sheet UI + conditionals to `src=teammate` → `dst=main`
// - Render only the teammate buffs that actually affect the main unit
export function TeammatesSection() {
  const { database } = useDatabaseContext()
  const { key: mainCharacterKey } = useCharacterContext()!
  const teammates = useTeamSlice(mainCharacterKey, (team) =>
    team.teammates.map((mate) => mate.characterKey)
  )!
  const [pickingSlot, setPickingSlot] = useState<1 | 2>()
  const setTeammate = useCallback(
    (teammateKey: CharacterKey | null, slot: 1 | 2) => {
      database.teams.setTeammate(mainCharacterKey, teammateKey, slot - 1)
    },
    [mainCharacterKey, database.teams]
  )

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1,
        alignItems: 'start',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
      }}
    >
      <Suspense fallback={false}>
        <CharacterSingleSelectionModal
          show={pickingSlot !== undefined}
          onHide={() => setPickingSlot(undefined)}
          onSelect={(ck) => {
            if (pickingSlot) {
              // An outdated tab would add them to its roster in memory only.
              if (ck && database.isCurrent()) database.chars.getOrCreate(ck)
              setTeammate(ck, pickingSlot)
            }
            setPickingSlot(undefined)
          }}
          showNone
          characterFilter={(ck) => ck !== mainCharacterKey}
        />
      </Suspense>
      {EXTRA_TEAMMATE_SLOTS.map((slot) => (
        <TeammateSlotColumn
          key={slot}
          slot={slot}
          teammateKey={teammates[slot]}
          mainCharacterKey={mainCharacterKey}
          onPick={setPickingSlot}
        />
      ))}
      <BangbooSlot />
    </Box>
  )
}

const TeammateSlotColumn = memo(function TeammateSlotColumn({
  slot,
  teammateKey,
  mainCharacterKey,
  onPick,
}: {
  slot: 1 | 2
  teammateKey: CharacterKey | undefined
  mainCharacterKey: CharacterKey
  onPick: (slot: 1 | 2) => void
}) {
  return (
    <Stack
      sx={{
        gap: 1,
        height: '100%',
      }}
    >
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button
          fullWidth
          color={
            (teammateKey && getCharacterMeta(teammateKey).attribute) ||
            undefined
          }
          onClick={() => onPick(slot)}
        >
          {(teammateKey && <CharacterName characterKey={teammateKey} />) ||
            `Add ${slot === 1 ? 'First' : 'Second'} Teammate`}
        </Button>
        {teammateKey && (
          <OptimizeLink
            characterKey={teammateKey}
            sx={{ flexShrink: 0, minHeight: { xs: 44, md: 32 } }}
          />
        )}
      </Box>
      {teammateKey && (
        <>
          <TeammateProfileCard teammateKey={teammateKey} />
          <TeammateBuffs
            teammateKey={teammateKey}
            mainCharacterKey={mainCharacterKey}
          />
        </>
      )}
    </Stack>
  )
})

function TeammateProfileCard({ teammateKey }: { teammateKey: CharacterKey }) {
  const profileIcons = teammateProfileIcons(teammateKey)
  return (
    <ZCard bgt="dark">
      <Grid
        container
        sx={{ display: 'flex', padding: 0.5 }}
        columns={{ xs: 2, lg: 4 }}
        spacing={0.5}
      >
        {range(0, 2).map((iconIndex) => (
          <Grid
            key={iconIndex}
            size={1}
            sx={{
              height: '90px',
            }}
          >
            <TeammateIconCard>
              <ImgIcon size={5} src={profileIcons[iconIndex]} />
            </TeammateIconCard>
          </Grid>
        ))}
        <Grid size={1}>
          <TeammateIconCard>
            <ElementIcon
              ele={getCharacterMeta(teammateKey)?.attribute}
              iconProps={{ sx: { width: '2.5em', height: '2.5em' } }}
            />
          </TeammateIconCard>
        </Grid>
      </Grid>
    </ZCard>
  )
}

function TeammateBuffs({
  teammateKey,
  mainCharacterKey,
}: {
  teammateKey: CharacterKey
  mainCharacterKey: CharacterKey
}) {
  // Pull teammate loadout. We only display buffs that would apply to the
  // currently-optimized (main) character.
  const character = useCharacter(teammateKey)
  const discs = useDiscs(character?.equippedDiscs)
  const sets = useDiscSets(discs)
  const wengine = useWengine(character?.equippedWengine)
  const tag = useMemo(
    () => teammateCalcTag(teammateKey, mainCharacterKey),
    [teammateKey, mainCharacterKey]
  )

  return (
    <TeammateConditionalProvider
      teammateKey={teammateKey}
      mainCharacterKey={mainCharacterKey}
    >
      <TagContext.Provider value={tag}>
        <TeammateBuffsContent
          teammateKey={teammateKey}
          mindscape={character?.mindscape ?? 0}
          sets={sets}
          wengine={wengine}
        />
      </TagContext.Provider>
    </TeammateConditionalProvider>
  )
}

function TeammateBuffsContent({
  teammateKey,
  mindscape,
  sets,
  wengine,
}: {
  teammateKey: CharacterKey
  mindscape: number
  sets: Partial<Record<DiscSetKey, number>>
  wengine: ReturnType<typeof useWengine>
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  // Filtered kit / wengine / disc documents for teammate team buffs.
  const {
    kitDocuments,
    wengineDocuments,
    discDisplays,
    listingOnlyReads,
    hiddenOutsideRoster,
  } = useTeammateBuffDisplayData({
    teammateKey,
    mindscape,
    sets,
    wengine,
  })

  if (
    !hasAnyContent(
      kitDocuments,
      wengineDocuments,
      discDisplays,
      listingOnlyReads
    )
  )
    return null

  return (
    <CardThemed bgt="dark" sx={{ flexGrow: 1 }}>
      <Stack spacing={1} sx={{ p: 1 }}>
        {kitDocuments.map((document, index) => (
          <DocumentDisplay key={index} document={document} bgt="light" />
        ))}
        {hiddenOutsideRoster && (
          <Typography variant="body2" color="textSecondary" sx={{ px: 1 }}>
            {t('teammateOutsideRoster', {
              agent: t(`charNames_gen:${teammateKey}`),
            })}
          </Typography>
        )}
        {wengine && !!wengineDocuments.length && (
          <TeammateWengineSheetDisplay
            wengine={wengine}
            documents={wengineDocuments}
          />
        )}
        {discDisplays.map(({ setKey, pieces }) => (
          <TeammateDiscSheetDisplay
            key={setKey}
            setKey={setKey}
            pieces={pieces}
          />
        ))}
        <ListingOnlyFieldList reads={listingOnlyReads} />
      </Stack>
    </CardThemed>
  )
}

function TeammateConditionalProvider({
  teammateKey,
  mainCharacterKey,
  children,
}: {
  teammateKey: CharacterKey
  mainCharacterKey: CharacterKey
  children: ReactNode
}) {
  // Src is fixed by TagContext (this teammate); clear main-dst leftovers and
  // store dst=null so ownBuff + notOwnBuff both see the toggle. Coalesce still
  // shows legacy All/main rows as checked.
  const setConditionals = useSetConditionals(mainCharacterKey)
  const parentConditionals = useContext(ConditionalValuesContext)
  const parentSrcDstDisplay = useContext(SrcDstDisplayContext)
  const setConditional = useCallback<SetConditionalFunc>(
    (sheet, condKey, _src, _dst, condValue) => {
      const row = { sheet, condKey, src: teammateKey, dst: null, condValue }
      setConditionals(
        isSharedConditional(sheet, condKey)
          ? [row]
          : [{ ...row, dst: mainCharacterKey, condValue: 0 }, row]
      )
    },
    [setConditionals, teammateKey, mainCharacterKey]
  )
  const teammateConditionals = useMemo(
    () =>
      coalesceTeammateConditionals(
        parentConditionals,
        teammateKey,
        mainCharacterKey
      ),
    [parentConditionals, teammateKey, mainCharacterKey]
  )
  const srcDstDisplay = useMemo(
    () =>
      mergeTeammateSrcDstDisplay(
        parentSrcDstDisplay,
        teammateKey,
        mainCharacterKey
      ),
    [parentSrcDstDisplay, teammateKey, mainCharacterKey]
  )

  return (
    <SetConditionalContext.Provider value={setConditional}>
      <ConditionalValuesContext.Provider value={teammateConditionals}>
        <SrcDstDisplayContext.Provider value={srcDstDisplay}>
          {children}
        </SrcDstDisplayContext.Provider>
      </ConditionalValuesContext.Provider>
    </SetConditionalContext.Provider>
  )
}

function ListingOnlyFieldList({ reads }: { reads: Read<Tag>[] }) {
  // Fallback when a buff is in team listing but has no matching sheet field row.
  if (!reads.length) return null
  return (
    <FieldDisplayList sx={{ m: 0 }} bgt="light">
      {reads.map((read, index) => (
        <TagFieldDisplay
          key={`${read.tag.sheet}:${read.tag.name}:${index}`}
          field={tagToTagField(read.tag)}
          calcRead={read}
          showZero={false}
        />
      ))}
    </FieldDisplayList>
  )
}

function TeammateIconCard({ children }: { children?: React.ReactNode }) {
  return (
    <CardThemed
      bgt="light"
      sx={{
        height: '100%',
        borderRadius: '12px',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <Box
        sx={{
          padding: 0.5,
          display: 'flex',
          justifyContent: 'center',
          height: '100%',
          alignItems: 'center',
        }}
      >
        {children}
      </Box>
    </CardThemed>
  )
}

function teammateProfileIcons(charKey: CharacterKey) {
  const { specialty, faction } = getCharacterMeta(charKey) ?? {}
  return [
    characterInterknot[charKey],
    specialtyDefIcon(specialty),
    factionDefIcon(faction),
  ]
}

function teammateCalcTag(
  teammateKey: CharacterKey,
  mainCharacterKey: CharacterKey
) {
  // Buff reads and conditionals: teammate applies, main unit receives.
  return {
    src: teammateKey,
    dst: mainCharacterKey,
    preset: 'preset0' as const,
  }
}

function coalesceTeammateConditionals(
  conditionals: readonly {
    sheet: string
    src: string
    dst: string | null
    condKey: string
    condValue: number
  }[],
  teammateKey: CharacterKey,
  mainCharacterKey: CharacterKey
) {
  // Include legacy dst=null ("All") so an already-on buff still shows as checked.
  // Prefer an explicit main dst when both exist; always display as main.
  const byCond = new Map<
    string,
    {
      sheet: string
      src: string
      dst: string | null
      condKey: string
      condValue: number
    }
  >()
  for (const conditional of conditionals) {
    if (!conditional.condValue) continue
    const shared = isSharedConditional(conditional.sheet, conditional.condKey)
    if (conditional.src !== (shared ? mainCharacterKey : teammateKey)) continue
    if (conditional.dst !== mainCharacterKey && conditional.dst !== null)
      continue
    const key = `${conditional.sheet}:${conditional.condKey}`
    const existing = byCond.get(key)
    if (!existing || conditional.dst === mainCharacterKey) {
      byCond.set(key, {
        ...conditional,
        src: teammateKey,
        dst: mainCharacterKey,
      })
    }
  }
  return [...byCond.values()]
}

function mergeTeammateSrcDstDisplay(
  parent: SrcDstDisplayContextObj,
  teammateKey: CharacterKey,
  mainCharacterKey: CharacterKey
): SrcDstDisplayContextObj {
  // Teammate card: src = this teammate, dst = main only (no All / other ally).
  // Preserve picker flags from parent (ZZZ disables both for now).
  return {
    srcDisplay: {
      [teammateKey]: <CharacterName characterKey={teammateKey} />,
    },
    dstDisplay: {
      [mainCharacterKey]: parent.dstDisplay[mainCharacterKey] ?? (
        <CharacterName characterKey={mainCharacterKey} />
      ),
    },
    showSrcPicker: parent.showSrcPicker,
    showDstPicker: parent.showDstPicker,
  }
}

function hasAnyContent(...lists: ReadonlyArray<{ length: number }>) {
  return lists.some(({ length }) => length > 0)
}
