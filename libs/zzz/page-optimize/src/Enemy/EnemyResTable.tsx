import { CardThemed, ColorText } from '@genshin-optimizer/common/ui'
import {
  type AttributeKey,
  allAttributeKeys,
  elementalData,
} from '@genshin-optimizer/zzz/consts'
import type { EnemyStatsTag, TeamEnemyStat } from '@genshin-optimizer/zzz/db'
import { resKeys } from '@genshin-optimizer/zzz/db-ui'
import type { EnemyResKey } from '@genshin-optimizer/zzz/stats/enemies'
import { AttributeName } from '@genshin-optimizer/zzz/ui/character'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import { Box, IconButton, InputAdornment, TextField } from '@mui/material'
import { visuallyHidden } from '@mui/utils'
import { type ChangeEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'

export type EnemyResCell = {
  index: number
  value: number
}

export type EnemyResRow = {
  attribute: AttributeKey
  cells: Partial<Record<EnemyResKey, EnemyResCell>>
}

export type IndexedEnemyStat = {
  index: number
  stat: TeamEnemyStat
}

const isResKey = (q: string): q is EnemyResKey =>
  (resKeys as readonly string[]).includes(q)

/**
 * Splits `enemyStats` into per-Attribute RES rows for the compact table and
 * everything else (No-Attribute RES, non-RES debuffs, and any extra duplicate
 * rows for the same `(q, attribute)` pair so none are hidden or lost).
 */
export function partitionEnemyStats(enemyStats: readonly TeamEnemyStat[]): {
  resRows: EnemyResRow[]
  otherStats: IndexedEnemyStat[]
} {
  const byAttribute = new Map<
    AttributeKey,
    Partial<Record<EnemyResKey, EnemyResCell>>
  >()
  const otherStats: IndexedEnemyStat[] = []

  enemyStats.forEach((stat, index) => {
    const { q, attribute } = stat.tag
    if (isResKey(q) && attribute) {
      let cells = byAttribute.get(attribute)
      if (!cells) {
        cells = {}
        byAttribute.set(attribute, cells)
      }
      if (!cells[q]) {
        cells[q] = { index, value: stat.value }
        return
      }
    }
    otherStats.push({ index, stat })
  })

  const resRows: EnemyResRow[] = []
  for (const attribute of allAttributeKeys) {
    const cells = byAttribute.get(attribute)
    if (cells) resRows.push({ attribute, cells })
  }

  return { resRows, otherStats }
}

const rowIndices = (cells: Partial<Record<EnemyResKey, EnemyResCell>>) =>
  new Set(
    resKeys.flatMap((q) => {
      const cell = cells[q]
      return cell ? [cell.index] : []
    })
  )

export function EnemyResTable({
  rows,
  onSetStat,
  onRemoveRow,
}: {
  rows: readonly EnemyResRow[]
  onSetStat: (tag: EnemyStatsTag, value: number | null, index?: number) => void
  onRemoveRow: (indices: ReadonlySet<number>) => void
}) {
  const { t } = useTranslation('page_optimize')
  return (
    <CardThemed bgt="light" sx={{ borderRadius: '12px' }}>
      <Box
        component="table"
        aria-label={t('enemyResTable.label')}
        sx={{
          width: '100%',
          borderCollapse: 'collapse',
          tableLayout: 'fixed',
          '& th, & td': {
            p: 0.5,
            verticalAlign: 'middle',
          },
          '& thead th': {
            pt: 1,
            pb: 0.5,
            fontSize: '0.75rem',
            fontWeight: 600,
            color: 'text.secondary',
            borderBottom: '1px solid',
            borderColor: 'divider',
            lineHeight: 1.25,
          },
          '& tbody tr:not(:last-child) td, & tbody tr:not(:last-child) th': {
            borderBottom: '1px solid',
            borderColor: 'divider',
          },
        }}
      >
        <colgroup>
          <col style={{ width: '80px' }} />
          <col />
          <col />
          <col />
          <col style={{ width: '44px' }} />
        </colgroup>
        <thead>
          <tr>
            <Box
              component="th"
              scope="col"
              sx={{ textAlign: 'left', pl: 1.25 }}
            >
              {t('enemyResTable.attribute')}
            </Box>
            {resKeys.map((q) => (
              <Box
                component="th"
                scope="col"
                key={q}
                title={t(`enemyPicker.${q}`)}
                sx={{ textAlign: 'right', pr: 1 }}
              >
                {t(`enemyResTable.columns.${q}`)}
              </Box>
            ))}
            <Box component="th" scope="col" sx={{ p: 0 }}>
              <Box component="span" style={visuallyHidden}>
                {t('enemyResTable.actions')}
              </Box>
            </Box>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ attribute, cells }) => (
            <tr key={attribute}>
              <Box
                component="th"
                scope="row"
                sx={{
                  textAlign: 'left',
                  pl: 1.25,
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                }}
              >
                <ColorText color={attribute}>
                  <AttributeName attribute={attribute} />
                </ColorText>
              </Box>
              {resKeys.map((q) => {
                const cell = cells[q]
                return (
                  <td key={q}>
                    <ResCellInput
                      value={cell?.value}
                      ariaLabel={t('enemyResTable.cellLabel', {
                        attribute: elementalData[attribute],
                        stat: t(`enemyPicker.${q}`),
                      })}
                      onChange={(value) =>
                        onSetStat(
                          { q, attribute },
                          value,
                          cell ? cell.index : undefined
                        )
                      }
                    />
                  </td>
                )
              })}
              <Box component="td" sx={{ textAlign: 'center', p: 0 }}>
                <IconButton
                  aria-label={t('enemyResTable.removeRow', {
                    attribute: elementalData[attribute],
                  })}
                  onClick={() => onRemoveRow(rowIndices(cells))}
                  size="small"
                  sx={{
                    width: { xs: 44, sm: 36 },
                    height: { xs: 44, sm: 36 },
                  }}
                >
                  <DeleteForeverIcon fontSize="small" />
                </IconButton>
              </Box>
            </tr>
          ))}
        </tbody>
      </Box>
    </CardThemed>
  )
}

