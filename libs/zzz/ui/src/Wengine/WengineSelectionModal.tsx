import {
  CardThemed,
  ImgIcon,
  ModalWrapper,
  usePrev,
} from '@genshin-optimizer/common/ui'
import { catTotal } from '@genshin-optimizer/common/util'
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
  allRaritykeys,
  allSpecialtyKeys,
  allWengineKeys,
  allWengineRarityKeys,
} from '@genshin-optimizer/zzz/consts'
import { getWengineStat } from '@genshin-optimizer/zzz/stats'
import CloseIcon from '@mui/icons-material/Close'
import {
  Box,
  Button,
  CardActionArea,
  CardContent,
  Divider,
  Grid,
  IconButton,
  TextField,
  Typography,
} from '@mui/material'
import type { ChangeEvent } from 'react'
import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { WengineTooltip } from '../GameTooltip'
import { WengineRarityToggle, WengineToggle } from '../toggles'
import { WengineName } from './WengineTrans'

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

  const deferredSearchTerm = useDeferredValue(searchTerm)

  const wengineIdList = useMemo(
    () =>
      allWengineKeys
        .filter((wKey) => wengineFilter.includes(getWengineStat(wKey).type))
        .filter(
          (wKey) =>
            !deferredSearchTerm ||
            t(`${wKey}`)
              .toLowerCase()
              .includes(deferredSearchTerm.toLowerCase())
        )
        .filter((wKey) => rarity.includes(getWengineStat(wKey).rarity))
        .sort((a, b) => {
          const wengineSortRarityMap = allRaritykeys
          return (
            wengineSortRarityMap.indexOf(getWengineStat(a).rarity) -
            wengineSortRarityMap.indexOf(getWengineStat(b).rarity)
          )
        }),
    [deferredSearchTerm, rarity, t, wengineFilter]
  )

  const visible = useMemo(() => new Set(wengineIdList), [wengineIdList])
  const wengineTotals = useMemo(
    () =>
      catTotal(allSpecialtyKeys, (ct) =>
        allWengineKeys.forEach((wk) => {
          const wtk = getWengineStat(wk).type
          if (wk) {
            ct[wtk].total++
            if (visible.has(wk)) ct[wtk].current++
          }
        })
      ),
    [visible]
  )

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
      <CardThemed>
        <CardContent sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <WengineToggle
            value={wengineFilter}
            totals={wengineTotals}
            onChange={setWenginefilter}
            size="small"
          />
          <WengineRarityToggle
            sx={{ height: '100%' }}
            onChange={setRarity}
            value={rarity}
            totals={wengineRarityTotals}
            size="small"
          />
          <TextField
            autoFocus
            inputRef={searchInput}
            size="small"
            value={searchTerm}
            onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
              setSearchTerm(e.target.value)
            }
            label={t('wengineName')}
            sx={{ height: '100%' }}
            slotProps={{
              input: {
                sx: { height: '100%' },
              },
            }}
          />
          <IconButton
            aria-label={t('ui:close')}
            onClick={onHide}
            sx={{ ml: 'auto' }}
          >
            <CloseIcon />
          </IconButton>
        </CardContent>
        <Divider />
        <CardContent>
          {!wengineIdList.length && (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <Typography role="status" variant="h6" gutterBottom>
                {t('noCatalogMatches')}
              </Typography>
              <Button
                onClick={() => {
                  setSearchTerm('')
                  setWenginefilter([...allSpecialtyKeys])
                  setRarity([...allWengineRarityKeys])
                  searchInput.current?.focus()
                }}
              >
                {t('ui:clearAll')}
              </Button>
            </Box>
          )}
          <Grid container spacing={1}>
            {wengineIdList.map((wengineKey) => {
              const wengineStat = getWengineStat(wengineKey)
              return (
                <Grid
                  key={wengineKey}
                  size={{
                    lg: 3,
                    md: 4,
                  }}
                >
                  <WengineTooltip
                    wengineKey={wengineKey}
                    phase={phase}
                    sx={{ height: '100%' }}
                  >
                    <CardThemed bgt="light" sx={{ height: '100%' }}>
                      <CardActionArea
                        onClick={() => {
                          onHide()
                          onSelect(wengineKey)
                        }}
                        sx={{ display: 'flex' }}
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
                        <Box sx={{ flexGrow: 1, px: 1 }}>
                          <Typography variant="subtitle1">
                            <WengineName wKey={wengineKey} />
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
                </Grid>
              )
            })}
          </Grid>
        </CardContent>
      </CardThemed>
    </ModalWrapper>
  )
}
