import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import { useBoolState } from '@genshin-optimizer/common/react-util'
import { CardThemed, ModalWrapper, SqBadge } from '@genshin-optimizer/common/ui'
import { objKeyMap, stableArr } from '@genshin-optimizer/common/util'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { allSpecialtyKeys, allWengineKeys } from '@genshin-optimizer/zzz/consts'
import type { ICachedWengine, TeamConditional } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import {
  CharCalcMockCountProvider,
  WengineSheetDisplay,
} from '@genshin-optimizer/zzz/formula-ui'
import { getWengineStat } from '@genshin-optimizer/zzz/stats'
import { WengineToggle } from '@genshin-optimizer/zzz/ui'
import type { IWengine } from '@genshin-optimizer/zzz/zood'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import CloseIcon from '@mui/icons-material/Close'
import {
  Button,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  IconButton,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import { Box } from '@mui/system'
import { memo, Suspense, useContext, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ActiveWengineFilters } from './ActiveFilters'
import { useFilterValue } from './useFilterValue'
import { WengineLevelFilter } from './WengineLevelFilter'
export function WengineFilter({
  wengines,
  disabled,
}: {
  wengines: ICachedWengine[]
  disabled?: boolean
}) {
  const { database } = useDatabaseContext()
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  const [show, onOpen, onClose] = useBoolState()
  const opener = useRef<HTMLButtonElement>(null)
  const { t } = useTranslation(['page_optimize', 'page_wengine'])
  return (
    <CardThemed bgt="light" sx={{ minWidth: 0, flexBasis: '22rem' }}>
      <CardContent>
        <Stack spacing={1}>
          <Box
            sx={{
              display: 'flex',
              gap: 2,
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Box
              sx={{ display: 'flex', gap: 1, justifyContent: 'space-between' }}
            >
              {t('header:tabs.wengines')}
              <SqBadge color={wengines.length ? 'primary' : 'error'}>
                {wengines.length}
              </SqBadge>
            </Box>
            <Button
              sx={{ flexGrow: 1 }}
              startIcon={
                optConfig.optWengine ? (
                  <CheckBoxIcon />
                ) : (
                  <CheckBoxOutlineBlankIcon />
                )
              }
              color={optConfig.optWengine ? 'success' : 'secondary'}
              onClick={() =>
                database.optConfigs.set(optConfigId, {
                  optWengine: !optConfig.optWengine,
                })
              }
            >
              {t('optimizeWengine')}
            </Button>
          </Box>
          <WengineFilterModal
            show={show}
            onClose={onClose}
            wengines={wengines}
          />
          <Button
            ref={opener}
            variant="outlined"
            color="inherit"
            fullWidth
            onClick={onOpen}
            disabled={disabled || !optConfig.optWengine}
          >
            {t('page_wengine:wengineFilterTitle')}
          </Button>
          {optConfig.optWengine && <ActiveWengineFilters opener={opener} />}
        </Stack>
      </CardContent>
    </CardThemed>
  )
}

function WengineFilterModal({
  wengines,
  show,
  onClose,
  disabled,
}: {
  wengines: ICachedWengine[]
  show: boolean
  onClose: () => void
  disabled?: boolean
}) {
  const { database } = useDatabaseContext()
  const { t } = useTranslation(['page_optimize', 'page_wengine'])
  const title = t('page_wengine:wengineFilterTitle')
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  return (
    <ModalWrapper
      open={show}
      onClose={onClose}
      containerProps={{
        role: 'dialog',
        'aria-modal': true,
        'aria-label': title,
      }}
    >
      <CardThemed>
        <CardHeader
          title={title}
          action={
            <IconButton onClick={onClose} aria-label={t('ui:close')}>
              <CloseIcon />
            </IconButton>
          }
        />
        <Divider />
        <CardContent>
          <Suspense fallback={<Skeleton width="100%" height={'500px'} />}>
            <Stack spacing={1}>
              <WengineLevelFilter disabled={disabled} />
              <SpecialtySelector disabled={disabled} />
              <Button
                disabled={disabled}
                onClick={() =>
                  database.optConfigs.set(optConfigId, {
                    useEquippedWengine: !optConfig.useEquippedWengine,
                  })
                }
                color={optConfig.useEquippedWengine ? 'success' : 'secondary'}
              >
                {t('useEquippedWengines')}
              </Button>
              <WengineCondSelector wengines={wengines} />
            </Stack>
          </Suspense>
        </CardContent>
      </CardThemed>
    </ModalWrapper>
  )
}

function SpecialtySelector({ disabled }: { disabled?: boolean }) {
  const { database } = useDatabaseContext()
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  const { wEngineTypes } = optConfig
  const wengines = useDataManagerValues(database.wengines)
  const { key: characterKey } = useCharacterContext()!
  const totals = useMemo(() => {
    return optConfig.optWengine
      ? wengines.reduce(
          (totals, { key, level, location }) => {
            if (level < optConfig.wlevelLow || level > optConfig.wlevelHigh)
              return totals
            if (
              location &&
              !optConfig.useEquippedWengine &&
              location !== characterKey
            )
              return totals
            const type = getWengineStat(key).type
            if (!type) return totals
            totals[type]++
            return totals
          },
          objKeyMap(allSpecialtyKeys, () => 0)
        )
      : objKeyMap(allSpecialtyKeys, () => 0)
  }, [
    characterKey,
    wengines,
    optConfig.wlevelLow,
    optConfig.wlevelHigh,
    optConfig.optWengine,
    optConfig.useEquippedWengine,
  ])
  return (
    <WengineToggle
      onChange={(wEngineTypes) =>
        database.optConfigs.set(optConfigId, { wEngineTypes })
      }
      value={wEngineTypes}
      disabled={disabled}
      totals={totals}
      fullWidth
    />
  )
}

function WengineCondSelector({ wengines }: { wengines: ICachedWengine[] }) {
  const { t } = useTranslation('page_optimize')
  const character = useCharacterContext()
  const team = useTeam(character?.key)
  const conditionals =
    team?.frames[0]?.conditionals ?? stableArr<TeamConditional>()
  const { optConfig } = useContext(OptConfigContext)
  const wEngineTypes = useFilterValue(optConfig.wEngineTypes)
  const counts = useMemo(() => {
    const counts = objKeyMap(allWengineKeys, () => 0)
    for (const { key } of wengines) counts[key]++
    return counts
  }, [wengines])
  const wengineKeys = useMemo(
    () =>
      wEngineTypes.length
        ? allWengineKeys.filter((d) =>
            wEngineTypes.includes(getWengineStat(d).type)
          )
        : allWengineKeys,
    [wEngineTypes]
  )
  return (
    <Box>
      <Typography variant="h6">{t('wengineCond')}</Typography>
      <Typography>{t('wenginePreview')}</Typography>
      {character && (
        <CharCalcMockCountProvider
          character={character}
          conditionals={conditionals}
          wengineKeys={wengineKeys}
        >
          <Grid container spacing={1} columns={{ xs: 2, md: 3, lg: 4 }}>
            {wengineKeys.map((d) => (
              <Grid key={d} size={1}>
                <WengineCondCard wengineKey={d} count={counts[d]} />
              </Grid>
            ))}
          </Grid>
        </CharCalcMockCountProvider>
      )}
    </Box>
  )
}
function getWengine(key: WengineKey): IWengine {
  return {
    key,
    level: 60,
    modification: 5,
    phase: 1,
    location: '',
    lock: false,
  }
}
const WengineCondCard = memo(function WengineCondCard({
  wengineKey,
  count,
}: {
  wengineKey: WengineKey
  count: number
}) {
  const wengine = useMemo(() => getWengine(wengineKey), [wengineKey])
  return (
    <WengineSheetDisplay
      wengine={wengine}
      headerAction={
        <SqBadge color={count ? 'primary' : 'secondary'}>{count}</SqBadge>
      }
      fade={!count}
    />
  )
})
