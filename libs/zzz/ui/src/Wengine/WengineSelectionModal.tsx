import {
  CardThemed,
  ImgIcon,
  ModalWrapper,
  usePrev,
} from '@genshin-optimizer/common/ui'
import { catTotal, objKeyMap } from '@genshin-optimizer/common/util'
import {
  rarityDefIcon,
  specialtyDefIcon,
} from '@genshin-optimizer/zzz/assets/common'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type {
  SpecialtyKey,
  WengineKey,
  WengineRarityKey,
} from '@genshin-optimizer/zzz/consts'
import {
  allSpecialtyKeys,
  allWengineKeys,
  allWengineRarityKeys,
  isWengineKey,
} from '@genshin-optimizer/zzz/consts'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import ClearIcon from '@mui/icons-material/Clear'
import CloseIcon from '@mui/icons-material/Close'
import {
  Box,
  Button,
  CardContent,
  Divider,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material'
import type { ChangeEvent } from 'react'
import {
  memo,
  useCallback,
  useDeferredValue,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { GameTooltip, WengineTooltipContent } from '../GameTooltip'
import { WengineRarityToggle, WengineToggle } from '../toggles'
import { useWengineNames } from './WengineTrans'
import { normalizedWengineNames, normalizeWengineName } from './wengineSortUtil'

const rarityRank = objKeyMap(allWengineRarityKeys, (_, index) => index)

type WengineSelectionModalProps = {
  show: boolean
  onHide: () => void
  onSelect: (wKey: WengineKey) => void
  wengineTypeFilter?: SpecialtyKey | ''
  /** Phase whose effect the tooltips show, e.g. the engine being swapped */
  phase?: number
}

function useSelectionFilters(
  wengineTypeFilter: WengineSelectionModalProps['wengineTypeFilter']
) {
  const [wengineFilter, setWenginefilter] = useState<SpecialtyKey[]>(
    wengineTypeFilter ? [wengineTypeFilter] : [...allSpecialtyKeys]
  )
  if (usePrev(wengineTypeFilter) !== wengineTypeFilter && wengineTypeFilter)
    setWenginefilter([wengineTypeFilter])

  const [searchTerm, setSearchTerm] = useState('')
  const [rarity, setRarity] = useState<WengineRarityKey[]>([
    ...allWengineRarityKeys,
  ])
  return {
    wengineFilter,
    setWenginefilter,
    searchTerm,
    setSearchTerm,
    rarity,
    setRarity,
  }
}

export function WengineSelectionModal(props: WengineSelectionModalProps) {
  const filters = useSelectionFilters(props.wengineTypeFilter)
  return props.show ? (
    <WengineSelectionModalBody {...props} {...filters} />
  ) : null
}

function WengineSelectionModalBody({
  show,
  onHide,
  onSelect,
  phase = 1,
  wengineFilter,
  setWenginefilter,
  searchTerm,
  setSearchTerm,
  rarity,
  setRarity,
}: WengineSelectionModalProps & ReturnType<typeof useSelectionFilters>) {
  const { t } = useTranslation(['page_wengine', 'ui'])
  const searchInput = useRef<HTMLInputElement>(null)
  const clearSearch = useCallback(() => {
    setSearchTerm('')
    searchInput.current?.focus()
  }, [setSearchTerm])
  const clearFilters = useCallback(() => {
    clearSearch()
    setWenginefilter([...allSpecialtyKeys])
    setRarity([...allWengineRarityKeys])
  }, [clearSearch, setWenginefilter, setRarity])
  const names = useWengineNames()

  const query = normalizeWengineName(useDeferredValue(searchTerm))
  const searchNames = useMemo(() => normalizedWengineNames(names), [names])

  const wengineIdList = useMemo(
    () =>
      allWengineKeys
        .filter((wKey) => wengineFilter.includes(getWengineStat(wKey).type))
        .filter((wKey) => searchNames[wKey].includes(query))
        .filter((wKey) => rarity.includes(getWengineStat(wKey).rarity))
        .sort(
          (a, b) =>
            rarityRank[getWengineStat(a).rarity] -
            rarityRank[getWengineStat(b).rarity]
        ),
    [query, rarity, searchNames, wengineFilter]
  )

  const visible = useMemo(() => new Set(wengineIdList), [wengineIdList])
  const wengineTotals = useMemo(() => {
    const totals = objKeyMap(allSpecialtyKeys, () => ({
      current: 0,
      total: 0,
    }))
    for (const key of allWengineKeys) {
      const count = totals[getWengineStat(key).type]
      count.total++
      if (visible.has(key)) count.current++
    }
    return totals
  }, [visible])

  const wengineRarityTotals = useMemo(
    () =>
      catTotal(allWengineRarityKeys, (ct) =>
        allWengineKeys.forEach((wk) => {
          const wr = getWengineStat(wk).rarity
          if (wr) {
            ct[wr].total++
            if (visible.has(wk)) ct[wr].current++
          }
        })
      ),
    [visible]
  )

  return (
    <ModalWrapper
      open={show}
      onClose={onHide}
      containerProps={{
        role: 'dialog',
        'aria-modal': true,
        'aria-label': t('selectWengine'),
        sx: { p: 1, justifyContent: 'flex-start' },
      }}
    >
      <CardThemed
        sx={{
          display: 'flex',
          flexDirection: 'column',
          maxHeight: 'calc(100dvh - 16px)',
        }}
      >
        <CardContent
          sx={{
            display: 'flex',
            gap: 1,
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          <WengineToggle
            showAll
            value={wengineFilter}
            totals={wengineTotals}
            onChange={setWenginefilter}
            size="small"
          />
          <WengineRarityToggle
            sx={{
              width: { xs: '100%', sm: 'auto' },
              '& button[data-wengine]': { flexGrow: 1 },
            }}
            onChange={setRarity}
            value={rarity}
            totals={wengineRarityTotals}
            size="small"
          />
          <TextField
            autoFocus
            inputRef={searchInput}
            onFocus={(event) => event.target.select()}
            slotProps={{
              input: {
                endAdornment: searchTerm && (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      edge="end"
                      aria-label={t('inventory.clearSearch')}
                      onClick={clearSearch}
                    >
                      <ClearIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ),
              },
              inputLabel: {
                sx: { '&.Mui-focused': { color: 'text.primary' } },
              },
            }}
            size="small"
            value={searchTerm}
            onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
              setSearchTerm(e.target.value)
            }
            label={t('wengineName')}
            sx={{ flex: { xs: '1 1 50%', sm: '0 1 auto' }, minWidth: 0 }}
          />
          <IconButton
            aria-label={t('ui:close')}
            onClick={onHide}
            sx={{ ml: 'auto' }}
          >
            <CloseIcon />
          </IconButton>
        </CardContent>
        {wengineFilter.length !== allSpecialtyKeys.length && (
          <Typography variant="body2" sx={{ px: 1, pb: 1 }}>
            {t('specialty.count', {
              name: wengineFilter
                .map((key) => t(`specialty.${key}`))
                .join(', '),
              current: wengineIdList.length,
              total: wengineFilter.reduce(
                (sum, key) => sum + wengineTotals[key].total,
                0
              ),
            })}
          </Typography>
        )}
        <Divider />
        <WengineResults
          matches={wengineIdList}
          names={names}
          phase={phase}
          onHide={onHide}
          onSelect={onSelect}
          clearFilters={clearFilters}
        />
      </CardThemed>
    </ModalWrapper>
  )
}

const WengineResults = memo(function WengineResults({
  matches,
  names,
  phase,
  onHide,
  onSelect,
  clearFilters,
}: Pick<WengineSelectionModalProps, 'onHide' | 'onSelect'> & {
  matches: WengineKey[]
  names: ReturnType<typeof useWengineNames>
  phase: number
  clearFilters: () => void
}) {
  const { t } = useTranslation(['page_wengine', 'ui'])
  const catalogId = useId()
  return (
    <GameTooltip
      sx={{ display: 'contents' }}
      targetSelector="button[data-wengine]"
      title={(button) => {
        const key = button.dataset['wengine']
        return (
          isWengineKey(key) && (
            <WengineTooltipContent wengineKey={key} phase={phase} />
          )
        )
      }}
    >
      <CardContent
        component="ul"
        sx={{
          m: 0,
          listStyle: 'none',
          overflowY: 'auto',
          display: 'grid',
          gap: 1,
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(3, minmax(0, 1fr))',
            lg: 'repeat(4, minmax(0, 1fr))',
          },
          '& button[data-wengine]': {
            typography: 'subtitle1',
            bgcolor: 'contentLight.main',
            color: 'inherit',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            height: '100%',
            border: 0,
            p: 0,
            overflow: 'hidden',
            borderRadius: 1,
            cursor: 'pointer',
            '&:hover': { filter: 'brightness(1.12)' },
            '&:focus-visible': {
              outline: '2px solid currentColor',
              outlineOffset: 2,
            },
          },
          '& button[data-wengine] > span': {
            flex: 1,
            minWidth: 0,
            px: 1,
            overflowWrap: 'anywhere',
          },
        }}
      >
        {!matches.length && (
          <Box
            component="li"
            sx={{ gridColumn: '1 / -1', textAlign: 'center', py: 6 }}
          >
            <Typography role="status" variant="h6" gutterBottom>
              {t('noCatalogMatches')}
            </Typography>
            <Button onClick={clearFilters}>{t('ui:clearAll')}</Button>
          </Box>
        )}
        {matches.map((key) => {
          const { rarity, type } = getWengineStat(key)
          const descriptionId = `${catalogId}-${key}`
          return (
            <li key={key}>
              <button
                type="button"
                data-wengine={key}
                aria-describedby={descriptionId}
                onClick={() => {
                  onHide()
                  onSelect(key)
                }}
              >
                <img
                  loading="lazy"
                  decoding="async"
                  src={wengineAsset(key, 'icon')}
                  alt=""
                  width={100}
                  height={100}
                  className={`grad-${rarity}star`}
                />
                <span>
                  <span hidden id={descriptionId}>
                    {t('catalogDescription', {
                      rank: rarity,
                      specialty: t(`specialty.${type}`),
                    })}
                  </span>
                  <span>{names[key]}</span>
                  <span style={{ display: 'flex', alignItems: 'baseline' }}>
                    <ImgIcon size={1.5} src={specialtyDefIcon(type)} />
                    <ImgIcon size={1.5} src={rarityDefIcon(rarity)} />
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </CardContent>
    </GameTooltip>
  )
})
