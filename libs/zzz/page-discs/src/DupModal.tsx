import {
  useDatabaseContext,
  useDisc,
  useInventoryLocked,
} from '@genshin-optimizer/zzz/db-ui'
import {
  DISC_ROW_CARD_HEIGHT_PX,
  DiscRowCard,
  DiscRowTooltip,
  useDiscInventoryLabels,
  useDiscMove,
} from '@genshin-optimizer/zzz/ui/disc'
import {
  inventoryGap as gap,
  InventorySurface,
  inventoryCells,
  inventoryColumns,
  inventoryGridStyle,
} from '@genshin-optimizer/zzz/ui/inventory-grid'
import DifferenceIcon from '@mui/icons-material/Difference'
import { Alert, Box, Stack, Typography } from '@mui/material'
import {
  type ComponentProps,
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'
import { useTranslation } from 'react-i18next'
import { DiscListModal } from './DiscListModal'

export function DupModal({
  setDiscToEdit,
  onHide,
}: {
  setDiscToEdit: (id: string) => void
  onHide: () => void
}) {
  const { t } = useTranslation('disc')
  return (
    <DiscListModal
      title={t('showDupes')}
      icon={<DifferenceIcon />}
      onClose={onHide}
    >
      <DupContent setDiscToEdit={setDiscToEdit} />
    </DiscListModal>
  )
}

const headingHeight = 36
const rowHeight = DISC_ROW_CARD_HEIGHT_PX + 24 + gap

function DupContent({
  setDiscToEdit,
}: {
  setDiscToEdit: (id: string) => void
}) {
  const { t } = useTranslation('disc')
  const { database } = useDatabaseContext()
  const { moveDisc, moveNotice } = useDiscMove()
  const labels = useDiscInventoryLabels()
  const locked = useInventoryLocked()
  const discs = database.discs
  const dupList = useSyncExternalStore(
    useCallback((notify) => discs.followStore(notify), [discs]),
    () => discs.duplicateCopyIds
  )
  const [focusedId, setFocusedId] = useState<string>()
  const [viewport, setViewport] = useState({ top: 0, height: 800, columns: 1 })
  const { columns, height } = viewport
  const layout = useMemo(() => {
    let total = 0
    const positions = new Map<string, number>()
    const groups = dupList.map((ids) => {
      const top = total
      const offset = positions.size
      for (const id of ids) positions.set(id, positions.size)
      total += headingHeight + Math.ceil(ids.length / columns) * rowHeight + gap
      return { ids, top, bottom: total, offset }
    })
    return { groups, total, positions }
  }, [dupList, columns])

  // Short lists scroll with the dialog and allow headings to wrap.
  const windowed = layout.positions.size > 24
  const scroller = useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    const resize = () =>
      setViewport({
        top: node.scrollTop,
        height: node.clientHeight || window.innerHeight,
        columns: inventoryColumns(node.clientWidth),
      })
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const focused = focusedId ? layout.positions.get(focusedId) : undefined
  const top = Math.min(viewport.top, Math.max(0, layout.total - height))
  const start = windowed ? top - 2 * rowHeight : 0
  const end = windowed ? top + height + 2 * rowHeight : layout.total

  return (
    <Stack spacing={2}>
      {dupList.length ? (
        <Box
          ref={scroller}
          role="region"
          aria-label={t('showDupes')}
          sx={
            windowed
              ? {
                  maxHeight: '65dvh',
                  overflowY: 'auto',
                  overflowAnchor: 'none',
                }
              : undefined
          }
          onScroll={(event) => {
            const top =
              Math.floor(event.currentTarget.scrollTop / rowHeight) * rowHeight
            setViewport((prev) => (prev.top === top ? prev : { ...prev, top }))
          }}
        >
          <InventorySurface tooltip={DiscRowTooltip}>
            <Box
              style={
                windowed
                  ? { position: 'relative', height: layout.total }
                  : { display: 'grid', gap: 2 * gap }
              }
            >
              {layout.groups.map(({ ids, top, bottom, offset }) => {
                const focus =
                  focused === undefined ? undefined : focused - offset
                const pinned =
                  focus !== undefined && focus >= -1 && focus <= ids.length
                if (!pinned && (bottom < start || top > end)) return null
                const first = discs.get(ids[0])!
                const cells = inventoryCells(
                  ids.length,
                  columns,
                  Math.floor((start - top - headingHeight) / rowHeight),
                  Math.ceil((end - top - headingHeight) / rowHeight),
                  pinned ? focus : undefined
                )
                const title = t('duplicateGroup', {
                  set: labels.names[first.setKey],
                  slot: labels.slots[first.slotKey],
                  count: ids.length,
                })
                return (
                  <section
                    key={ids[0]}
                    style={
                      windowed
                        ? { position: 'absolute', top, width: '100%' }
                        : undefined
                    }
                  >
                    <Typography
                      component="h3"
                      variant="subtitle1"
                      title={title}
                      noWrap={windowed}
                      sx={{
                        fontWeight: 700,
                        height: windowed ? headingHeight : undefined,
                        mb: windowed ? 0 : 1,
                      }}
                    >
                      {title}
                    </Typography>
                    <ol
                      style={inventoryGridStyle(
                        Math.min(columns, ids.length),
                        rowHeight - gap
                      )}
                    >
                      {cells.map(({ index, gridRow, gridColumn }) => (
                        <li
                          key={ids[index]}
                          onFocus={() => setFocusedId(ids[index])}
                          style={{ gridRow, gridColumn, minWidth: 0 }}
                          aria-posinset={index + 1}
                          aria-setsize={ids.length}
                        >
                          <Typography
                            component="h4"
                            variant="body2"
                            color="textSecondary"
                            sx={{ height: 24 }}
                          >
                            {t('duplicateCopy', { number: index + 1 })}
                          </Typography>
                          <DuplicateDisc
                            locked={locked}
                            labels={labels}
                            discId={ids[index]}
                            onMove={moveDisc}
                            onEdit={setDiscToEdit}
                          />
                        </li>
                      ))}
                    </ol>
                  </section>
                )
              })}
            </Box>
          </InventorySurface>
        </Box>
      ) : (
        <Alert variant="filled" severity="success">
          {t('noDupAlert')}
        </Alert>
      )}
      {moveNotice}
    </Stack>
  )
}

// Duplicate groups only publish IDs. An edit can change the card without
// changing group membership, so these copies still follow their own record.
function DuplicateDisc({
  discId,
  ...props
}: Omit<ComponentProps<typeof DiscRowCard>, 'disc'> & { discId: string }) {
  const disc = useDisc(discId)
  return disc ? <DiscRowCard {...props} disc={disc} /> : null
}
