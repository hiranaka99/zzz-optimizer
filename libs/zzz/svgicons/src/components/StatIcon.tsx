import type { AttributeKey } from '@genshin-optimizer/zzz/consts'
import { allAttributeKeys } from '@genshin-optimizer/zzz/consts'
import type { SvgIconProps } from '@mui/material'
import {
  AnomMasIcon,
  AnomProfIcon,
  AtkIcon,
  CritDmgIcon,
  CritIcon,
  DefIcon,
  EnerRegenIcon,
  HPIcon,
  ImpactIcon,
  PenIcon,
  PenRatioIcon,
  SheerForceIcon,
} from '../icons'
import { getElementIcon } from './ElementIcon'

export function StatIcon({
  statKey,
  iconProps = {},
}: {
  statKey: string
  iconProps?: SvgIconProps
}) {
  const Icon = getStatIcon(statKey)
  return Icon ? <Icon {...iconProps} /> : null
}

export function getStatIcon(statKey: string) {
  switch (statKey) {
    case 'hp':
    case 'hp_':
    case 'hp_base':
    case 'cond_hp':
    case 'cond_hp_':
    case 'initial_hp':
    case 'final_hp':
      return HPIcon
    case 'atk':
    case 'atk_':
    case 'atk_base':
    case 'cond_atk':
    case 'cond_atk_':
    case 'initial_atk':
    case 'final_atk':
      return AtkIcon
    case 'def':
    case 'def_':
    case 'def_base':
    case 'cond_def':
    case 'cond_def_':
    case 'initial_def':
    case 'final_def':
      return DefIcon
    case 'crit_':
      return CritIcon
    case 'crit_dmg_':
      return CritDmgIcon
    case 'enerRegen_':
      return EnerRegenIcon
    case 'anomMas':
    case 'anomMas_':
    case 'anomMas_base':
    case 'cond_anomMas':
    case 'cond_anomMas_':
    case 'final_anomMas':
      return AnomMasIcon
    case 'anomProf':
      return AnomProfIcon
    case 'impact':
    case 'impact_':
      return ImpactIcon
    case 'pen':
      return PenIcon
    case 'pen_':
      return PenRatioIcon
    case 'sheerForce':
      return SheerForceIcon
  }

  const ele = statKey.split('_')[0]
  if (allAttributeKeys.includes(ele as AttributeKey))
    return getElementIcon(ele as AttributeKey)

  return null
}
