import { DropdownButton } from '@genshin-optimizer/common/ui'
import { range } from '@genshin-optimizer/common/util'
import { MenuItem } from '@mui/material'
import { useTranslation } from 'react-i18next'

export function defaultWorkerCount() {
  const cores = navigator.hardwareConcurrency
  // Keep a core free for the UI and avoid excessive copies of the search data.
  return cores ? Math.min(8, Math.max(1, cores - 1)) : 2
}

export function WorkerSelector({
  numWorkers,
  setNumWorkers,
}: {
  numWorkers: number
  setNumWorkers: (w: number) => void
}) {
  const { t } = useTranslation('page_optimize')
  const maxWorkers = navigator.hardwareConcurrency || 8
  return (
    <DropdownButton title={t('worker', { count: numWorkers })}>
      <MenuItem disabled>Scales with available CPU cores.</MenuItem>
      {range(1, maxWorkers).map((n) => (
        <MenuItem key={n} onClick={() => setNumWorkers(n)}>
          {t('worker', { count: n })}
        </MenuItem>
      ))}
    </DropdownButton>
  )
}
