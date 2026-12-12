import { range } from '@genshin-optimizer/common/util'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { Button, MenuItem, Select } from '@mui/material'
import { useState } from 'react'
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
  const [expanded, setExpanded] = useState(false)
  const maxWorkers = navigator.hardwareConcurrency || 8
  return (
    <>
      <Button
        variant="text"
        color="inherit"
        aria-expanded={expanded}
        endIcon={expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        onClick={() => setExpanded(!expanded)}
        sx={{ minHeight: 44 }}
      >
        {t('advancedSettings')}
      </Button>
      {expanded && (
        <Select
          size="small"
          inputProps={{ 'aria-label': t('workers') }}
          MenuProps={{ slotProps: { list: { 'aria-label': t('workers') } } }}
          value={numWorkers}
          onChange={(event) => setNumWorkers(Number(event.target.value))}
        >
          {range(1, maxWorkers).map((n) => (
            <MenuItem key={n} value={n}>
              {t('worker', { count: n })}
            </MenuItem>
          ))}
        </Select>
      )}
    </>
  )
}
