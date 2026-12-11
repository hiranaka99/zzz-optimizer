import { shouldShowDevComponents } from '@genshin-optimizer/common/util'
import { DebugListingsDisplay } from '@genshin-optimizer/game-opt/formula-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getMainCharacterOptConfigId } from '@genshin-optimizer/zzz/db'
import {
  OptConfigProvider,
  useCharacterContext,
  useDiscSets,
  useDiscs,
  useTeam,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import { own } from '@genshin-optimizer/zzz/formula'
import {
  CharacterEditor,
  CharStatsDisplay,
  DiscSheetDisplay,
  incompleteCharSheets,
  incompleteSheetLabel,
  OptTargetTagRowSxProvider,
  SunbringerEmberburstDisplay,
  WengineSheetDisplay,
} from '@genshin-optimizer/zzz/formula-ui'
import {
  COMMAND_BAR_BOTTOM,
  CompactCharacterCard,
  StatHighlightContext,
} from '@genshin-optimizer/zzz/ui'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import { Box, Stack, Typography, useMediaQuery, useTheme } from '@mui/material'
import type { ReactNode } from 'react'
import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnomalySection } from './Anomaly'
import { BonusStatsSection } from './BonusStats'
import { CharSheetSection } from './CharSheetsDisplay'
import { EnemyStatsSection } from './EnemyStats'
import Optimize from './Optimize'
import { EquippedGrid } from './Optimize/EquippedGrid'
import GeneratedBuildsDisplay from './Optimize/GeneratedBuildsDisplay'
import type { OptimizeTab } from './optimizeSections'
import {
  setupBoardLayout,
  setupSectionId,
  setupSectionKeys,
} from './optimizeSections'
import { TeammatesSection } from './Teammates'

/** Space kept free under the sticky header and context bar. */
const STICKY_TOP = `calc(${COMMAND_BAR_BOTTOM} + 8px)`

/**
 * Both tabs stay mounted and the inactive one is hidden, so a running
 * optimization survives a tab switch.
 */
export function CharacterOptDisplay({ tab }: { tab: OptimizeTab }) {
  return (
    <OptTargetTagRowSxProvider>
      <Box sx={{ display: tab === 'setup' ? 'block' : 'none' }}>
        <CharacterSection />
      </Box>
      <Stack spacing={1} sx={{ display: tab === 'optimize' ? 'flex' : 'none' }}>
        <OptimizeSection />
        <BuildsSection />
      </Stack>
    </OptTargetTagRowSxProvider>
  )
}

function SectionHeading({
  title,
  adornment,
}: {
  title: string
  adornment?: ReactNode
}) {
  const { t } = useTranslation('page_optimize')
  return (
    <Typography
      variant="h6"
      component="h2"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        fontSize: '1rem',
        fontWeight: 700,
        letterSpacing: '0.02em',
        color: 'text.secondary',
        mb: 0.75,
      }}
    >
      {t(title)}
      {adornment}
    </Typography>
  )
}

function CharacterSection() {
  const character = useCharacterContext()!
  const { key: characterKey } = character
  const [editorKey, setCharacterKey] = useState<CharacterKey | undefined>(
    undefined
  )
  const [statHighlight, setStatHighlight] = useState('')
  const statHLContextObj = useMemo(
    () => ({ statHighlight, setStatHighlight }),
    [statHighlight, setStatHighlight]
  )
  const onClick = useCallback(() => {
    character?.key && setCharacterKey(character.key)
  }, [character])

  const sectionContent = useMemo<
    Record<string, [content: ReactNode, titleAdornment?: ReactNode]>
  >(
    () => ({
      eq: [<EquippedGrid key="eq" onClick={onClick} />],
      Conditionals: [<EquippedConditionals key="conditionals" />],
      bonusStats: [<BonusStatsSection key="bonusStats" />],
      teammates: [<TeammatesSection key="teammates" />],
      enemyStats: [<EnemyStatsSection key="enemyStats" />],
      anomaly: [<AnomalySection key="anomaly" />],
      emberburst: [<SunbringerEmberburstDisplay key="emberburst" />],
      charSheet: [
        <CharSheetSection key="charSheet" />,
        incompleteCharSheets[characterKey] && (
          <WarningAmberIcon
            key="incomplete"
            color="warning"
            fontSize="small"
            titleAccess={incompleteSheetLabel}
          />
        ),
      ],
    }),
    [characterKey, onClick]
  )
  const theme = useTheme()
  const isNotXs = useMediaQuery(theme.breakpoints.up('sm'))

  return (
    <StatHighlightContext.Provider value={statHLContextObj}>
      <CharacterEditor
        characterKey={editorKey}
        onClose={() => setCharacterKey(undefined)}
      />
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          alignItems: 'start',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: '280px minmax(0, 1fr)',
            lg: '320px minmax(0, 1fr)',
          },
        }}
      >
        <Stack
          spacing={1}
          sx={
            isNotXs
              ? {
                  position: 'sticky',
                  top: STICKY_TOP,
                  maxHeight: `calc(100vh - ${COMMAND_BAR_BOTTOM} - 16px)`,
                }
              : undefined
          }
        >
          <Box sx={{ flexShrink: 0 }}>
            <CompactCharacterCard
              characterKey={characterKey}
              onClick={onClick}
            />
          </Box>
          {/* Pinned with the card; scrolls on its own when taller than the window */}
          <Box
            sx={
              isNotXs
                ? { minHeight: 0, overflowY: 'auto', borderRadius: 1 }
                : undefined
            }
          >
            <CharStatsDisplay />
          </Box>
        </Stack>
        <SetupBoard
          keys={setupSectionKeys(characterKey)}
          sectionContent={sectionContent}
        />
      </Box>
      {shouldShowDevComponents && (
        <Box sx={{ mt: 1 }}>
          <DebugListingsDisplay
            formulasRead={own.listing.formulas}
            buffsRead={own.listing.buffs}
          />
        </Box>
      )}
    </StatHighlightContext.Provider>
  )
}

