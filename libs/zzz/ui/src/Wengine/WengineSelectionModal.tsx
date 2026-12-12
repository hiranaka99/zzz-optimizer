import { useDataEntryBase } from '@genshin-optimizer/common/database-ui'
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
    <ModalWrapper open={show} onClose={onHide}>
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
            sx={{ flex: { xs: '1 1 50%', sm: '0 1 auto' }, minWidth: 0 }}
          />
          <IconButton onClick={onHide} sx={{ ml: 'auto' }}>
            <CloseIcon />
          </IconButton>
        </CardContent>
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
              </Box>
            )
          })}
        </CardContent>
      </CardThemed>
    </ModalWrapper>
  )
}
