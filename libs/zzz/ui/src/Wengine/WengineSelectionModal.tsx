import { useDataEntryBase } from '@genshin-optimizer/common/database-ui'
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
import type { SpecialtyKey, WengineKey } from '@genshin-optimizer/zzz/consts'
import {
  allRaritykeys,
  allSpecialtyKeys,
  allWengineKeys,
  allWengineRarityKeys,
} from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { getWengineStat } from '@genshin-optimizer/zzz/stats'
import CloseIcon from '@mui/icons-material/Close'
import {
  Box,
  CardActionArea,
  CardContent,
  Divider,
  Grid,
  IconButton,
  TextField,
  Typography,
} from '@mui/material'
import type { ChangeEvent } from 'react'
import { useDeferredValue, useMemo, useState } from 'react'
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
  return { wengineFilter, setWenginefilter, searchTerm, setSearchTerm }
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
}: WengineSelectionModalProps & ReturnType<typeof useSelectionFilters>) {
  const { t } = useTranslation(['page_wengine'])
  const { database } = useDatabaseContext()
  const displayWengine = useDataEntryBase(database.displayWengine)

  const deferredSearchTerm = useDeferredValue(searchTerm)

  const { rarity } = displayWengine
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
  const wengineTotals = useMemo(() => {
    const totals = objKeyMap(allSpecialtyKeys, () => ({ current: 0, total: 0 }))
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
    <ModalWrapper open={show} onClose={onHide}>
      <CardThemed>
        <CardContent sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <WengineToggle
            showAll
            value={wengineFilter}
            totals={wengineTotals}
            onChange={setWenginefilter}
            size="small"
          />
          <WengineRarityToggle
            sx={{ height: '100%' }}
            onChange={(rarity) => database.displayWengine.set({ rarity })}
            value={rarity}
            totals={wengineRarityTotals}
            size="small"
          />
          <TextField
            autoFocus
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
          <IconButton onClick={onHide} sx={{ ml: 'auto' }}>
            <CloseIcon />
          </IconButton>
        </CardContent>
        <Divider />
        <CardContent>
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