/** Narrowest a board column may get before the board drops a column. */
const BOARD_MIN_COLUMN_PX = 560
const BOARD_MAX_COLUMNS = 4
/** Matches the board's `gap: 2`. */
const BOARD_GAP_PX = 16

/**
 * The Setup sections laid out as side-by-side columns, as many as the
 * available width allows, so wide screens show most of Setup at once.
 */
function SetupBoard({
  keys,
  sectionContent,
}: {
  keys: string[]
  sectionContent: Record<
    string,
    [content: ReactNode, titleAdornment?: ReactNode]
  >
}) {
  const [board, setBoard] = useState<HTMLDivElement | null>(null)
  const [columnCount, setColumnCount] = useState(1)
  useLayoutEffect(() => {
    if (!board) return
    const measure = () =>
      setColumnCount(
        Math.min(
          BOARD_MAX_COLUMNS,
          Math.max(
            1,
            Math.floor(
              (board.clientWidth + BOARD_GAP_PX) /
                (BOARD_MIN_COLUMN_PX + BOARD_GAP_PX)
            )
          )
        )
      )
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(board)
    return () => observer.disconnect()
  }, [board])
  const { columns, band } = useMemo(
    () => setupBoardLayout(keys, columnCount),
    [keys, columnCount]
  )
  const renderSection = (key: string) => {
    const [content, adornment] = sectionContent[key] ?? []
    return (
      <Box
        component="section"
        key={key}
        id={setupSectionId(key)}
        sx={{ scrollMarginTop: STICKY_TOP, containerType: 'inline-size' }}
      >
        <SectionHeading title={key} adornment={adornment} />
        {content}
      </Box>
    )
  }
  return (
    <Box
      ref={setBoard}
      sx={{
        display: 'grid',
        gap: `${BOARD_GAP_PX}px`,
        alignItems: 'start',
        gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
      }}
    >
      {columns.map((column) => (
        <Stack key={column[0]} spacing={2.5}>
          {column.map(renderSection)}
        </Stack>
      ))}
      {band.length > 0 && (
        <Stack spacing={2.5} sx={{ gridColumn: '1 / -1' }}>
          {band.map(renderSection)}
        </Stack>
      )}
    </Box>
  )
}

function OptimizeSection() {
  return <Optimize />
}
function BuildsSection() {
  const { key: characterKey } = useCharacterContext()!
  const team = useTeam(characterKey)!
  const optConfigId = getMainCharacterOptConfigId(team)
  if (!optConfigId) return null
  return (
    <OptConfigProvider optConfigId={optConfigId}>
      <SectionHeading title="builds" />
      <GeneratedBuildsDisplay />
    </OptConfigProvider>
  )
}

function EquippedConditionals() {
  const { equippedDiscs, equippedWengine } = useCharacterContext()!
  const discs = useDiscs(equippedDiscs)
  const sets = useDiscSets(discs)
  const wengine = useWengine(equippedWengine)
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1,
        alignItems: 'start',
        gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
      }}
    >
      {wengine && <WengineSheetDisplay wengine={wengine} />}
      {Object.entries(sets).map(([setKey, count]) => (
        <DiscSheetDisplay
          key={setKey}
          setKey={setKey}
          fade2={count < 2}
          fade4={count < 4}
        />
      ))}
    </Box>
  )
}
