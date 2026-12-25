import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { TargetAgentIssue } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { OptimizeLink } from '@genshin-optimizer/zzz/ui/character'
import { Alert, Box, Button, Typography } from '@mui/material'
import { type RefObject, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import type { OptTargetHandle } from './OptTargetRow'
import { focusTargetButton, type OptimizeTab } from './optimizeSections'
import { TargetChoiceContext, useTargetAgent } from './targetChoice'

/**
 * Says whose setup the search uses if it isn't the Agent's own, or why the
 * target that the player chose can't be used. The same place on both tabs.
 */
export function TargetAgentNotice({
  tab,
  targetRef,
}: {
  tab: OptimizeTab
  targetRef: RefObject<OptTargetHandle | null>
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { key } = useCharacterContext()!
  const { agent: chosen, issue } = useContext(TargetChoiceContext)
  const used = useTargetAgent()
  if (chosen && issue)
    return <TargetIssue agent={chosen} issue={issue} targetRef={targetRef} />
  if (!used) return null
  return (
    <Alert severity="info" role="note" sx={{ mb: 1, alignItems: 'center' }}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 2,
          rowGap: 0.5,
        }}
      >
        <Typography variant="body2" sx={{ flex: '1 1 16rem' }}>
          {t(`targetAgent.${tab === 'setup' ? 'unusedSetup' : 'usedSetup'}`, {
            agent: t(`charNames_gen:${used}`),
            geared: t(`charNames_gen:${key}`),
          })}
        </Typography>
        <OptimizeLink characterKey={used} named sx={{ minHeight: 44 }} />
      </Box>
    </Alert>
  )
}

function TargetIssue({
  agent,
  issue,
  targetRef,
}: {
  agent: CharacterKey
  issue: TargetAgentIssue
  targetRef: RefObject<OptTargetHandle | null>
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { database } = useDatabaseContext()
  const { key } = useCharacterContext()!
  const geared = t(`charNames_gen:${key}`)
  const names = { geared, member: t(`charNames_gen:${agent}`) }
  return (
    <Alert severity="warning" sx={{ mb: 1 }}>
      <Typography sx={{ fontWeight: 'bold' }}>
        {t('targetAgent.lost', { agent: names.member })}
      </Typography>
      <Typography variant="body2">
        {t(`targetAgent.issue.${issue}`, names)}{' '}
        {t(`targetAgent.fix.${issue}`, names)} {t('targetAgent.kept')}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
        <Button
          variant="outlined"
          color="inherit"
          onClick={() => targetRef.current?.click()}
          sx={{ minHeight: 44 }}
        >
          {t('targetAgent.choose')}
        </Button>
        <Button
          variant="outlined"
          color="inherit"
          onClick={() => {
            // This button goes away.
            focusTargetButton()
            database.teams.setTargetAgent(key, undefined)
          }}
          sx={{ minHeight: 44 }}
        >
          {t('targetAgent.useOwn', { agent: geared })}
        </Button>
        {/* Only the squad of this page can take them back. */}
        {issue !== 'leftSquad' && (
          <OptimizeLink characterKey={agent} named sx={{ minHeight: 44 }} />
        )}
      </Box>
    </Alert>
  )
}
