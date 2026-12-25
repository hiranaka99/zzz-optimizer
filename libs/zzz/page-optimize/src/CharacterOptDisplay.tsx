import { shouldShowDevComponents } from '@genshin-optimizer/common/util'
import { DebugListingsDisplay } from '@genshin-optimizer/game-opt/formula-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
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
  useSetupColumns,
  WengineSheetDisplay,
} from '@genshin-optimizer/zzz/formula-ui'
import { CompactCharacterCard } from '@genshin-optimizer/zzz/ui/character'
import { COMMAND_BAR_BOTTOM } from '@genshin-optimizer/zzz/ui/command-bar'
import { statHighlightScope } from '@genshin-optimizer/zzz/ui/highlight'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import { Box, Button, Stack, useMediaQuery, useTheme } from '@mui/material'
import { visuallyHidden } from '@mui/utils'
import type { ReactNode, RefObject } from 'react'
import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useId,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { AnomalySection } from './Anomaly'
import { BonusStatsSection } from './BonusStats'
import { CharSheetSection } from './CharSheetsDisplay'
import { EnemyStatsSection } from './EnemyStats'
import { EquippedGrid } from './Optimize/EquippedGrid'
import type { OptTargetHandle } from './OptTargetRow'
import type { OptimizeTab } from './optimizeSections'
import { setupBoardLayout, setupSectionId } from './optimizeSections'
import { SectionHeading } from './SectionHeading'
import { SetupProvider } from './SetupProvider'
import { TabContent } from './TabContent'
import { TargetAgentNotice } from './TargetAgentNotice'
import { TargetTile } from './TargetTile'
import { TeammatesSection } from './Teammates'
import { useTargetAgent } from './targetChoice'

const Optimize = lazy(() =>
  import('./Optimize/index.js').then(({ Optimize }) => ({ default: Optimize }))
)

/** Space kept free under the sticky header and context bar. */
const STICKY_TOP = `calc(${COMMAND_BAR_BOTTOM} + 8px)`

/** Keep visited panels mounted so switching tabs never cancels a search. */
function VisitedPanel({
  active,
  children,
}: {
  active: boolean
  children: ReactNode
}) {
  const [visited, setVisited] = useState(active)
  if (active && !visited) setVisited(true)
  if (!active && !visited) return null
  return <Box hidden={!active}>{children}</Box>
}

const buildsHeading = <SectionHeading title="builds" />

export function CharacterOptDisplay({
  tab,
  sectionKeys,
  targetRef,
  openSetup,
}: {
  tab: OptimizeTab
  sectionKeys: string[]
  targetRef: RefObject<OptTargetHandle | null>
  openSetup: (section: string) => void
}) {
  const { t } = useTranslation('page_optimize')
  return (
    <OptTargetTagRowSxProvider>
      <h1 style={visuallyHidden}>{t(tab === 'setup' ? 'setup' : 'optTab')}</h1>
      <TargetAgentNotice tab={tab} targetRef={targetRef} />
      <VisitedPanel active={tab === 'setup'}>
        <TabContent active={tab === 'setup'}>
          <OwnSetup>
            <CharacterSection keys={sectionKeys} />
          </OwnSetup>
        </TabContent>
      </VisitedPanel>
      <Suspense fallback={null}>
        <VisitedPanel active={tab === 'optimize'}>
          <Stack spacing={1}>
            <Optimize
              active={tab === 'optimize'}
              buildsHeading={buildsHeading}
              targetRef={targetRef}
              openSetup={openSetup}
            />
          </Stack>
        </VisitedPanel>
      </Suspense>
    </OptTargetTagRowSxProvider>
  )
}

/** The Setup tab is always for the Agent's own setup, also while the search uses
 * another one. */
function OwnSetup({ children }: { children: ReactNode }) {
  const character = useCharacterContext()!
  const used = useTargetAgent()
  const team = useTeam(character.key)
  if (!used || !team) return children
  return (
    <SetupProvider character={character} team={team}>
      <OptTargetTagRowSxProvider>{children}</OptTargetTagRowSxProvider>
    </SetupProvider>
  )
}

const CharacterSection = memo(function CharacterSection({
  keys,
}: {
  keys: string[]
}) {
  const { key: characterKey } = useCharacterContext()!
  const [editorKey, setCharacterKey] = useState<CharacterKey | undefined>(
    undefined
  )
  const onClick = useCallback(() => {
    setCharacterKey(characterKey)
  }, [characterKey])

  const closeEditor = useCallback(() => setCharacterKey(undefined), [])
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
  const { t } = useTranslation('page_optimize')
  const [showStats, setShowStats] = useState(false)
  const statsId = useId()

  return (
    <>
      <CharacterEditor characterKey={editorKey} onClose={closeEditor} />
      <Box
        {...statHighlightScope}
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
          <Box sx={{ flexShrink: 0, '&:empty': { display: 'none' } }}>
            <TargetTile />
          </Box>
          {/* Phones show the sheet above Setup, where it would push that away */}
          {!isNotXs && (
            <Button
              variant="outlined"
              color="inherit"
              aria-expanded={showStats}
              aria-controls={showStats ? statsId : undefined}
              endIcon={showStats ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              onClick={() => setShowStats(!showStats)}
              sx={{ minHeight: 44 }}
            >
              {t(showStats ? 'hideStats' : 'showStats')}
            </Button>
          )}
          {/* Pinned with the card; scrolls on its own when taller than the window */}
          {(isNotXs || showStats) && (
            <Box
              id={statsId}
              sx={
                isNotXs
                  ? { minHeight: 0, overflowY: 'auto', borderRadius: 1 }
                  : undefined
              }
            >
              <CharStatsDisplay />
            </Box>
          )}
        </Stack>
        <SetupBoard keys={keys} sectionContent={sectionContent} />
      </Box>
      {shouldShowDevComponents && (
        <Box sx={{ mt: 1 }}>
          <DebugListingsDisplay
            formulasRead={own.listing.formulas}
            buffsRead={own.listing.buffs}
          />
        </Box>
      )}
    </>
  )
})

/** Narrowest a board column may get before the board drops a column. */
const BOARD_MIN_COLUMN_PX = 560
const BOARD_MAX_COLUMNS = 4
/** Matches the board's `gap: 2`. */
const BOARD_GAP_PX = 16

/**
 * The Setup sections laid out as side-by-side columns, as many as the
 * available width allows, so wide screens show most of Setup at once.
 */
const SetupBoard = memo(function SetupBoard({
  keys,
  sectionContent,
}: {
  keys: string[]
  sectionContent: Record<
    string,
    [content: ReactNode, titleAdornment?: ReactNode]
  >
}) {
  const { t } = useTranslation('page_optimize')
  const { ref, count: columnCount } = useSetupColumns(
    BOARD_MIN_COLUMN_PX,
    BOARD_GAP_PX,
    BOARD_MAX_COLUMNS
  )
  const { columns, band } = useMemo(
    () => setupBoardLayout(keys, columnCount),
    [keys, columnCount]
  )
  const renderSection = (key: string) => {
    const [content, adornment] = sectionContent[key] ?? []
    return (
      <Box
        component="section"
        aria-label={t(key)}
        tabIndex={-1}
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
      id="opt-setup-board"
      ref={ref}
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
})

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
