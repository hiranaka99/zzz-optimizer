import {
  CardThemed,
  ImgIcon,
  NumberInputLazy,
} from '@genshin-optimizer/common/ui'
import { bangbooAsset } from '@genshin-optimizer/zzz/assets/bangboos'
import {
  allBangbooLevelKeys,
  type BangbooKey,
  bangbooMaxLevels,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import type { TeamBangboo } from '@genshin-optimizer/zzz/db'
import { teamCharacterKeys } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import { bangbooReach } from '@genshin-optimizer/zzz/formula'
import { BangbooSheetDisplay } from '@genshin-optimizer/zzz/formula-ui'
import { BangbooName } from '@genshin-optimizer/zzz/ui/bangboo'
import { useCharacterNames } from '@genshin-optimizer/zzz/ui/character'
import { Box, Button, Stack, Typography } from '@mui/material'
import { Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BangbooPicker } from './BangbooPicker'

/** The squad's Bangboo, which isn't in the roster or in a Live Import. */
export function BangbooSlot() {
  const { t } = useTranslation('page_optimize')
  const { teams } = useDatabaseContext().database
  const { key: teamKey } = useCharacterContext()!
  const bangboo = useTeamSlice(teamKey, ({ bangboo }) => bangboo)
  const [picking, setPicking] = useState(false)
  const choose = (key: BangbooKey | null) => {
    teams.setBangboo(teamKey, key)
    setPicking(false)
  }

  return (
    <Stack sx={{ gap: 1, height: '100%' }}>
      <Button fullWidth onClick={() => setPicking(true)}>
        {bangboo ? <BangbooName bangbooKey={bangboo.key} /> : t('bangboo.add')}
      </Button>
      {picking && (
        <BangbooPicker onClose={() => setPicking(false)} onSelect={choose} />
      )}
      {bangboo && (
        <CardThemed bgt="dark" sx={{ flexGrow: 1 }}>
          <Stack spacing={1} sx={{ p: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ImgIcon
                src={bangbooAsset(bangboo.key, 'icon')}
                size={4}
                style={{ marginTop: 0, marginBottom: 0 }}
              />
              <Typography variant="body2" color="text.secondary">
                {t('bangboo.ownDmg')}
              </Typography>
            </Box>
            <BangbooLevels bangboo={bangboo} teamKey={teamKey} />
            <BangbooMissing bangboo={bangboo} teamKey={teamKey} />
            <Suspense fallback={null}>
              <BangbooEffects bangboo={bangboo} teamKey={teamKey} />
            </Suspense>
          </Stack>
        </CardThemed>
      )}
      <Typography variant="body2" color="text.secondary">
        {t('bangboo.notImported')}
      </Typography>
    </Stack>
  )
}

type SlotProps = { bangboo: TeamBangboo; teamKey: CharacterKey }

function BangbooLevels({ bangboo, teamKey }: SlotProps) {
  const { t } = useTranslation('page_optimize')
  const { teams } = useDatabaseContext().database
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1,
        pt: 0.5,
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))',
      }}
    >
      {allBangbooLevelKeys.map((key) => (
        <NumberInputLazy
          key={key}
          size="small"
          label={t(`bangboo.levels.${key}`)}
          value={bangboo[key]}
          onChange={(level) =>
            teams.setBangbooLevels(teamKey, { [key]: level })
          }
          slotProps={{ htmlInput: { min: 1, max: bangbooMaxLevels[key] } }}
        />
      ))}
    </Box>
  )
}

/** Who the squad lacks for the Bangboo's effect, which then doesn't count */
function BangbooMissing({ bangboo, teamKey }: SlotProps) {
  const { t } = useTranslation(['page_optimize', 'page_wengine'])
  const { names } = useCharacterNames()
  const members = useTeamSlice(teamKey, teamCharacterKeys)!
  const { missing } = bangbooReach(bangboo, members)
  if (!missing) return null
  const reason =
    'agents' in missing
      ? t('bangboo.missing.agents', {
          names: missing.agents.map((key) => names[key]),
        })
      : 'specialty' in missing
        ? t('bangboo.missing.specialty', {
            specialty: t(`page_wengine:specialty.${missing.specialty}`),
          })
        : t(`bangboo.missing.faction.${missing.faction}`, {
            count: missing.count,
            present: missing.present,
          })
  return (
    <Typography variant="body2" role="note" color="warning.main">
      {reason}
    </Typography>
  )
}

function BangbooEffects({ bangboo, teamKey }: SlotProps) {
  const { teams } = useDatabaseContext().database
  const members = useTeamSlice(teamKey, teamCharacterKeys)!
  return (
    <BangbooSheetDisplay
      bangboo={bangboo}
      members={members}
      setConditional={(...setting) =>
        teams.setBangbooConditional(teamKey, ...setting)
      }
    />
  )
}
