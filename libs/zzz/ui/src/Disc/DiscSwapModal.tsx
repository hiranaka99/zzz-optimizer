import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import { useMediaQueryUp } from '@genshin-optimizer/common/react-util'
import {
  CardThemed,
  ModalWrapper,
  ShowingAndSortOptionSelect,
  useInfScroll,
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
import RemoveCircleIcon from '@mui/icons-material/RemoveCircle'
import {
  Box,
  CardActionArea,
  CardContent,
  Divider,
  Grid,
  IconButton,
  Skeleton,
  Typography,
} from '@mui/material'
import { Suspense, useCallback, useMemo, useReducer } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { GearMoveOutlet } from '../GearMove'
import { DiscCardObj } from './DiscCard'
import { DiscFilterPanel } from './DiscFilterDisplay'
import { DiscSortButton, useDiscSort } from './DiscSort'

const numToShowMap = { xs: 2 * 3, sm: 2 * 3, md: 3 * 3, lg: 4 * 3, xl: 4 * 3 }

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
  show,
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

  const brPt = useMediaQueryUp()

  const filterConfigs = useMemo(() => discFilterConfigs(), [])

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
  const discsIds = useMemo(() => {
    const filterFunc = filterFunction(filterOption, filterConfigs)
    let discsIds = allDiscs
      .filter(filterFunc)
      .sort(compareDiscs)
      .map((disc) => disc.id)
    if (discId && database.discs.get(discId)) {
      // always show discId first if it exists
      discsIds = discsIds.filter((id) => id !== discId) // remove
      discsIds.unshift(discId) // add to beginnig
    }
    return discsIds
  }, [
    filterOption,
    filterConfigs,
    allDiscs,
    compareDiscs,
    discId,
    database.discs,
  ])

  const { numShow, setTriggerElement } = useInfScroll(
    numToShowMap[brPt],
    discsIds.length
  )

  const discIdsToShow = useMemo(
    () => discsIds.slice(0, numShow),
    [discsIds, numShow]
  )

  const totalShowing =
    discsIds.length !== totalDiscNum
      ? `${discsIds.length}/${totalDiscNum}`
      : `${totalDiscNum}`

  const showingTextProps = {
    numShowing: discIdsToShow.length,
    total: totalShowing,
    t: t,
    namespace: 'disc',
  }
  const setSwapDiscId = useCallback(
    (swapDiscId: string | null) => {
      // The new piece can suspend the page to load its sheet. A dialog that is
      // still open then hides the message about the swap from screen readers.
      flushSync(onClose)
      onChangeId(swapDiscId)
    },
    [onChangeId, onClose]
  )

  return (
    <ModalWrapper
      open={show}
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
              filteredIds={discsIds}
              disableSlotFilter
            />
          </Suspense>
        </CardContent>
        <Divider />
        <CardContent>
          <Box
            sx={{
              pb: 1,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              flexWrap: 'wrap',
            }}
          >
            <ShowingAndSortOptionSelect showingTextProps={showingTextProps} />
            <DiscSortButton />
          </Box>
          <Box
            sx={{
              mt: 1,
            }}
          >
            <Suspense
              fallback={
                <Skeleton variant="rectangular" width="100%" height={1000} />
              }
            >
              <Grid
                container
                spacing={1}
                columns={{ xs: 1, sm: 2, md: 3, lg: 4 }}
              >
                {/* only show "unequip" when a disc is equipped */}
                {discId && (
                  <Grid size={1}>
                    <CardThemed
                      bgt="light"
                      sx={{ width: '100%', height: '100%' }}
                    >
                      <CardActionArea
                        sx={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          justifyContent: 'center',
                          alignItems: 'center',
                        }}
                        onClick={() => setSwapDiscId(null)}
                      >
                        <Box
                          sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                          }}
                        >
                          <RemoveCircleIcon sx={{ fontSize: '10em' }} />
                          <Typography>
                            {t('disc:button.unequipDisc')}
                          </Typography>
                        </Box>
                      </CardActionArea>
                    </CardThemed>
                  </Grid>
                )}
                {discIdsToShow.map((id) => (
                  <Grid
                    key={id}
                    sx={(theme) => ({
                      ...(discId === id && {
                        '> .MuiCard-root': {
                          outline: `${theme.spacing(0.5)} solid ${
                            theme.palette.warning.main
                          }`,
                        },
                      }),
                    })}
                    size={1}
                  >
                    <DiscCardObj
                      disc={database.discs.get(id)!}
                      onClick={discId === id ? undefined : setSwapDiscId}
                    />
                  </Grid>
                ))}
              </Grid>
            </Suspense>
          </Box>
          {discsIds.length !== discIdsToShow.length && (
            <Skeleton
              ref={(node) => {
                if (!node) return
                setTriggerElement(node)
              }}
              sx={{ borderRadius: 1, mt: 1 }}
              variant="rectangular"
              width="100%"
              height={100}
            />
          )}
        </CardContent>
        <GearMoveOutlet />
      </CardThemed>
    </ModalWrapper>
  )
}
