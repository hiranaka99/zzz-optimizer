import type { AttributeKey } from '@genshin-optimizer/zzz/consts'
import type { SvgIconProps } from '@mui/material'
import {
  ElectricIcon,
  EtherIcon,
  FireIcon,
  FrostIcon,
  IceIcon,
  LumifluxIcon,
  PhysicalIcon,
  WindIcon,
} from '../icons/Elements'

export function ElementIcon({
  ele,
  iconProps = {},
}: {
  ele: AttributeKey | 'frost'
  iconProps?: SvgIconProps
}) {
  const Icon = getElementIcon(ele)
  return Icon ? <Icon {...iconProps} /> : null
}

export function getElementIcon(ele: AttributeKey | 'frost') {
  switch (ele) {
    case 'fire':
      return FireIcon
    case 'ice':
      return IceIcon
    case 'electric':
      return ElectricIcon
    case 'frost':
      return FrostIcon
    case 'physical':
      return PhysicalIcon
    case 'ether':
      return EtherIcon
    case 'wind':
      return WindIcon
    case 'lumiflux':
      return LumifluxIcon
  }
}
