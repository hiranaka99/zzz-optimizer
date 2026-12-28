import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import {
  anomalySources,
  type Calculator,
  legacyVoidflareDmg,
  ordinarySlots,
  remielleStoredCount,
} from '@genshin-optimizer/zzz/formula'
import type * as Remielle from '@genshin-optimizer/zzz/formula/meta/char/Remielle'
import { Box } from '@mui/material'
import { useTranslation } from 'react-i18next'
import {
  useResolvedOptTarget,
  useSetupOwnerCalc,
  useZzzCalcContext,
} from '../hooks'
import { luminizeKind } from '../hooks/useDynamicAttribute'
import { useSheetSettings } from '../hooks/useSheetSettings'
import { agentLabels, squadMembers } from './agentOptions'
import { SheetSelect } from './SheetSelect'

const sheet = 'Remielle'
const name = 'voidflareContributor' satisfies keyof typeof Remielle.conditionals

export function ordinaryStore(calc: Calculator) {
  const options = anomalySources(squadMembers(calc))
  const count = calc.compute(remielleStoredCount).val
  const slots = ordinarySlots.slice(0, count).map((slot) => {
    const id = calc.compute(slot.source.sum).val
    const source = options.find((option) => option.id === id)
    const available = !!calc.compute(slot.available.sum).val
    return { name: slot.name, number: slot.number, id, source, available }
  })
  return { options, slots }
}

/**
 * Which Voidflare notices Optimize shows for a target with Remielle Luminize
 * hits whose store can hold ordinary Voidflares, ordinary-only or full-store:
 * `showEstimate`, the estimate caveat while such a hit is available with
 * ordinary Voidflares stored, and `showSourceStatus`, the source status while
 * they make one unavailable.
 */
export function useLuminizeTargetNotices() {
  const calc = useSetupOwnerCalc(useZzzCalcContext())
  const { hits } = useResolvedOptTarget()
  const stores = hits.flatMap(({ ref, available }) => {
    const kind = ref?.sheet === 'Remielle' ? luminizeKind(ref.name) : undefined
    return kind === 'ordinary' || kind === 'fullStore'
      ? [{ kind, available }]
      : []
  })
  if (!calc || !stores.length)
    return { showEstimate: false, showSourceStatus: false }
  return {
    showEstimate:
      stores.some(({ available }) => available) &&
      !!calc.compute(remielleStoredCount).val,
    showSourceStatus: stores.some(
      ({ kind, available }) =>
        !available &&
        // The full store can also be unavailable for its Special Voidflares alone
        (kind === 'ordinary' ||
          ordinaryStore(calc).slots.some((slot) => !slot.available))
    ),
  }
}

export function OrdinaryLuminizeEstimate() {
  const { t } = useTranslation('char_Remielle')
  return (
    <Box component="span" role="note" sx={{ color: 'warning.main' }}>
      {t('voidflareEstimate')}
    </Box>
  )
}

export function OrdinaryLuminizeStatus({
  onSheet = false,
}: {
  onSheet?: boolean
}) {
  const { t } = useTranslation('char_Remielle')
  const calc = useZzzCalcContext()
  const { value: selected, set } = useSheetSettings(sheet)
  const { agentName, agentOptions } = agentLabels(t)
  if (!calc) return null
  const { options, slots } = ordinaryStore(calc)
  const missingName = (id: number) => {
    const removed = anomalySources(allCharacterKeys).find(
      (option) => option.id === id
    )
    return removed ? agentName(removed.key) : String(id)
  }
  const legacy = onSheet && calc.compute(legacyVoidflareDmg).val
  const individual = slots.some((slot) => selected(slot.name))
  const slotLabel = (slot: (typeof slots)[number]) =>
    t('voidflareSlot', { number: slot.number })
  const status = ({ id, source, available }: (typeof slots)[number]) => {
    if (!source) {
      if (id) return t('voidflareRemoved', { agent: missingName(id) })
      return t(options.length ? 'voidflareAmbiguous' : 'voidflareMissing')
    }
    const label = t('voidflareSourceLabel', {
      agent: agentName(source.key),
      attribute: t(`sheet:attributes.${source.attribute}`),
    })
    return available ? label : `${label} · ${t('voidflareLevel')}`
  }
  function picker(key: string, label: string) {
    const value = selected(key)
    const missing =
      value && !options.some((option) => option.id === value)
        ? { id: value, label: missingName(value) }
        : undefined
    return (
      <SheetSelect
        label={label}
        value={value}
        onChange={(next) => set(key, next)}
      >
        <option value={0}>
          {t(key === name ? 'voidflareAuto' : 'voidflareDefault')}
        </option>
        {agentOptions(options, missing)}
      </SheetSelect>
    )
  }
  return (
    <Box component="span" sx={{ display: 'grid', gap: 0.5 }}>
      {!onSheet && <span>{t('voidflareSource')}</span>}
      {(!!options.length || !!selected(name)) &&
        picker(name, t('voidflareSource'))}
      {!slots.length && <span>{t('voidflareEmpty')}</span>}
      {!!slots.length && slots.every((slot) => slot.available) && (
        <OrdinaryLuminizeEstimate />
      )}
      {!!slots.length && !individual && (
        <Box
          component="span"
          sx={{ color: slots[0].available ? 'inherit' : 'warning.main' }}
        >
          {!!slots[0].id &&
            !slots[0].available &&
            `${slots.map(slotLabel).join(', ')} · `}
          {status(slots[0])}
        </Box>
      )}
      {(options.length > 1 || individual) &&
        slots.map((slot) => {
          const label = slotLabel(slot)
          return (
            <Box
              component="span"
              key={slot.name}
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 0.5,
              }}
            >
              <Box
                component="span"
                sx={{ color: slot.available ? 'inherit' : 'warning.main' }}
              >
                {individual ? `${label} · ${status(slot)}` : label}
              </Box>
              {picker(slot.name, label)}
            </Box>
          )
        })}
      {!!legacy && (
        <Box
          component="span"
          sx={{ display: 'block', color: 'text.secondary' }}
        >
          {t('voidflareAnomalyDmg', { value: legacy })}
        </Box>
      )}
    </Box>
  )
}
