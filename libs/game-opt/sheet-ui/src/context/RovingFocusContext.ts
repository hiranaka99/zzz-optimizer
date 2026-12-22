import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from 'react'

/** Lets a list of help buttons share one tab stop. Arrow keys move between them. */
export class RovingFocus {
  private active: string | undefined
  private ids: string[] = []
  private listeners = new Set<() => void>()

  get = () => this.active
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
  activate = (id: string | undefined) => {
    if (id === this.active) return
    this.active = id
    for (const listener of this.listeners) listener()
  }
  add(id: string) {
    this.ids.push(id)
    if (!this.active) this.activate(id)
    return () => {
      this.ids = this.ids.filter((other) => other !== id)
      if (this.active === id) this.activate(this.ids[0])
    }
  }
}

export const RovingFocusContext = createContext<RovingFocus | null>(null)

const noSubscription = () => () => {}

/** Props for a button in the list, or a plain tab stop outside of one. */
export function useRovingFocus(id: string | undefined) {
  const focus = useContext(RovingFocusContext)
  const active = useSyncExternalStore(
    focus?.subscribe ?? noSubscription,
    () => !focus || focus.get() === id
  )
  useEffect(() => (id ? focus?.add(id) : undefined), [focus, id])
  return {
    tabIndex: active ? 0 : -1,
    'data-roving-focus': focus ? '' : undefined,
    activate: () => focus?.activate(id),
  }
}

/** Handles the arrow keys on the element that holds the buttons. */
export function moveRovingFocus(event: React.KeyboardEvent<HTMLElement>) {
  if (!(event.target as HTMLElement).matches('[data-roving-focus]')) return
  const step = { ArrowDown: 1, ArrowUp: -1, Home: 'first', End: 'last' }[
    event.key
  ]
  if (step === undefined) return
  event.preventDefault()
  const all = [
    ...event.currentTarget.querySelectorAll<HTMLElement>('[data-roving-focus]'),
  ]
  const index = all.indexOf(event.target as HTMLElement)
  const next =
    step === 'first'
      ? all[0]
      : step === 'last'
        ? all[all.length - 1]
        : all[index + (step as number)]
  next?.focus()
}
