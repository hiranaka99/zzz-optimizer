import { CardThemed, ModalWrapper } from '@genshin-optimizer/common/ui'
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
import { InventorySurface } from '@genshin-optimizer/zzz/ui/inventory-grid'
import CloseIcon from '@mui/icons-material/Close'
import DifferenceIcon from '@mui/icons-material/Difference'
import {
  Alert,
  Box,
  CardContent,
  CardHeader,
  Divider,
  IconButton,
  Stack,
  Typography,
} from '@mui/material'
import {
  type ComponentProps,
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { useTranslation } from 'react-i18next'

export default function DupModal({
  setDiscToEdit,
  show,
  onHide,
}: {
  setDiscToEdit: (id: string) => void
  show: boolean
  onHide: () => void
}) {
  const { t } = useTranslation(['disc', 'ui'])
  const titleId = useId()
  return (
    <ModalWrapper
      open={show}
      onClose={onHide}
      containerProps={{
        role: 'dialog',
        'aria-modal': true,
        'aria-labelledby': titleId,
      }}
    >
      <CardThemed>
        <CardHeader
          disableTypography
          title={
            <Typography
              id={titleId}
              component="h2"
              variant="h6"
              sx={{
                flexGrow: 1,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <DifferenceIcon sx={{ verticalAlign: 'text-top', mr: 1 }} />
              {t('showDupes')}
            </Typography>
          }
          action={
            <IconButton
              aria-label={t('ui:close')}
              onClick={onHide}
              sx={{ p: 1.25 }}
            >
              <CloseIcon />
            </IconButton>
          }
        />
        <Divider />
        <CardContent sx={{ px: { xs: 1, sm: 2 } }}>
          <DupContent setDiscToEdit={setDiscToEdit} />
        </CardContent>
      </CardThemed>
    </ModalWrapper>
  )
}

const gap = 8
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
  const scroller = useRef<HTMLDivElement>(null)
  const [focusedId, setFocusedId] = useState<string>()
  const [viewport, setViewport] = useState({ top: 0, height: 800, columns: 1 })
  const virtual = useMemo(
    () => dupList.reduce((n, ids) => n + ids.length, 0) > 24,
    [dupList]
  )
  useLayoutEffect(() => {
    const node = scroller.current
    if (!node || !virtual) return
    const resize = () =>
      setViewport({
        top: node.scrollTop,
        height: node.clientHeight || window.innerHeight,
        columns: Math.max(
          1,
          Math.floor((node.clientWidth + gap) / (300 + gap))
        ),
      })
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    return () => observer.disconnect()
  }, [virtual])

  const { columns, height } = viewport
  const layout = useMemo(() => {
    let total = 0
    let count = 0
    const positions = new Map<string, number>()
    const groups = dupList.map((ids) => {
      const top = total
      const offset = count
      ids.forEach((id, i) => positions.set(id, offset + i))
      count += ids.length
      total += headingHeight + Math.ceil(ids.length / columns) * rowHeight + gap
      return { ids, top, bottom: total, offset }
    })
    return { groups, total, positions }
  }, [dupList, columns])
  const focused =
    (focusedId ? layout.positions.get(focusedId) : undefined) ?? -2
  const top = Math.min(viewport.top, Math.max(0, layout.total - height))
  const start = top - 2 * rowHeight
  const end = top + height + 2 * rowHeight

  return (
    <Stack spacing={2}>
      {!!dupList.length && (
        <Box
          ref={scroller}
          role="region"
          aria-label={t('showDupes')}
          sx={
            virtual
              ? {
                  maxHeight: '65dvh',
                  overflowY: 'auto',
                  overflowAnchor: 'none',
                }
              : undefined
          }
          onScroll={
            virtual
              ? (event) => {
                  const top =
                    Math.floor(event.currentTarget.scrollTop / rowHeight) *
                    rowHeight
                  setViewport((prev) =>
                    prev.top === top ? prev : { ...prev, top }
                  )
                }
              : undefined
          }
        >
          <InventorySurface tooltip={DiscRowTooltip}>
            <Box
              sx={
                virtual
                  ? { position: 'relative', height: layout.total }
                  : { display: 'grid', gap: 2 }
              }
            >
              {layout.groups.map(({ ids, top, bottom, offset }) => {
                const focus = focused - offset
                const pinned = focus >= -1 && focus <= ids.length
                if (virtual && !pinned && (bottom < start || top > end))
                  return null
                const first = discs.get(ids[0])!
                const from = virtual
                  ? Math.max(
                      0,
                      Math.floor((start - top - headingHeight) / rowHeight) *
                        columns
                    )
                  : 0
                const to = virtual
                  ? Math.max(
                      0,
                      Math.ceil((end - top - headingHeight) / rowHeight) *
                        columns
                    )
                  : ids.length
                const indices: number[] = []
                for (let i = from; i < Math.min(to, ids.length); i++)
                  indices.push(i)
                // Keep the focus target and both Tab neighbors, even across groups.
                if (virtual && pinned) {
                  for (let i = focus - 1; i <= focus + 1; i++)
                    if (i >= 0 && i < ids.length && (i < from || i >= to))
                      indices.push(i)
                  indices.sort((a, b) => a - b)
                }
                const title = t('duplicateGroup', {
                  set: labels.names[first.setKey],
                  slot: labels.slots[first.slotKey],
                  count: ids.length,
                })
                return (
                  <Box
                    component="section"
                    key={ids[0]}
                    style={
                      virtual
                        ? { position: 'absolute', top, width: '100%' }
                        : undefined
                    }
                  >
                    <Typography
                      component="h3"
                      variant="subtitle1"
                      title={title}
                      noWrap={virtual}
                      sx={{
                        fontWeight: 700,
                        height: virtual ? headingHeight : undefined,
                        mb: virtual ? 0 : 1,
                      }}
                    >
                      {title}
                    </Typography>
                    <Box
                      component="ol"
                      sx={{
                        m: 0,
                        p: 0,
                        listStyle: 'none',
                        display: 'grid',
                        gridTemplateColumns: virtual
                          ? `repeat(${Math.min(columns, ids.length)}, minmax(0, 1fr))`
                          : 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                        gap: 1,
                        gridAutoRows: virtual
                          ? `${rowHeight - gap}px`
                          : undefined,
                      }}
                    >
                      {indices.map((index) => (
                        <Box
                          component="li"
                          key={ids[index]}
                          onFocus={
                            virtual ? () => setFocusedId(ids[index]) : undefined
                          }
                          style={
                            virtual
                              ? {
                                  gridRow: 1 + Math.floor(index / columns),
                                  gridColumn: 1 + (index % columns),
                                }
                              : undefined
                          }
                          aria-posinset={index + 1}
                          aria-setsize={ids.length}
                          sx={{ minWidth: 0 }}
                        >
                          <Typography
                            component="h4"
                            variant="body2"
                            color="text.secondary"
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
                        </Box>
                      ))}
                    </Box>
                  </Box>
                )
              })}
            </Box>
          </InventorySurface>
        </Box>
      )}
      {!dupList.length && (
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
