import { getTeamEnemy } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  usePickedEnemy,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import ManageSearchIcon from '@mui/icons-material/ManageSearch'
import { Button, Stack, Typography } from '@mui/material'
import { useContext, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { enemyPickerId } from '../optimizeSections'
import { EnemyPicker } from './EnemyPicker'
import { PickEnemyContext } from './EnemyPickSession'

/** The picked enemy by name, and the button to pick one. */
export function EnemyPresetField() {
  const { t } = useTranslation('page_optimize')
  const { key } = useCharacterContext()!
  const picked = usePickedEnemy(useTeamSlice(key, getTeamEnemy))
  const pick = useContext(PickEnemyContext)
  const [open, setOpen] = useState(false)
  return (
    <Stack spacing={1}>
      {picked && (
        <div>
          <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
            {picked.choice.name}
          </Typography>
          {picked.changed && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {t('enemyPicker.changed')}
            </Typography>
          )}
        </div>
      )}
      <Button
        id={enemyPickerId}
        color="info"
        fullWidth
        aria-haspopup="dialog"
        startIcon={<ManageSearchIcon />}
        onClick={() => setOpen(true)}
        sx={{ minHeight: { xs: 44, sm: 36 } }}
      >
        {t(picked ? 'enemyPicker.change' : 'enemyPicker.choose')}
      </Button>
      <EnemyPicker
        open={open}
        onClose={() => setOpen(false)}
        picked={picked?.choice}
        onPick={(option) => {
          pick(option)
          setOpen(false)
        }}
      />
    </Stack>
  )
}
