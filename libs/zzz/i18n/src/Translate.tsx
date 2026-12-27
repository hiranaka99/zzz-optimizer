import {
  BootstrapTooltip,
  ColorText,
  ImgIcon,
  TranslateBase,
} from '@genshin-optimizer/common/ui'
import '@genshin-optimizer/zzz/theme' // import to validate typing for color variants
import { commonDefIcon } from '@genshin-optimizer/zzz/assets/common'
import { Divider, Skeleton, Typography } from '@mui/material'
import { type ReactElement, Suspense } from 'react'

function LinkedTooltip({
  ns = '',
  baseKey18 = '',
  color,
  children,
}: {
  ns?: string
  baseKey18?: string
  color?: string
  children?: ReactElement
}) {
  const tooltipContent = (
    <Suspense fallback={<Skeleton width={160} />}>
      <Typography variant="h5">
        <Translate ns={ns} key18={`${baseKey18}.name`} />
      </Typography>
      <Divider />
      <Typography component="div">
        <Translate ns={ns} key18={`${baseKey18}.desc`} />
      </Typography>
    </Suspense>
  )
  return (
    <BootstrapTooltip describeChild title={tooltipContent}>
      <ColorText
        tabIndex={0}
        sx={{ textDecoration: 'underline' }}
        color={color}
      >
        {children}
      </ColorText>
    </BootstrapTooltip>
  )
}

const textComponents = {
  fire: <ColorText color="fire" />,
  ice: <ColorText color="ice" />,
  electric: <ColorText color="electric" />,
  frost: <ColorText color="frost" />,
  wind: <ColorText color="wind" />,
  physical: <ColorText color="physical" />,
  ether: <ColorText color="ether" />,
  lumiflux: <ColorText color="lumiflux" />,
  ct: <ColorText />,
  tooltip: <LinkedTooltip />,
  IconNormal: <ImgIcon src={commonDefIcon('basicFlat')} size={1.5} />,
  IconEvade: <ImgIcon src={commonDefIcon('dodgeFlat')} size={1.5} />,
  IconSpecial: <ImgIcon src={commonDefIcon('specialFlat')} size={1.5} />,
  IconSpecialReady: (
    <ImgIcon src={commonDefIcon('specialReadyFlat')} size={1.5} />
  ),
  IconSpecialReadyRp: (
    <ImgIcon src={commonDefIcon('specialRpReadyFlat')} size={1.5} />
  ),
  IconUltimateReady: (
    <ImgIcon src={commonDefIcon('chainReadyFlat')} size={1.5} />
  ),
  IconSwitch: <ImgIcon src={commonDefIcon('assistFlat')} size={1.5} />,
}

export function Translate(props: {
  ns: string
  key18: string
  values?: Record<string, string | number>
}) {
  return <TranslateBase {...props} components={textComponents} />
}
