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
import {
  Box,
  Grid,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import type { ReactNode } from 'react'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnomalySection } from './Anomaly'
import { BonusStatsSection } from './BonusStats'
import { CharSheetSection } from './CharSheetsDisplay'
import { EnemyStatsSection } from './EnemyStats'
import Optimize from './Optimize'
import { EquippedGrid } from './Optimize/EquippedGrid'
import GeneratedBuildsDisplay from './Optimize/GeneratedBuildsDisplay'
import type { OptimizeTab } from './optimizeSections'
import { setupSectionId, setupSectionKeys } from './optimizeSections'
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
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, md: 5, lg: 4, xl: 3 }}>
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
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 7, lg: 8, xl: 9 }}>
          <Stack spacing={2.5}>
            {setupSectionKeys(characterKey).map((key) => {
              const [content, adornment] = sectionContent[key] ?? []
              return (
                <Box
                  component="section"
                  key={key}
                  id={setupSectionId(key)}
                  sx={{ scrollMarginTop: STICKY_TOP }}
                >
                  <SectionHeading title={key} adornment={adornment} />
                  {content}
                </Box>
              )
            })}
          </Stack>
        </Grid>
      </Grid>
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
    <Box>
      <Grid container spacing={1} columns={{ xs: 1, sm: 1, md: 2, lg: 3 }}>
        {wengine && (
          <Grid size={1}>
            <WengineSheetDisplay wengine={wengine} />
          </Grid>
        )}
        {Object.entries(sets).map(([setKey, count]) => (
          <Grid key={setKey} size={1}>
            <DiscSheetDisplay
              setKey={setKey}
              fade2={count < 2}
              fade4={count < 4}
            />
          </Grid>
        ))}
      </Grid>
    </Box>
  )
}
