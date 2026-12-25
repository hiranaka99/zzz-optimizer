import { teamCharacterKeys } from '@genshin-optimizer/zzz/db'
import { useCharacterContext, useTeamSlice } from '@genshin-optimizer/zzz/db-ui'
import {
  SetupOwnerTag,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import GroupsIcon from '@mui/icons-material/Groups'
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd'
import TuneIcon from '@mui/icons-material/Tune'
import {
  Box,
  Button,
  IconButton,
  Tooltip,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { memo, type Ref, useContext, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { targetOptionsId } from '../optimizeSections'
import { TargetChoiceContext, useTargetAgent } from '../targetChoice'
import { AgentTargets } from './AgentTargets'
import { CritModeSelector } from './CritModeSelector'
import { HitList } from './HitList'
import { HitOptions } from './HitOptions'
import { OptSelector, type OptTargetHandle } from './OptSelector'

export type { OptTargetHandle } from './OptSelector'

/** Two members, so another one than the Agent */
const hasTeammates = (team: Parameters<typeof teamCharacterKeys>[0]) =>
  teamCharacterKeys(team).length > 1

/**
 * Optimization target controls; lives in the page context bar. Phones fold the
 * metric and hit mode away, so that the sticky bar leaves room for the page.
 * The options of several hits are in the list of hits. Another Agent's target
 * has no controls here: their own page is where it is set up.
 */
export const OptTargetRow = memo(function OptTargetRow({
  targetRef,
}: {
  targetRef?: Ref<OptTargetHandle>
}) {
  const { t } = useTranslation('page_optimize')
  const compact = useMediaQuery(useTheme().breakpoints.down('sm'))
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const chosen = useContext(TargetChoiceContext).agent
  const agent = useTargetAgent() ?? chosen
  const teammates = useTeamSlice(useCharacterContext()!.key, hasTeammates)
  const { hits, several } = useResolvedOptTarget()
  const id = useId()
  const editHits = t(several ? 'hitList.edit' : 'hitList.add')
  return (
    <SetupOwnerTag>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: { xs: 'wrap', md: 'nowrap' },
          gap: 1,
          flexGrow: 1,
          flexBasis: { xs: 0, sm: 'auto' },
          minWidth: 0,
        }}
      >
        <OptSelector
          ref={targetRef}
          agent={agent}
          onEditHits={() => setEditing(true)}
          onChooseAgent={() => setChoosing(true)}
        />
        {compact && !agent && (
          <IconButton
            id={targetOptionsId}
            aria-label={t('targetOptions')}
            aria-expanded={open}
            aria-controls={open ? id : undefined}
            onClick={() => setOpen(!open)}
            sx={{ width: 44, height: 44, flexShrink: 0 }}
          >
            <TuneIcon />
          </IconButton>
        )}
        {(!compact || open) && !agent && (
          <Box
            id={id}
            sx={{
              display: { xs: 'flex', md: 'contents' },
              // Phones give it a line of its own, below the target
              flexBasis: { xs: '100%', sm: 'auto' },
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 1,
            }}
          >
            {!several && <HitOptions hit={hits[0]} index={0} />}
            <CritModeSelector />
            {compact ? (
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<PlaylistAddIcon />}
                onClick={() => setEditing(true)}
                sx={{ minHeight: 44 }}
              >
                {editHits}
              </Button>
            ) : (
              <Tooltip title={editHits}>
                <IconButton
                  onClick={() => setEditing(true)}
                  sx={{ width: 44, height: 44, flexShrink: 0 }}
                >
                  <PlaylistAddIcon />
                </IconButton>
              </Tooltip>
            )}
            {teammates &&
              (compact ? (
                <Button
                  variant="outlined"
                  color="inherit"
                  startIcon={<GroupsIcon />}
                  onClick={() => setChoosing(true)}
                  sx={{ minHeight: 44 }}
                >
                  {t('targetAgent.open')}
                </Button>
              ) : (
                <Tooltip title={t('targetAgent.open')}>
                  <IconButton
                    onClick={() => setChoosing(true)}
                    sx={{ width: 44, height: 44, flexShrink: 0 }}
                  >
                    <GroupsIcon />
                  </IconButton>
                </Tooltip>
              ))}
          </Box>
        )}
        <HitList open={editing} onClose={() => setEditing(false)} />
        <AgentTargets open={choosing} onClose={() => setChoosing(false)} />
      </Box>
    </SetupOwnerTag>
  )
})
