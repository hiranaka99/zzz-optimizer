import {
  ConditionalValuesContext,
  SetConditionalContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import {
  type Calculator,
  isMember,
  legacyVoidflareDmg,
  member0,
  member1,
  member2,
  ordinarySlots,
  remielleStoredCount,
  voidflareSources,
} from '@genshin-optimizer/zzz/formula'
import type * as Remielle from '@genshin-optimizer/zzz/formula/meta/char/Remielle'
import { Box, Select } from '@mui/material'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import {
  useResolvedOptTarget,
  useSetupOwnerCalc,
  useZzzCalcContext,
} from '../hooks'
import { luminizeKind } from '../hooks/useDynamicAttribute'

const sheet = 'Remielle'
const name = 'voidflareContributor' satisfies keyof typeof Remielle.conditionals

export function ordinaryStore(calc: Calculator) {
  const members = new Set(
    [member0, member1, member2].map((member) =>
      String(calc.compute(member.char.key).val)
    )
  )
  const options = voidflareSources([...members].filter(isMember))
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
  const set = useContext(SetConditionalContext)
  const conditions = useContext(ConditionalValuesContext)
  const selected = (key: string) =>
    conditions.find(
      (c) => c.sheet === sheet && c.src === sheet && c.condKey === key
    )?.condValue ?? 0
  if (!calc) return null
  const { options, slots } = ordinaryStore(calc)
  const agentName = (key: string) =>
    t(`charNames_gen:${key}`, { defaultValue: key })
  const missingName = (id: number) => {
    const removed = voidflareSources(allCharacterKeys).find(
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
    return (
      <Select
        native
        size="small"
        inputProps={{ 'aria-label': label }}
        value={value}
        onChange={(event) =>
          set(sheet, key, sheet, null, Number(event.target.value))
        }
      >
        <option value={0}>
          {t(key === name ? 'voidflareAuto' : 'voidflareDefault')}
        </option>
        {!!value && !options.some((option) => option.id === value) && (
          <option value={value} disabled>
            {missingName(value)}
          </option>
        )}
        {options.map(({ key, id }) => (
          <option key={key} value={id}>
            {agentName(key)}
          </option>
        ))}
      </Select>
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
