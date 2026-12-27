import {
  CardThemed,
  DropdownButton,
  NumberInputLazy,
} from '@genshin-optimizer/common/ui'
import { getUnitStr } from '@genshin-optimizer/common/util'
import { statKeyTextMap } from '@genshin-optimizer/zzz/consts'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import {
  CardContent,
  IconButton,
  InputAdornment,
  MenuItem,
} from '@mui/material'
import type { ReactNode } from 'react'

export function AddStatDropdown<T extends string>({
  title,
  keys,
  onSelect,
  children,
}: {
  title: string
  keys: readonly T[]
  onSelect: (key: T) => void
  children: (key: T) => ReactNode
}) {
  return (
    <DropdownButton
      variant="outlined"
      color="inherit"
      sx={{ alignSelf: 'flex-start', minHeight: { xs: 44, sm: 36 } }}
      title={title}
    >
      {() =>
        keys.map((key) => (
          <MenuItem key={key} onClick={() => onSelect(key)}>
            {children(key)}
          </MenuItem>
        ))
      }
    </DropdownButton>
  )
}

// Count equal stats separately so changing a qualifier doesn't remount the input.
export function createStatRowKey() {
  const counts = new Map<string, number>()
  return (stat: string) => {
    const occurrence = counts.get(stat) ?? 0
    counts.set(stat, occurrence + 1)
    return `${stat}:${occurrence}`
  }
}

export function StatEditorRow({
  children,
  disabled,
  stat,
  value,
  onChange,
  deleteLabel,
  onDelete,
}: {
  children: ReactNode
  disabled?: boolean
  stat: string
  value: number
  onChange: (value: number) => void
  deleteLabel: string
  onDelete: () => void
}) {
  const unit = getUnitStr(stat)
  return (
    <CardThemed bgt="light" sx={{ opacity: disabled ? 0.4 : undefined }}>
      <CardContent
        sx={{
          display: 'flex',
          gap: 1,
          justifyContent: 'space-around',
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        {children}
        <NumberInputLazy
          float
          value={value}
          sx={{ flexBasis: 150, flexGrow: 1, height: '100%' }}
          onChange={onChange}
          placeholder="Stat Value"
          size="small"
          slotProps={{
            htmlInput: {
              'aria-label': (statKeyTextMap[stat] ?? stat) + unit,
              sx: { textAlign: 'right' },
            },
            input: {
              endAdornment: (
                <InputAdornment position="end" sx={{ ml: 0 }}>
                  {unit}
                  <IconButton
                    aria-label={deleteLabel}
                    onClick={onDelete}
                    edge="end"
                  >
                    <DeleteForeverIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />
      </CardContent>
    </CardThemed>
  )
}
