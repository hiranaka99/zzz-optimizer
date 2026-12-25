import { Component, type ReactNode } from 'react'

type Props = {
  /** Instead of the content once it failed. Another `key` tries again. */
  fallback: ReactNode
  children: ReactNode
}

/** Keeps content that can't load from taking the page down with it. */
export class LoadBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
