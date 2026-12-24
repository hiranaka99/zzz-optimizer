import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  useDatabaseContext,
  useKeepGear,
  useProtectedAgents,
} from '@genshin-optimizer/zzz/db-ui'
import { TeamEntriesContext } from '@genshin-optimizer/zzz/formula-ui'
import {
  CharIconCircle,
  useCharacterNames,
} from '@genshin-optimizer/zzz/ui/character'
import ShieldIcon from '@mui/icons-material/Shield'
import {
  Box,
  Button,
  FormControl,
  FormControlLabel,
  FormLabel,
  Switch,
  Typography,
} from '@mui/material'
import { useContext, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EquipmentFilterDialog } from './EquipmentFilterControls'

/**
 * The Agents who wear gear, and the protected ones, who can lose theirs. Nobody
 * leaves the list while it is open, so a switch can be put back.
 */
function useListedAgents() {
  const { database } = useDatabaseContext()
  const protectedAgents = useProtectedAgents()
  const { nameOrder } = useCharacterNames()
  const now = useDataManagerValues(database.chars)
    .filter(
      ({ key, equippedWengine, equippedDiscs }) =>
        equippedWengine ||
        Object.values(equippedDiscs).some(Boolean) ||
        protectedAgents.includes(key)
    )
    .map(({ key }) => key)
  const [listed, setListed] = useState(now)
  const added = now.filter((key) => !listed.includes(key))
  if (added.length) setListed([...listed, ...added])
  return [...listed].sort((a, b) => nameOrder[a] - nameOrder[b])
}

/** Opens the list from a filter dialog, also when nobody is protected yet. */
export function ProtectedAgentsButton() {
  const { t } = useTranslation('page_optimize')
  return (
    <EquipmentFilterDialog
      opener={useRef(null)}
      title={t('protectedAgents.title')}
      Icon={ShieldIcon}
    >
      <ProtectedAgentsList />
    </EquipmentFilterDialog>
  )
}

/** Everything in it works while Live Import locks the inventory. */
export function ProtectedAgentsList() {
  const { t } = useTranslation('page_optimize')
  const agents = useListedAgents()
  return (
    <>
      <Typography variant="body2" color="text.secondary">
        {t('protectedAgents.help')}
      </Typography>
      <ProtectSquad />
      {agents.length ? (
        <FormControl component="fieldset">
          <FormLabel
            component="legend"
            sx={{ '&, &.Mui-focused': { color: 'text.primary' } }}
          >
            {t('protectedAgents.keepGear')}
          </FormLabel>
          <Box
            sx={{
              display: 'grid',
              columnGap: 2,
              gridTemplateColumns:
                'repeat(auto-fill, minmax(min(100%, 14rem), 1fr))',
            }}
          >
            {agents.map((key) => (
              <AgentSwitch key={key} characterKey={key} />
            ))}
          </Box>
        </FormControl>
      ) : (
        <Typography>{t('protectedAgents.empty')}</Typography>
      )}
    </>
  )
}

/** Turns the switches on once. Nothing links them to the squad after that. */
function ProtectSquad() {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const { members } = useContext(TeamEntriesContext)!
  // Members can be missing from the roster, which `useProtectedAgents` needs.
  useDataManagerValues(database.charMeta)
  const done = members.every((key) => database.charMeta.get(key).keepGear)
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 1,
        rowGap: 0.5,
      }}
    >
      <Button
        variant="outlined"
        color="inherit"
        sx={{ minHeight: 44 }}
        onClick={() => {
          for (const key of members)
            database.charMeta.set(key, { keepGear: true })
        }}
      >
        {t('protectedAgents.squad')}
      </Button>
      <Typography variant="body2" color="text.secondary">
        {t('protectedAgents.squadHelp')}
      </Typography>
      <Typography role="status" variant="body2" sx={{ flexBasis: '100%' }}>
        {done && t('protectedAgents.squadDone')}
      </Typography>
    </Box>
  )
}

function AgentSwitch({ characterKey }: { characterKey: CharacterKey }) {
  const { database } = useDatabaseContext()
  const { names } = useCharacterNames()
  return (
    <FormControlLabel
      sx={{ minHeight: 44, mr: 0 }}
      control={
        <Switch
          checked={useKeepGear(characterKey)}
          onChange={(_, keepGear) =>
            database.charMeta.set(characterKey, { keepGear })
          }
        />
      }
      label={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CharIconCircle characterKey={characterKey} />
          {names[characterKey]}
        </Box>
      }
    />
  )
}
