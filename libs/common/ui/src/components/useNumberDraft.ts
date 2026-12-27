import { useState } from 'react'

export function useNumberDraft(
  value: number,
  onChange: (value: number) => void,
  { float, min, max }: { float: boolean; min?: number; max?: number }
) {
  const [draft, setDraft] = useState(String(value))
  // A mount effect can overwrite the first edit before the field blurs (#447).
  const [previous, setPrevious] = useState(value)
  if (!Object.is(previous, value)) {
    setPrevious(value)
    setDraft(String(value))
  }

  function commit() {
    if (draft === String(value)) return
    let next = float
      ? Number.parseFloat(draft.replace(',', '.'))
      : Number.parseInt(draft)
    if (Number.isNaN(next)) next = 0
    if (min !== undefined && next < min) next = min
    else if (max !== undefined && next > max) next = max
    setDraft(String(next))
    if (next !== value) onChange(next)
  }

  return { draft, setDraft, commit }
}
