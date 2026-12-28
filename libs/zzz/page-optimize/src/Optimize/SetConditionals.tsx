import { allDiscSetKeys, type DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { defaultTeam } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useTargetSetting,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import {
  CharCalcMockCountProvider,
  DiscSheetDisplay,
  useSetConditionals,
  useSetupOwner,
} from '@genshin-optimizer/zzz/formula-ui'
import { Box, Button, Typography } from '@mui/material'
import { memo, type RefObject, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ChangesSetupOf,
  EquipmentFilterDialog,
  isActiveFor,
} from './EquipmentFilterControls'

/** Which set effects the search counts on, apart from which sets it allows. */
export function SetConditionals({
  eligible,
  opener,
}: {
  eligible: ReadonlySet<DiscSetKey>
  opener: RefObject<HTMLButtonElement | null>
}) {
  const { t } = useTranslation('page_optimize')
  return (
    <EquipmentFilterDialog
      opener={opener}
      title={t('setConditionals')}
      conditionals="disc"
    >
      <SetSheets eligible={eligible} />
    </EquipmentFilterDialog>
  )
}

// Switching one effect leaves the other cards alone.
const SetSheet = memo(DiscSheetDisplay)

function SetSheets({ eligible }: { eligible: ReadonlySet<DiscSetKey> }) {
  const { t } = useTranslation('page_optimize')
  const character = useCharacterContext()!
  const owner = useSetupOwner()!
  const team = useTeam(owner) ?? defaultTeam(owner)
  const conditionals = useTargetSetting(owner, 'conditionals')
  const setConditionals = useSetConditionals(owner)
  const active = conditionals.filter(isActiveFor(character.key, 'disc'))
  const [showAll, setShowAll] = useState(false)
  const help = useRef<HTMLParagraphElement>(null)
  const activeSets = new Set(active.map(({ sheet }) => sheet))
  const sets = showAll
    ? allDiscSetKeys
    : allDiscSetKeys.filter((set) => eligible.has(set) || activeSets.has(set))
  return (
    <>
      <Typography ref={help} tabIndex={-1}>
        {t('setConditionalsHelp')}
      </Typography>
      <ChangesSetupOf />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <Button
          variant="outlined"
          color="inherit"
          sx={{ minHeight: 44 }}
          onClick={() => setShowAll(!showAll)}
        >
          {t(showAll ? 'showRelevantSets' : 'showAllSets')}
        </Button>
        <Button
          variant="outlined"
          color="inherit"
          sx={{ minHeight: 44 }}
          disabled={!active.length}
          onClick={() => {
            setConditionals(active.map((row) => ({ ...row, condValue: 0 })))
            help.current?.focus() // the button disables itself
          }}
        >
          {t('turnAllOff')}
        </Button>
      </Box>
      {!sets.length && <Typography>{t('noSetConditionals')}</Typography>}
      <CharCalcMockCountProvider character={character} team={team}>
        <Box
          sx={{
            display: 'grid',
            gap: 1,
            gridTemplateColumns:
              'repeat(auto-fill, minmax(min(100%, 18rem), 1fr))',
            overflowWrap: 'anywhere',
          }}
        >
          {sets.map((set) => (
            <SetSheet key={set} setKey={set} />
          ))}
        </Box>
      </CharCalcMockCountProvider>
    </>
  )
}
