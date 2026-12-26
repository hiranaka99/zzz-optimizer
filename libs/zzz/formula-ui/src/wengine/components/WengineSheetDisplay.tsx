import { ImgIcon } from '@genshin-optimizer/common/ui'
import {
  getUnitStr,
  statKeyToFixed,
  toPercent,
} from '@genshin-optimizer/common/util'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  DocumentDisplay,
  type UISheetElement,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { IWengine } from '@genshin-optimizer/zzz/schema'
import {
  getWengineStat,
  getWengineStats,
} from '@genshin-optimizer/zzz/stats/wengine'
import { ZCard } from '@genshin-optimizer/zzz/ui/card'
import { StatDisplay } from '@genshin-optimizer/zzz/ui/character'
import { WengineName } from '@genshin-optimizer/zzz/ui/wengine'
import { Box, CardContent, CardHeader, Stack, Typography } from '@mui/material'
import { type ReactNode, use } from 'react'
import { readTeamSheets, wengineUiSheets } from '../../teamSheets'

export function WengineSheetDisplay({
  headerAction,
  fade = false,
  wengine,
}: {
  headerAction?: ReactNode
  fade?: boolean
  wengine: IWengine
}) {
  const { key: wengineKey, level, phase, modification } = wengine
  readTeamSheets([], [wengineKey])
  const wengineSheet = wengineUiSheets[wengineKey]
  const wengineStats = getWengineStats(wengineKey, level, phase, modification)
  const wengineStat = getWengineStat(wengineKey)
  const mainStatKey = wengineStat['base_statkey']
  const substatKey = wengineStat['second_statkey']
  if (!wengineSheet) return null
  const sheet = <WengineUiSheetElement uiSheetElement={wengineSheet} />
  return (
    <ZCard bgt="light" sx={{ height: '100%' }}>
      <CardHeader
        title={
          <Typography variant="body2" component="h3">
            <WengineName wKey={wengineKey} />
          </Typography>
        }
        avatar={<ImgIcon src={wengineAsset(wengineKey, 'icon')} size={2} />}
        action={headerAction}
      />
      <CardContent sx={{ py: 0 }}>
        <Typography sx={{ display: 'flex', justifyContent: 'space-between' }}>
          <StatDisplay statKey={mainStatKey} />
          <span>
            {toPercent(wengineStats[mainStatKey], mainStatKey).toFixed(
              statKeyToFixed(mainStatKey)
            )}
            {getUnitStr(mainStatKey)}
          </span>
        </Typography>
        <Typography sx={{ display: 'flex', justifyContent: 'space-between' }}>
          <StatDisplay statKey={substatKey} />
          <span>
            {toPercent(wengineStats[substatKey], substatKey).toFixed(
              statKeyToFixed(substatKey)
            )}
            {getUnitStr(substatKey)}
          </span>
        </Typography>
      </CardContent>
      <Box sx={{ opacity: fade ? 0.7 : 1 }}>
        {wengineKey === 'JoyauDore' ? (
          <OwnConditionalValues>{sheet}</OwnConditionalValues>
        ) : (
          sheet
        )}
      </Box>
    </ZCard>
  )
}

/**
 * Keeps a teammate's saved stacks off the main slider when switching wearers.
 * Reads the settings here, so that changing one doesn't render the whole card.
 */
function OwnConditionalValues({ children }: { children: ReactNode }) {
  const { src } = use(TagContext)
  const values = use(ConditionalValuesContext)
  return (
    <ConditionalValuesContext.Provider
      value={values.filter((row) => row.src === src)}
    >
      {children}
    </ConditionalValuesContext.Provider>
  )
}

function WengineUiSheetElement({
  uiSheetElement,
}: {
  uiSheetElement: UISheetElement
}) {
  const { documents, title } = uiSheetElement
  return (
    <CardContent>
      <Typography variant="subtitle1" component="h4">
        {title}
      </Typography>
      <Stack spacing={1}>
        {documents.map((doc, i) => (
          <DocumentDisplay
            key={i}
            document={doc}
            typoVariant="body2"
            collapse
          />
        ))}
      </Stack>
    </CardContent>
  )
}
