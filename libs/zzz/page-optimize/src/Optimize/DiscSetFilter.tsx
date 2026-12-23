import { ImgIcon } from '@genshin-optimizer/common/ui'
import { objKeyMap, toggleInArr } from '@genshin-optimizer/common/util'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import type { DiscSetKey, DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import { allDiscSetKeys, allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import { Box, Button, Stack, TextField, Typography } from '@mui/material'
import { memo, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EquipmentFilterToggle } from './EquipmentFilterControls'
import { RecommendedIcon, useRecommendedDiscs } from './RecommendedDiscs'

const rules = [
  { key: 'setFilter2', pieces: 2 },
  { key: 'setFilter4', pieces: 4 },
] as const
type SetRule = (typeof rules)[number]['key']
type ToggleSet = (rule: SetRule, key: DiscSetKey) => void

export function DiscSetFilter({
  discBySlot,
}: {
  discBySlot: Record<DiscSlotKey, ICachedDisc[]>
}) {
  const { t } = useTranslation(['page_optimize', 'discNames_gen'])
  const { database } = useDatabaseContext()
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  const { setFilter2, setFilter4 } = optConfig
  const recommended = useRecommendedDiscs().sets
  const summaries = {
    setFilter2: useRef<HTMLParagraphElement>(null),
    setFilter4: useRef<HTMLParagraphElement>(null),
  }
  const toggle = useCallback<ToggleSet>(
    (rule, key) => {
      database.optConfigs.set(optConfigId, (config) => ({
        [rule]: toggleInArr([...config[rule]], key),
      }))
    },
    [database, optConfigId]
  )
  const discSetBySlot = useMemo(() => {
    const discSetBySlot: Record<
      DiscSetKey,
      Record<DiscSlotKey, number>
    > = objKeyMap(allDiscSetKeys, () => objKeyMap(allDiscSlotKeys, () => 0))

    Object.values(discBySlot).forEach((discs) =>
      discs.forEach(({ setKey, slotKey }) => discSetBySlot[setKey][slotKey]++)
    )

    return discSetBySlot
  }, [discBySlot])
  const [showAllSets, setShowAllSets] = useState(false)
  const [search, setSearch] = useState('')
  const query = search.trim().toLowerCase()
  // A search covers every set, also those without eligible discs.
  const visibleSetKeys = allDiscSetKeys.filter((key) =>
    query
      ? t(`discNames_gen:${key}`).toLowerCase().includes(query)
      : showAllSets ||
        recommended.includes(key) ||
        setFilter2.includes(key) ||
        setFilter4.includes(key) ||
        Object.values(discSetBySlot[key]).some((count) => count > 0)
  )
  return (
    <Stack spacing={1}>
      <Box
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
      >
        <Typography component="h3" variant="h6" sx={{ flexGrow: 1 }}>
          {t('discSets')}
        </Typography>
        <TextField
          size="small"
          type="search"
          label={t('findSet')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Button
          variant="outlined"
          color="inherit"
          sx={{ minHeight: 44 }}
          disabled={!!query}
          onClick={() => setShowAllSets((v) => !v)}
        >
          {t(showAllSets ? 'showRelevantSets' : 'showAllSets')}
        </Button>
      </Box>
      <Typography variant="body2">{t('discSetHelp')}</Typography>
      {rules.map(({ key, pieces }) => (
        <Box key={key} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography
            ref={summaries[key]}
            role="status"
            tabIndex={-1}
            sx={{ flex: 1, overflowWrap: 'anywhere' }}
          >
            {t('discSetRule', {
              pieces,
              sets: optConfig[key].length
                ? optConfig[key].map((set) => t(`discNames_gen:${set}`))
                : [t('anySet')],
            })}
          </Typography>
          <Button
            color="error"
            size="small"
            startIcon={<RestartAltIcon />}
            disabled={!optConfig[key].length}
            sx={{ minHeight: 44 }}
            onClick={() => {
              // Reset disables itself. Keep keyboard navigation at this rule.
              database.optConfigs.set(optConfigId, { [key]: [] })
              summaries[key].current?.focus()
            }}
          >
            {t('resetDiscSetRule', { pieces })}
          </Button>
        </Box>
      ))}
      {!visibleSetKeys.length && query && (
        <Typography role="status">{t('noSetFound')}</Typography>
      )}
      <Box
        component="ul"
        sx={{
          m: 0,
          p: 0,
          listStyle: 'none',
          display: 'grid',
          columnGap: 3,
          gridTemplateColumns:
            'repeat(auto-fill, minmax(min(100%, 24rem), 1fr))',
        }}
      >
        {visibleSetKeys.map((key) => (
          <SetRow
            key={key}
            setKey={key}
            numSlot={discSetBySlot[key]}
            two={setFilter2.includes(key)}
            four={setFilter4.includes(key)}
            recommended={recommended.includes(key)}
            toggle={toggle}
          />
        ))}
      </Box>
    </Stack>
  )
}

const SetRow = memo(function SetRow({
  setKey,
  numSlot,
  two,
  four,
  recommended,
  toggle,
}: {
  setKey: DiscSetKey
  numSlot: Record<DiscSlotKey, number>
  /** Whether the 2p and 4p rules name this set. */
  two: boolean
  four: boolean
  recommended: boolean
  toggle: ToggleSet
}) {
  const { t } = useTranslation(['page_optimize', 'discNames_gen'])
  const set = t(`discNames_gen:${setKey}`)
  const count = Object.values(numSlot).reduce((sum, n) => sum + n, 0)
  const missing = allDiscSlotKeys.filter((slot) => !numSlot[slot])
  return (
    <Box
      component="li"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        py: 0.5,
        borderTop: 1,
        borderColor: 'divider',
      }}
    >
      <ImgIcon src={discDefIcon(setKey)} size={2} />
      <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        <Typography variant="body2">
          {set}
          {recommended && (
            <>
              {' '}
              <RecommendedIcon />
            </>
          )}
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {recommended && `${t('recommended')} · `}
          {t('eligibleDiscs', { count })}
          {count > 0 &&
            missing.length > 0 &&
            `, ${t('missingSlots', { count: missing.length, slots: missing.join(', ') })}`}
        </Typography>
      </Box>
      {rules.map(({ key, pieces }) => (
        <EquipmentFilterToggle
          key={key}
          size="small"
          selected={pieces === 2 ? two : four}
          aria-label={t('allowDiscSetNamed', { pieces, set })}
          onClick={() => toggle(key, setKey)}
          sx={{ minHeight: 44, flexShrink: 0, borderColor: 'secondary.main' }}
        >
          {pieces}p
        </EquipmentFilterToggle>
      ))}
    </Box>
  )
})
