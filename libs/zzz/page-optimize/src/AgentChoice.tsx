import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  useDatabaseContext,
  useInventoryLocked,
  useOutdated,
} from '@genshin-optimizer/zzz/db-ui'
import { CharacterSingleSelectionModal } from '@genshin-optimizer/zzz/ui/character'
import { optimizeAddress } from '@genshin-optimizer/zzz/util'
import AddIcon from '@mui/icons-material/Add'
import { Box, Button, Stack, Typography } from '@mui/material'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { type NavigateOptions, useNavigate } from 'react-router-dom'
import { chooseAgentState } from './useShownAgent'

/** Goes to the Agent who was picked, and adds them if they are new. */
export function useChooseAgent() {
  const { database } = useDatabaseContext()
  const navigate = useNavigate()
  return (key: CharacterKey | null, options?: NavigateOptions) => {
    if (!key) return
    // An outdated tab would add them to its roster in memory only.
    if (database.isCurrent()) database.chars.getOrCreate(key)
    navigate(optimizeAddress(key), options)
  }
}

/** Shown when the address names no Agent and there is none to go on to. */
export function AgentChoice() {
  const { t } = useTranslation('page_optimize')
  const [show, setShow] = useState(true)
  const chooseAgent = useChooseAgent()
  return (
    <Message title={t('agentChoice.title')}>
      <Button onClick={() => setShow(true)}>{t('agentChoice.open')}</Button>
      <CharacterSingleSelectionModal
        show={show}
        onHide={() => setShow(false)}
        onSelect={(key) => chooseAgent(key, { replace: true })}
      />
    </Message>
  )
}

/** Shown for the address of an Agent who isn't in the roster. */
export function AddAgent({ characterKey }: { characterKey: CharacterKey }) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { database } = useDatabaseContext()
  const navigate = useNavigate()
  const locked = useInventoryLocked()
  const outdated = useOutdated()
  const agent = t(`charNames_gen:${characterKey}`)
  return (
    <Message title={t('agentChoice.addTitle', { agent })}>
      <Typography>{t('agentChoice.addText')}</Typography>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: 1,
        }}
      >
        <Button
          startIcon={<AddIcon />}
          disabled={locked || outdated}
          onClick={() => {
            if (database.canEditInventory())
              database.chars.getOrCreate(characterKey)
          }}
        >
          {t('agentChoice.add', { agent })}
        </Button>
        <Button
          color="secondary"
          onClick={() =>
            navigate(optimizeAddress(), {
              replace: true,
              state: chooseAgentState,
            })
          }
        >
          {t('agentChoice.other')}
        </Button>
      </Box>
    </Message>
  )
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack
      spacing={1.5}
      sx={{ py: 6, px: 2, textAlign: 'center', alignItems: 'center' }}
    >
      <Typography variant="h5" component="h2">
        {title}
      </Typography>
      {children}
    </Stack>
  )
}