function ResCellInput({
  value: valueProp,
  onChange,
  ariaLabel,
}: {
  value: number | undefined
  onChange: (value: number | null) => void
  ariaLabel: string
}) {
  const propText = valueProp === undefined ? '' : valueProp.toString()
  const [text, setText] = useState(propText)
  const [prevProp, setPrevProp] = useState(valueProp)
  if (!Object.is(prevProp, valueProp)) {
    setPrevProp(valueProp)
    setText(propText)
  }

  const commit = () => {
    const trimmed = text.trim()
    if (trimmed === '') {
      if (valueProp !== undefined) {
        // Reset before notifying so a refused write or a promoted identical
        // duplicate stays synced with the stored value.
        setText(propText)
        onChange(null)
      } else {
        setText('')
      }
      return
    }
    const num = Number(trimmed.replace(',', '.'))
    if (!Number.isFinite(num)) {
      setText(propText)
      return
    }
    const normalized = Object.is(num, -0) ? 0 : num
    if (valueProp === undefined && normalized === 0) {
      setText('')
      return
    }
    if (normalized !== valueProp) {
      setText(propText)
      onChange(normalized)
    } else {
      setText(normalized.toString())
    }
  }

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const val = event.target.value
    if (val.match(/[^0-9.,-]/)) return event.preventDefault()
    setText(val)
  }

  return (
    <TextField
      value={text}
      onChange={handleChange}
      onBlur={commit}
      onFocus={(event) => event.target.select()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
        else if (e.key === 'Escape') setText(propText)
      }}
      placeholder="0"
      size="small"
      fullWidth
      slotProps={{
        htmlInput: {
          'aria-label': ariaLabel,
          sx: {
            textAlign: 'right',
            fontVariantNumeric: 'tabular-nums',
            pl: 0.75,
            pr: 0.25,
            py: { xs: 1.25, sm: 0.625 },
            minWidth: 0,
            fontSize: '0.875rem',
          },
        },
        input: {
          sx: {
            pr: 0.75,
            borderRadius: '12px',
          },
          endAdornment: (
            <InputAdornment
              position="end"
              sx={{
                ml: 0.25,
                '& .MuiTypography-root': {
                  fontSize: '0.8125rem',
                  color: 'text.secondary',
                },
              }}
            >
              %
            </InputAdornment>
          ),
        },
      }}
    />
  )
}
