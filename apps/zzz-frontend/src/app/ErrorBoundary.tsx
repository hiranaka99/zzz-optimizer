import { isDialogOpen, reloadTimeout } from '@genshin-optimizer/zzz/util'
import { Component, type ReactNode } from 'react'

type Props = {
  children: ReactNode
  fallback: (error: unknown) => ReactNode
  /** A change in any of these clears the error. Keep the length constant. */
  resetKeys?: unknown[]
  /** Returns whether it requested a reload, which `pending` then waits for. */
  recover?: (error: unknown, dialogOpen: boolean) => boolean
  pending?: ReactNode
}
// Anything can be thrown, even undefined, so wrap it.
type State = {
  failure?: { error: unknown; dialogOpen: boolean }
  /** Whether to show the fallback. Set once `recover` has had its say. */
  settled?: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = {}
  private timer: number | undefined

  static getDerivedStateFromError(error: unknown): State {
    // React removes the failed page, with its dialogs, before componentDidCatch.
    return { failure: { error, dialogOpen: isDialogOpen() }, settled: false }
  }

  override componentDidCatch(error: unknown) {
    clearTimeout(this.timer)
    const settle = () => this.setState({ settled: true })
    if (this.props.recover?.(error, !!this.state.failure?.dialogOpen))
      this.timer = window.setTimeout(settle, reloadTimeout)
    else settle()
  }

  override componentDidUpdate(prevProps: Props, prevState: State) {
    // An error caught in the same update as the change belongs to the new page.
    if (!this.state.failure || !prevState.failure) return
    const { resetKeys } = this.props
    if (resetKeys?.some((key, i) => key !== prevProps.resetKeys?.[i]))
      this.setState({ failure: undefined })
  }

  override componentWillUnmount() {
    clearTimeout(this.timer)
  }

  override render() {
    const { failure, settled } = this.state
    if (!failure) return this.props.children
    return settled ? this.props.fallback(failure.error) : this.props.pending
  }
}
