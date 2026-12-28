import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import {
  remielleSpecialMindscape as minimum,
  own,
  remielleSpecialSources,
  remielleStoredVoidflares,
} from '@genshin-optimizer/zzz/formula'
import * as Remielle from '@genshin-optimizer/zzz/formula/meta/char/Remielle'
import { Stack } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { useZzzCalcContext } from '../hooks'
import { useSheetSettings } from '../hooks/useSheetSettings'
import { trans } from '../util'
import { SheetSelect } from './SheetSelect'

const [, ch] = trans('char', 'Remielle')
const {
  m6SpecialVoidflares: source,
  storedSpecialVoidflares: count,
  phaseFlow,
} = Remielle.conditionals

function SpecialStore({ quantity = false }: { quantity?: boolean }) {
  const { t } = useTranslation('char_Remielle')
  const calc = useZzzCalcContext()
  const mindscape = calc?.compute(own.char.mindscape).val ?? 0
  const { value, set } = useSheetSettings(source.sheet)
  const selected = value(source.name)
  const kind = remielleSpecialSources[selected]
  const locked = mindscape < minimum[kind]
  const phase = phaseFlow.list[value(phaseFlow.name) - 1]
  const active = phase === 'active'
  const cleared = active || (!!phase && kind !== 'fourthHit')
  const field = quantity ? count : source
  if (quantity) {
    if (cleared || locked || kind === 'spent') return '—'
    if (kind === 'refill')
      return ch('specialFull', { count: remielleStoredVoidflares(0) })
  }
  return (
    <Stack spacing={0.5}>
      <SheetSelect
        label={t(quantity ? 'specialCount' : 'specialSource')}
        disabled={active || (!!phase && mindscape < minimum.fourthHit)}
        value={value(field.name)}
        onChange={(next) => set(field.name, next)}
      >
        {quantity ? (
          <>
            <option value={0}>
              {t('specialDefault', { count: remielleStoredVoidflares(0) })}
            </option>
            {count.list.map((n, i) => (
              <option key={n} value={i + 1}>
                {n}
              </option>
            ))}
          </>
        ) : (
          (['entry', 'refill', 'spent', 'fourthHit'] as const).map((option) => {
            if (option === 'refill' && phase) return null
            const disabled = mindscape < minimum[option]
            if (disabled && option !== kind) return null
            return (
              <option
                key={option}
                disabled={disabled || (!!phase && option === 'entry')}
                value={remielleSpecialSources.indexOf(option)}
              >
                {t(`specialSources.${option}`)}
              </option>
            )
          })
        )}
      </SheetSelect>
      {!quantity && (
        <span>
          {cleared
            ? t('specialCleared')
            : locked
              ? ch('specialLocked', { level: minimum[kind] })
              : ch(`specialHelp.${kind}`)}
        </span>
      )}
    </Stack>
  )
}

export const specialStoreDocument: Document = {
  type: 'fields',
  fields: [
    { title: ch('specialSource'), fieldValue: <SpecialStore /> },
    { title: ch('specialCount'), fieldValue: <SpecialStore quantity /> },
  ],
}
