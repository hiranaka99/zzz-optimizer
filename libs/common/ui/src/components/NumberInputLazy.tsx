import type { TextFieldProps } from '@mui/material'
import { TextField } from '@mui/material'
import { useNumberDraft } from './useNumberDraft'

export function NumberInputLazy({
  value,
  onChange,
  float = false,
  slotProps,
  ...props
}: {
  value: number
  float?: boolean
  onChange: (value: number) => void
} & Omit<TextFieldProps, 'value' | 'onChange' | 'onBlur' | 'onKeyDown'>) {
  const htmlInput =
    slotProps?.htmlInput && typeof slotProps.htmlInput !== 'function'
      ? slotProps.htmlInput
      : undefined
  const { min, max } = (htmlInput ?? {}) as { min?: number; max?: number }
  const { draft, setDraft, commit } = useNumberDraft(value, onChange, {
    float,
    min,
    max,
  })

  return (
    <TextField
      value={draft}
      onChange={(event) => {
        const text = event.target.value
        if ((float ? /[^0-9.,-]/ : /[^0-9-]/).test(text))
          return event.preventDefault()
        setDraft(text)
      }}
      onBlur={commit}
      onFocus={(event) => event.target.select()}
      onKeyDown={(e) => e.key === 'Enter' && !props.multiline && commit()}
      {...props}
      slotProps={{
        ...slotProps,
        htmlInput: {
          inputMode: float ? 'decimal' : 'numeric',
          ...htmlInput,
        },
      }}
    />
  )
}
