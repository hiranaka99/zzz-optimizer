import { CardThemed, ModalWrapper } from '@genshin-optimizer/common/ui'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useInventoryDiscs,
} from '@genshin-optimizer/zzz/db-ui'
import {
  DiscRowCard,
  useDiscInventoryLabels,
  useDiscMove,
} from '@genshin-optimizer/zzz/ui/disc'
import { LocationOptionsProvider } from '@genshin-optimizer/zzz/ui/location'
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
import { useId, useMemo } from 'react'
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
          <LocationOptionsProvider>
            <DupContent setDiscToEdit={setDiscToEdit} />
          </LocationOptionsProvider>
        </CardContent>
      </CardThemed>
    </ModalWrapper>
  )
}

// A shorter substat list can link two otherwise separate comparison rows.
// Merge all linked IDs and keep cards in inventory order, even when changing
// an owner alters the matcher's preferred order.
function groupCopies(discs: readonly ICachedDisc[], matches: ICachedDisc[][]) {
  const parent = new Map<string, string>()
  function root(id: string): string {
    const next = parent.get(id)
    if (next === undefined || next === id) return id
    const first = root(next)
    parent.set(id, first)
    return first
  }
  for (const row of matches) {
    const first = root(row[0].id)
    for (const disc of row) parent.set(root(disc.id), first)
  }

  const groups = new Map<string, ICachedDisc[]>()
  for (const disc of discs) {
    if (!parent.has(disc.id)) continue
    const id = root(disc.id)
    const group = groups.get(id)
    if (group) group.push(disc)
    else groups.set(id, [disc])
  }
  return [...groups.values()]
}

function DupContent({
  setDiscToEdit,
}: {
  setDiscToEdit: (id: string) => void
}) {
  const { t } = useTranslation('disc')
  const { database } = useDatabaseContext()
  const { moveDisc, moveNotice } = useDiscMove()
  const labels = useDiscInventoryLabels()
  const discs = useInventoryDiscs()
  const dupList = useMemo(
    () => groupCopies(discs, database.discs.findDuplicateGroups(discs)),
    [database.discs, discs]
  )
  return (
    <Stack spacing={2}>
      {dupList.map((dups) => (
        <Box component="section" key={dups[0].id}>
          <Typography
            component="h3"
            variant="subtitle1"
            sx={{ fontWeight: 700, mb: 1 }}
          >
            {t('duplicateGroup', {
              set: labels.names[dups[0].setKey],
              slot: labels.slots[dups[0].slotKey],
              count: dups.length,
            })}
          </Typography>
          <Box
            component="ol"
            sx={{
              m: 0,
              p: 0,
              listStyle: 'none',
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
              gap: 1,
            }}
          >
            {dups.map((disc, index) => (
              <Box component="li" key={disc.id} sx={{ minWidth: 0 }}>
                <Typography
                  component="h4"
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 0.5 }}
                >
                  {t('duplicateCopy', { number: index + 1 })}
                </Typography>
                <DiscRowCard
                  labels={labels}
                  discId={disc.id}
                  onMove={moveDisc}
                  onEdit={setDiscToEdit}
                />
              </Box>
            ))}
          </Box>
        </Box>
      ))}
      {!dupList.length && (
        <Alert variant="filled" severity="success">
          {t('noDupAlert')}
        </Alert>
      )}
      {moveNotice}
    </Stack>
  )
}
