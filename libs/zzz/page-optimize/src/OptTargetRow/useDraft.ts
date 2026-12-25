import type { ChangeEvent, KeyboardEvent } from 'react'
import { useState } from 'react'

/**
 * The props of a text field that saves on Enter or when it is left.
 * @param saved What it shows until the player edits it, or once it changes
 * @param correct Corrects what the player typed. If it returns nothing, the
 * saved text comes back.
 * @param onSave Gets the corrected text if it isn't the saved one
 */
export function useDraft(
  saved: string,
  correct: (text: string) => string | undefined,
  onSave: (text: string) => void
) {
  const [value, setValue] = useState(saved)
  const [shown, setShown] = useState(saved)
  if (shown !== saved) {
    setShown(saved)
    setValue(saved)
  }
  function save() {
    const next = correct(value) ?? saved
    setValue(next)
    if (next !== saved) onSave(next)
  }
  return {
    value,
    onChange: ({ target }: ChangeEvent<HTMLInputElement>) =>
      setValue(target.value),
    onBlur: save,
    onKeyDown: ({ key }: KeyboardEvent) => {
      if (key === 'Enter') save()
    },
  }
}
