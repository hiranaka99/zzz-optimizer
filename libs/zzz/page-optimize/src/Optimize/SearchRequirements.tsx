import type { DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useInventoryLocked,
} from '@genshin-optimizer/zzz/db-ui'
import { CharacterEditor } from '@genshin-optimizer/zzz/formula-ui'
import { Box, Button, Stack, Typography } from '@mui/material'
import {
  type ReactNode,
  type RefObject,
  useContext,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

type TriggerRef = RefObject<Pick<HTMLButtonElement, 'focus' | 'click'> | null>

function Requirement({ children }: { children: ReactNode }) {
  return (
    <Box
      component="li"
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 1,
      }}
    >
      {children}
    </Box>
  )
}

function OpenControl({
  trigger,
  children,
}: {
  trigger: TriggerRef
  children: ReactNode
}) {
  // Restore focus to a persistent control even if the requirement disappears.
  function open() {
    trigger.current?.focus()
    trigger.current?.click()
  }
  return (
    <Button variant="outlined" color="inherit" onClick={open}>
      {children}
    </Button>
  )
}

export function NoMatchingBuilds({ discFilters }: { discFilters: TriggerRef }) {
  const { t } = useTranslation('page_optimize')
  const {
    optConfig: { setFilter2, setFilter4, allowRainbow, statFilters },
  } = useContext(OptConfigContext)
  const restrictedSets = !!(setFilter2.length || setFilter4.length)
  const limitedStats = statFilters.some(({ disabled }) => !disabled)
  return (
    <Stack role="status" spacing={0.5} sx={{ alignItems: 'flex-start' }}>
      <Typography>{t('noBuilds')}</Typography>
      {limitedStats && <Typography>{t('reviewStatLimits')}</Typography>}
      {restrictedSets && <Typography>{t('reviewSets')}</Typography>}
      {!allowRainbow && <Typography>{t('reviewRainbow')}</Typography>}
      {(restrictedSets || !allowRainbow || !limitedStats) && (
        <OpenControl trigger={discFilters}>
          {t('adjustDiscFilters')}
        </OpenControl>
      )}
    </Stack>
  )
}

export function SearchRequirements({
  targetRef,
  targetMessage,
  missingWengine,
  hasWengines,
  missingSlots,
  discs,
  discFilters,
  wengineFilters,
}: {
  targetRef: TriggerRef
  targetMessage: ReactNode
  missingWengine: boolean
  hasWengines: boolean
  missingSlots: DiscSlotKey[]
  discs: readonly ICachedDisc[]
  discFilters: TriggerRef
  wengineFilters: TriggerRef
}) {
  const { t } = useTranslation('page_optimize')
  const { optConfig } = useContext(OptConfigContext)
  const { key } = useCharacterContext()!
  const [editing, setEditing] = useState(false)
  const locked = useInventoryLocked()
  const owned = useMemo(
    () => new Set(discs.map(({ slotKey }) => slotKey)),
    [discs]
  )
  const absent = missingSlots.filter((slot) => !owned.has(slot))
  const excluded = missingSlots.filter((slot) => owned.has(slot))
  return (
    <Box role="status">
      <Stack component="ul" spacing={0.5} sx={{ m: 0, p: 0 }}>
        {targetMessage && (
          <Requirement>
            <Typography component="div">{targetMessage}</Typography>
            <OpenControl trigger={targetRef}>{t('chooseTarget')}</OpenControl>
          </Requirement>
        )}
        {missingWengine && (
          <Requirement>
            {!hasWengines ? (
              <>
                <Typography>{t('emptyWengines')}</Typography>
                <Button
                  component={Link}
                  to="/wengines"
                  color="inherit"
                  variant="outlined"
                >
                  {t('wengineInventory')}
                </Button>
              </>
            ) : optConfig.optWengine ? (
              <>
                <Typography>{t('missingWengine')}</Typography>
                <OpenControl trigger={wengineFilters}>
                  {t('adjustWengineFilters')}
                </OpenControl>
              </>
            ) : (
              <>
                <Typography>{t('equipWengine')}</Typography>
                <Button
                  variant="outlined"
                  color="inherit"
                  onClick={() => setEditing(true)}
                  disabled={locked}
                >
                  {t('editEquipment')}
                </Button>
              </>
            )}
          </Requirement>
        )}
        {!!absent.length && (
          <Requirement>
            <Typography>
              {t('emptyDiscs', {
                count: absent.length,
                slots: absent.join(', '),
              })}
            </Typography>
            <Button
              component={Link}
              to="/discs"
              color="inherit"
              variant="outlined"
            >
              {t('discInventory')}
            </Button>
          </Requirement>
        )}
        {!!excluded.length && (
          <Requirement>
            <Typography>
              {t('missingDisc', {
                count: excluded.length,
                slots: excluded.join(', '),
              })}
            </Typography>
            <OpenControl trigger={discFilters}>
              {t('adjustDiscFilters')}
            </OpenControl>
          </Requirement>
        )}
      </Stack>
      {editing && (
        <CharacterEditor characterKey={key} onClose={() => setEditing(false)} />
      )}
    </Box>
  )
}
