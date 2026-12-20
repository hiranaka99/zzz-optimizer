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
} from '@genshin-optimizer/zzz/consts'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import ClearIcon from '@mui/icons-material/Clear'
import CloseIcon from '@mui/icons-material/Close'
import {
  Box,
  Button,
  CardActionArea,
  CardContent,
  Divider,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material'
import type { ChangeEvent } from 'react'
import { useDeferredValue, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { WengineTooltip } from '../GameTooltip'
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
  function clearSearch() {
    setSearchTerm('')
    searchInput.current?.focus()
  }
  const names = useWengineNames()
  const catalogId = useId()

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
              '& button': { flexGrow: 1 },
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
          }}
        >
          {!wengineIdList.length && (
            <Box
              component="li"
              sx={{ gridColumn: '1 / -1', textAlign: 'center', py: 6 }}
            >
              <Typography role="status" variant="h6" gutterBottom>
                {t('noCatalogMatches')}
              </Typography>
              <Button
                onClick={() => {
                  clearSearch()
                  setWenginefilter([...allSpecialtyKeys])
                  setRarity([...allWengineRarityKeys])
                }}
              >
                {t('ui:clearAll')}
              </Button>
            </Box>
          )}
          {wengineIdList.map((wengineKey) => {
            const wengineStat = getWengineStat(wengineKey)
            return (
              <Box component="li" key={wengineKey}>
                <WengineTooltip
                  wengineKey={wengineKey}
                  phase={phase}
                  sx={{ height: '100%' }}
                >
                  <CardThemed bgt="light" sx={{ height: '100%' }}>
                    <CardActionArea
                      aria-describedby={`${catalogId}-${wengineKey}`}
                      onClick={() => {
                        onHide()
                        onSelect(wengineKey)
                      }}
                      sx={{ display: 'flex', height: '100%' }}
                    >
                      <Box
                        component="img"
                        loading="lazy"
                        decoding="async"
                        src={wengineAsset(wengineKey, 'icon')}
                        alt=""
                        sx={{ width: 100, height: 100 }}
                        className={` grad-${wengineStat.rarity}star`}
                      />
                      <Box
                        sx={{
                          flexGrow: 1,
                          minWidth: 0,
                          px: 1,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        <span hidden id={`${catalogId}-${wengineKey}`}>
                          {t('catalogDescription', {
                            rank: wengineStat.rarity,
                            specialty: t(`specialty.${wengineStat.type}`),
                          })}
                        </span>
                        <Typography variant="subtitle1">
                          {names[wengineKey]}
                        </Typography>
                        <Typography
                          sx={{ display: 'flex', alignItems: 'baseline' }}
                        >
                          <ImgIcon
                            size={1.5}
                            src={specialtyDefIcon(wengineStat.type)}
                          />
                          <ImgIcon
                            size={1.5}
                            src={rarityDefIcon(wengineStat.rarity)}
                          />
                        </Typography>
                      </Box>
                    </CardActionArea>
                  </CardThemed>
                </WengineTooltip>
              </Box>
            )
          })}
        </CardContent>
      </CardThemed>
    </ModalWrapper>
  )
}
