import { valueString } from '@genshin-optimizer/common/util'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { teamCharacterKeys } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import { OptTargetLabel, targetUnit } from '@genshin-optimizer/zzz/formula-ui'
import {
  AgentTargetProvider,
  type AgentTargetState,
  TargetMetric,
  useAgentTargets,
} from '@genshin-optimizer/zzz/formula-ui/upgrades'
import { OptimizeLink } from '@genshin-optimizer/zzz/ui/character'
import CheckIcon from '@mui/icons-material/Check'
import { Box, Button, DialogContent, Stack, Typography } from '@mui/material'
import { Suspense, useContext, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { focusTargetButton } from '../optimizeSections'
import { PickerDialog } from '../PickerDialog'
import { TargetChoiceContext, useTargetAgent } from '../targetChoice'

/** Lets the player choose whose target the Agent's gear is for. */
export function AgentTargets({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { key } = useCharacterContext()!
  const { database } = useDatabaseContext()
  const chosen = useRef(false)
  function choose(agent: CharacterKey) {
    chosen.current = true
    onClose()
    database.teams.setTargetAgent(key, agent === key ? undefined : agent)
  }
  return (
    <PickerDialog
      open={open}
      onClose={onClose}
      title={t('targetAgent.title')}
      closeLabel={t('targetAgent.close')}
      onExited={() => {
        // It names the target now. What opened this can be gone.
        if (chosen.current) focusTargetButton()
        chosen.current = false
      }}
    >
      <DialogContent sx={{ px: { xs: 1.5, sm: 3 }, pb: 2 }}>
        <Typography variant="body2" color="textSecondary">
          {t('targetAgent.help', { agent: t(`charNames_gen:${key}`) })}
        </Typography>
        <SquadTargets onChoose={choose} />
      </DialogContent>
    </PickerDialog>
  )
}

/** Mounted only while the dialog is open, as it calculates every target. */
function SquadTargets({
  onChoose,
}: {
  onChoose: (agent: CharacterKey) => void
}) {
  const { t } = useTranslation('page_optimize')
  const { key } = useCharacterContext()!
  const members = useTeamSlice(key, teamCharacterKeys)
  const targets = useAgentTargets(key, members)
  const { agent: chosen } = useContext(TargetChoiceContext)
  const used = useTargetAgent() ?? chosen ?? key
  return (
    <>
      <Stack
        component="ul"
        aria-label={t('targetAgent.agents')}
        sx={{ m: 0, p: 0, listStyle: 'none' }}
      >
        {targets.map((target) => (
          <AgentTarget
            key={target.key}
            geared={key}
            target={target}
            used={used === target.key}
            onChoose={onChoose}
          />
        ))}
      </Stack>
      {members.length < 2 && (
        <Typography variant="body2" sx={{ mt: 1 }}>
          {t('targetAgent.noTeammates')}
        </Typography>
      )}
    </>
  )
}

function AgentTarget({
  geared,
  target: { key, issue, result, failed },
  used,
  onChoose,
}: {
  geared: CharacterKey
  target: AgentTargetState
  used: boolean
  onChoose: (agent: CharacterKey) => void
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const nameId = useId()
  const buttonId = useId()
  const own = key === geared
  const agent = t(`charNames_gen:${key}`)
  const reason =
    issue ?? (result && !result.target.available ? 'noTarget' : undefined)
  return (
    <Box
      component="li"
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 2,
        rowGap: 0.5,
        py: 1.5,
        borderTop: 1,
        borderColor: 'divider',
        '&:first-of-type': { borderTop: 0 },
      }}
    >
      <Box
        sx={{
          flex: '1 1 14rem',
          minWidth: 0,
          typography: 'body2',
          overflowWrap: 'anywhere',
        }}
      >
        <Typography id={nameId} component="h3" sx={{ fontWeight: 'bold' }}>
          {t(own ? 'targetAgent.own' : 'targetAgent.of', { agent })}
        </Typography>
        {result && (
          <Suspense fallback="…">
            <AgentTargetProvider
              agent={{
                check: { key },
                target: result.target,
                calc: result.calc,
              }}
            >
              <OptTargetLabel target={result.target} inline />
            </AgentTargetProvider>
          </Suspense>
        )}
        {result?.value !== undefined && (
          <Box sx={{ fontVariantNumeric: 'tabular-nums' }}>
            <TargetMetric target={result.target} />{' '}
            <strong>
              {valueString(result.value, targetUnit(result.target))}
            </strong>
          </Box>
        )}
        {!issue && !result && (
          <Box role="status">
            {t(failed ? 'targetAgent.failed' : 'targetAgent.loading')}
          </Box>
        )}
        {reason && (
          <Box sx={{ color: 'warning.light' }}>
            {t(`targetAgent.issue.${reason}`, {
              member: agent,
              geared: t(`charNames_gen:${geared}`),
            })}
          </Box>
        )}
      </Box>
      {used ? (
        <Typography
          variant="body2"
          sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
        >
          <CheckIcon color="success" fontSize="small" />
          {t('targetAgent.inUse')}
        </Typography>
      ) : (
        // The own target can always be used. The page says what it lacks.
        (own || (result && !reason)) && (
          <Button
            id={buttonId}
            aria-labelledby={`${buttonId} ${nameId}`}
            onClick={() => onChoose(key)}
            sx={{ minHeight: 44 }}
          >
            {t('targetAgent.use')}
          </Button>
        )
      )}
      {reason && !own && (
        <OptimizeLink characterKey={key} named sx={{ minHeight: 44 }} />
      )}
    </Box>
  )
}
