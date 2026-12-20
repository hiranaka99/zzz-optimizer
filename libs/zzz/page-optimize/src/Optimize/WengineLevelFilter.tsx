import { CardThemed } from '@genshin-optimizer/common/ui'
import { wengineMaxLevel } from '@genshin-optimizer/zzz/consts'
import {
  OptConfigContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { WengineLevelSlider } from '@genshin-optimizer/zzz/ui/wengine'
import { CardContent, Divider, Typography } from '@mui/material'
import { memo, useContext } from 'react'
import { useTranslation } from 'react-i18next'

export const WengineLevelFilter = memo(function WengineLevelFilter({
  disabled = false,
}: {
  disabled?: boolean
}) {
  const { database } = useDatabaseContext()
  const { t } = useTranslation('page_wengine')
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  return (
    <CardThemed bgt="light">
      <CardContent sx={{ display: 'flex', gap: 1 }}>
        <Typography sx={{ fontWeight: 'bold' }}>{t('levelRange')}</Typography>
      </CardContent>
      <Divider />
      <WengineLevelSlider
        levelLow={optConfig?.wlevelLow ?? wengineMaxLevel}
        levelHigh={optConfig?.wlevelHigh ?? wengineMaxLevel}
        setLow={(wlevelLow) =>
          database.optConfigs.set(optConfigId, { wlevelLow })
        }
        setHigh={(wlevelHigh) =>
          database.optConfigs.set(optConfigId, { wlevelHigh })
        }
        setBoth={(wlevelLow, wlevelHigh) =>
          database.optConfigs.set(optConfigId, {
            wlevelLow,
            wlevelHigh,
          })
        }
        disabled={disabled}
      />
    </CardThemed>
  )
})
