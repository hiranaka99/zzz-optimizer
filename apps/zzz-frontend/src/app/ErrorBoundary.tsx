import { Component, type ReactNode } from 'react'

type Props = {
  children: ReactNode
  fallback: (error: unknown) => ReactNode
  /** A change in any of these clears the error. Keep the length constant. */
  resetKeys?: unknown[]
  onError?: (error: unknown) => void
}
// Anything can be thrown, even undefined, so wrap it.
type State = { failure?: { error: unknown } | undefined }

export class ErrorBoundary extends Component<Props, State> {
  override state: State = {}

  static getDerivedStateFromError(error: unknown): State {
    return { failure: { error } }
  }

  override componentDidCatch(error: unknown) {
    this.props.onError?.(error)
  }

  override componentDidUpdate(prevProps: Props, prevState: State) {
    // An error caught in the same update as the change belongs to the new page.
    if (!this.state.failure || !prevState.failure) return
    const { resetKeys } = this.props
    if (resetKeys?.some((key, i) => key !== prevProps.resetKeys?.[i]))
      this.setState({ failure: undefined })
  }

  override render() {
    const { failure } = this.state
    return failure ? this.props.fallback(failure.error) : this.props.children
  }
}
