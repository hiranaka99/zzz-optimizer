import { useMediaQueryUp } from '@genshin-optimizer/common/react-util'
import { CardThemed, useInfScroll } from '@genshin-optimizer/common/ui'
import RemoveCircleIcon from '@mui/icons-material/RemoveCircle'
import { CardActionArea, Grid, Skeleton, Typography } from '@mui/material'
import { type ReactNode, useCallback } from 'react'
import { flushSync } from 'react-dom'

// Keep the equipped piece first even if it doesn't match the active filters.
export function swapIds<T extends { id: string }>(
  inventory: readonly T[],
  equippedId: string | undefined,
  matches: (item: T) => boolean,
  compare: (a: T, b: T) => number
) {
  const ids = inventory
    .filter((item) => item.id !== equippedId && matches(item))
    .sort(compare)
    .map((item) => item.id)
  if (equippedId && inventory.some((item) => item.id === equippedId))
    ids.unshift(equippedId)
  return ids
}

const batchSize = { xs: 6, sm: 6, md: 9, lg: 12, xl: 12 }

export function useSwapList<Id extends string | null>(
  ids: string[],
  onClose: () => void,
  onChangeId: (id: Id) => void
) {
  const { numShow, setTriggerElement } = useInfScroll(
    batchSize[useMediaQueryUp()],
    ids.length
  )
  const select = useCallback(
    (id: Id) => {
      // The new piece can suspend the page. Close first so screen readers
      // can reach the swap message even while its sheet loads.
      flushSync(onClose)
      onChangeId(id)
    },
    [onClose, onChangeId]
  )
  return {
    select,
    visibleIds: ids.slice(0, numShow),
    loadMore: numShow < ids.length && (
      <Skeleton
        ref={setTriggerElement}
        sx={{ borderRadius: 1 }}
        variant="rectangular"
        width="100%"
        height={100}
      />
    ),
  }
}

export function SwapGrid({
  ids,
  equippedId,
  unequipLabel,
  onUnequip,
  children,
}: {
  ids: string[]
  equippedId?: string
  unequipLabel: string
  onUnequip: () => void
  children: (id: string, selected: boolean) => ReactNode
}) {
  return (
    <Grid
      container
      spacing={1}
      columns={{ xs: 1, sm: 2, md: 3, lg: 4 }}
      sx={{ mt: 1 }}
    >
      {equippedId && (
        <Grid size={1}>
          <CardThemed bgt="light" sx={{ height: '100%' }}>
            <CardActionArea
              sx={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
              }}
              onClick={onUnequip}
            >
              <RemoveCircleIcon sx={{ fontSize: '10em' }} />
              <Typography>{unequipLabel}</Typography>
            </CardActionArea>
          </CardThemed>
        </Grid>
      )}
      {ids.map((id) => (
        <Grid
          key={id}
          size={1}
          sx={
            id === equippedId
              ? (theme) => ({
                  '> .MuiCard-root': {
                    outline: `${theme.spacing(0.5)} solid ${theme.palette.warning.main}`,
                  },
                })
              : undefined
          }
        >
          {children(id, id === equippedId)}
        </Grid>
      ))}
    </Grid>
  )
}
