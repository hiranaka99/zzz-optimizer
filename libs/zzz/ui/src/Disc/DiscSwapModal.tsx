import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import {
  CardThemed,
  ModalWrapper,
  ShowingItem,
} from '@genshin-optimizer/common/ui'
import { filterFunction } from '@genshin-optimizer/common/util'
import type { DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useDisplayDisc,
} from '@genshin-optimizer/zzz/db-ui'
import type { DiscFilterOption } from '@genshin-optimizer/zzz/util'
import {
  discFilterConfigs,
  initialDiscFilterOption,
} from '@genshin-optimizer/zzz/util'
import CloseIcon from '@mui/icons-material/Close'
import {
  Box,
  CardContent,
  Divider,
  IconButton,
  Skeleton,
  Typography,
} from '@mui/material'
import { Suspense, useMemo, useReducer } from 'react'
import { useTranslation } from 'react-i18next'
import { GearMoveOutlet } from '../GearMove'
import { SwapGrid, swapIds, useSwapList } from '../GearMove/SwapGrid'
import { DiscCardObj } from './DiscCard'
import { DiscFilterPanel } from './DiscFilterDisplay'
import { DiscSortButton, useDiscSort } from './DiscSort'

type DiscSwapModalProps = {
  disc: ICachedDisc | undefined
  onChangeId: (id: string | null) => void
  slotKey: DiscSlotKey
  show: boolean
  onClose: () => void
}

export function DiscSwapModal(props: DiscSwapModalProps) {
  const [changes, filterOptionDispatch] = useReducer(
    (state: Partial<DiscFilterOption>, action: Partial<DiscFilterOption>) => ({
      ...state,
      ...action,
    }),
    {}
  )
  return props.show ? (
    <DiscSwapModalBody
      {...props}
      changes={changes}
      filterOptionDispatch={filterOptionDispatch}
    />
  ) : null
}

function DiscSwapModalBody({
  disc,
  onChangeId,
  slotKey,
  onClose,
  changes,
  filterOptionDispatch,
}: DiscSwapModalProps & {
  changes: Partial<DiscFilterOption>
  filterOptionDispatch: (changes: Partial<DiscFilterOption>) => void
}) {
  const { t } = useTranslation(['page_characters', 'disc', 'ui'])
  const { database } = useDatabaseContext()
  const discId = disc?.id
  const title = t(discId ? 'tabEquip.swapDisc' : 'tabEquip.chooseDisc', {
    slotKey,
  })

  const filterOption = useMemo<DiscFilterOption>(
    () => ({ ...initialDiscFilterOption(), ...changes, slotKeys: [slotKey] }),
    [changes, slotKey]
  )

  const allDiscs = useDataManagerValues(database.discs)
  const totalDiscNum = useMemo(
    () =>
      allDiscs.reduce(
        (count, disc) => count + Number(disc.slotKey === slotKey),
        0
      ),
    [allDiscs, slotKey]
  )
  const compareDiscs = useDiscSort(useDisplayDisc())
  const discIds = useMemo(
    () =>
      swapIds(
        allDiscs,
        discId,
        filterFunction(filterOption, discFilterConfigs),
        compareDiscs
      ),
    [allDiscs, discId, filterOption, compareDiscs]
  )
  const { visibleIds, select, loadMore } = useSwapList(
    discIds,
    onClose,
    onChangeId
  )
  const totalShowing =
    discIds.length !== totalDiscNum
      ? `${discIds.length}/${totalDiscNum}`
      : String(totalDiscNum)

  return (
    <ModalWrapper
      open
      onClose={onClose}
      containerProps={{
        maxWidth: 'xl',
        role: 'dialog',
        'aria-modal': true,
        'aria-label': title,
      }}
    >
      <CardThemed>
        <CardContent
          sx={{
            py: 1,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <Typography variant="h6" component="h2">
            {title}
          </Typography>
          <IconButton
            aria-label={t('ui:close')}
            onClick={onClose}
            sx={{ ml: 'auto' }}
          >
            <CloseIcon />
          </IconButton>
        </CardContent>
        <Divider />
        <CardContent>
          <Suspense
            fallback={
              <Skeleton variant="rectangular" width="100%" height={200} />
            }
          >
            <DiscFilterPanel
              allDiscs={allDiscs}
              filterOption={filterOption}
              filterOptionDispatch={filterOptionDispatch}
              filteredIds={discIds}
              disableSlotFilter
            />
          </Suspense>
        </CardContent>
        <Divider />
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              flexWrap: 'wrap',
            }}
          >
            <ShowingItem
              numShowing={visibleIds.length}
              total={totalShowing}
              t={t}
              namespace="disc"
            />
            <DiscSortButton />
          </Box>
          <Suspense
            fallback={
              <Skeleton variant="rectangular" width="100%" height={1000} />
            }
          >
            <SwapGrid
              ids={visibleIds}
              equippedId={discId}
              unequipLabel={t('disc:button.unequipDisc')}
              onUnequip={() => select(null)}
            >
              {(id, selected) => (
                <DiscCardObj
                  disc={database.discs.get(id)!}
                  onClick={selected ? undefined : select}
                />
              )}
            </SwapGrid>
          </Suspense>
          {loadMore}
        </CardContent>
        <GearMoveOutlet />
      </CardThemed>
    </ModalWrapper>
  )
}
