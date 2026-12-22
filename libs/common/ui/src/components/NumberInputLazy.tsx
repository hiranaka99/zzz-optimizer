import type { TextFieldProps } from '@mui/material'
import { TextField } from '@mui/material'
import type { ChangeEvent, FocusEvent } from 'react'
import { useState } from 'react'

/**
 * A textfield for numeric inputs that only triggers `onChange` when it is blurred (unfocused) or if not multi-line, the enter key.
 * Allows parsing of numbers as both intergers and float, respects `slotProps.htmlInput` `min` and `max`.
 */
export function NumberInputLazy({
  value: valueProp,
  onChange,
  float = false,
  slotProps,
  ...props
}: {
  value: number
  float?: boolean
  onChange: (value: number) => void
} & Omit<TextFieldProps, 'value' | 'onChange' | 'onBlur' | 'onKeyDown'>) {
  const [value, setValue] = useState(valueProp?.toString())
  const htmlInput =
    slotProps?.htmlInput && typeof slotProps.htmlInput !== 'function'
      ? slotProps.htmlInput
      : undefined
  const { min, max } = (htmlInput ?? {}) as { min?: number; max?: number }
  // Follow the prop while rendering. An effect would also run after mounting,
  // when it can overwrite an edit made as soon as the field appears (#447).
  const [prevProp, setPrevProp] = useState(valueProp)
  if (!Object.is(prevProp, valueProp)) {
    setPrevProp(valueProp)
    setValue(valueProp?.toString())
  }

  const saveValue = () => {
    if (value === valueProp?.toString()) return
    const normalizedValue = float ? value.replace(',', '.') : value
    let num = float
      ? Number.parseFloat(normalizedValue)
      : Number.parseInt(normalizedValue)
    if (Number.isNaN(num)) num = 0
    if (min !== undefined && num < min) num = min
    else if (max !== undefined && num > max) num = max
    setValue(num.toString())
    if (num !== valueProp) onChange(num)
  }

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const val = event.target.value

    if (val.match(float ? /[^0-9.,-]/ : /[^0-9-]/)) {
      return event.preventDefault()
    }

    setValue(val)
  }

  const onFocus = (
    event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    event.target.select()
  }

  return (
    <TextField
      value={value?.toString()}
      onChange={handleChange}
      onBlur={saveValue}
      onFocus={onFocus}
      onKeyDown={(e) => e.key === 'Enter' && !props.multiline && saveValue()}
      {...props}
      slotProps={{
        ...slotProps,
        htmlInput: {
          inputMode: 'numeric',
          ...htmlInput,
        },
      }}
    />
  )
}
