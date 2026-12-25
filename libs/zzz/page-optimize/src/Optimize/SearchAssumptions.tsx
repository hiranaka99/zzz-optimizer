import {
  type BangbooEffect,
  type critModeKey,
  getTeamEnemy,
  stunnedStatesDiffer,
  type TeamConditional,
} from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  usePickedEnemy,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import {
  useResolvedOptTarget,
  useSetupOwner,
} from '@genshin-optimizer/zzz/formula-ui'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import { Box, Button, Typography } from '@mui/material'
import { type ReactNode, type RefObject, useContext, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { bangbooText, countConditionals, stunnedText } from '../assumptions'
import { openHitMode } from '../optimizeSections'
import { useTargetAgent } from '../targetChoice'

type Opener = RefObject<HTMLButtonElement | null>

/**
 * What the next search takes for granted. Each part opens its control, as they
 * are spread over both tabs and two dialogs. Those of another Agent's setup are
 * on that Agent's page, which the page links to.
 */
export function SearchAssumptions({
  critMode,
  conditionals,
  bangboo,
  wengineConditionals,
  setConditionals,
  openSetup,
  openHits,
  wengineOpener,
  discOpener,
}: {
  critMode: critModeKey
  conditionals: readonly TeamConditional[]
  bangboo: BangbooEffect | undefined
  /** Whether any eligible W-Engine has conditional effects. */
  wengineConditionals: boolean
  /** Whether the eligible discs can complete a 4p set with some. */
  setConditionals: boolean
  openSetup: (section: string) => void
  /** Opens the list of several hits, where each one has its Stunned state. */
  openHits: () => void
  wengineOpener: Opener
  discOpener: Opener
}) {
  const { t } = useTranslation(['page_optimize', 'bangbooNames_gen'])
  const { key } = useCharacterContext()!
  const { hits } = useResolvedOptTarget()
  const own = !useTargetAgent()
  const counts = countConditionals(key, conditionals)
  const differ = stunnedStatesDiffer(hits)
  const enemy = usePickedEnemy(useTeamSlice(useSetupOwner()!, getTeamEnemy))
  const titleId = useId()
  // A W-Engine that isn't searched has its conditionals on the Setup tab only.
  const openWengine = () =>
    wengineOpener.current
      ? wengineOpener.current.click()
      : openSetup('Conditionals')
  const inSetup = (open: () => void) => (own ? open : undefined)
  const { optWengine } = useContext(OptConfigContext).optConfig
  return (
    <Box
      role="group"
      aria-labelledby={titleId}
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        flex: '1 1 24rem',
        columnGap: 0.5,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <Typography id={titleId} variant="body2" sx={{ mr: 0.5 }}>
        {t('assumptions.title')}
      </Typography>
      <Part onClick={inSetup(openHitMode)}>
        {t('hitMode', { mode: t(`hitModes.${critMode}`) })}
      </Part>
      {enemy && (
        <Part onClick={inSetup(() => openSetup('enemyStats'))}>
          {t(enemy.changed ? 'assumptions.enemyChanged' : 'assumptions.enemy', {
            name: enemy.choice.name,
          })}
        </Part>
      )}
      {bangboo && (
        <Part onClick={inSetup(() => openSetup('teammates'))}>
          {bangbooText(t, bangboo)}
        </Part>
      )}
      <Part
        onClick={inSetup(differ ? openHits : () => openSetup('enemyStats'))}
      >
        {stunnedText(t, hits, counts.stunned)}
      </Part>
      <Part onClick={inSetup(() => openSetup('Conditionals'))}>
        {t('assumptions.setup', { count: counts.setup })}
      </Part>
      {(wengineConditionals || counts.wengine > 0) && (
        <Part onClick={optWengine ? openWengine : inSetup(openWengine)}>
          {t('assumptions.wengine', { count: counts.wengine })}
        </Part>
      )}
      {(setConditionals || counts.disc > 0) && (
        <Part warn={!counts.disc} onClick={() => discOpener.current?.click()}>
          {t('assumptions.disc', { count: counts.disc })}
        </Part>
      )}
    </Box>
  )
}

function Part({
  warn = false,
  onClick,
  children,
}: {
  warn?: boolean
  /** Missing if the control isn't on this page. */
  onClick: (() => void) | undefined
  children: ReactNode
}) {
  if (!onClick)
    return (
      <Typography
        component="span"
        variant="body2"
        color="text.secondary"
        sx={{ px: 0.75 }}
      >
        {children}
      </Typography>
    )
  return (
    <Button
      variant="text"
      size="small"
      color="inherit"
      startIcon={warn && <WarningAmberIcon />}
      onClick={onClick}
      sx={{
        minHeight: { xs: 44, sm: 32 },
        minWidth: 0,
        px: 0.75,
        color: warn ? 'warning.light' : undefined,
        textDecoration: 'underline',
        textDecorationColor: 'currentColor',
        textDecorationThickness: '1px',
        textUnderlineOffset: '3px',
      }}
    >
      {children}
    </Button>
  )
}
