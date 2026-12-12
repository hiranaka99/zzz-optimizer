import type { MouseEvent } from 'react'

function highlightKey(stat: string) {
  return stat.endsWith('_dmg_') ? stat : stat.replace(/_$/, '')
}

function updateHighlight(scope: HTMLElement, target: EventTarget | null) {
  const row = target instanceof Element ? target.closest('[data-stat]') : null
  const stat = row && scope.contains(row) ? row.getAttribute('data-stat') : ''
  const key = stat ? highlightKey(stat) : ''
  if (scope.dataset['statHighlight'] !== key)
    scope.dataset['statHighlight'] = key
}

/** Delegate pointer transitions to the board (or the editor's portal root). */
export const statHighlightScope = {
  'data-stat-highlight': '',
  onMouseOver: (event: MouseEvent<HTMLElement>) =>
    updateHighlight(event.currentTarget, event.target),
  onMouseOut: (event: MouseEvent<HTMLElement>) =>
    updateHighlight(event.currentTarget, event.relatedTarget),
}

export function statHighlightSx(stat: string) {
  return {
    [`[data-stat-highlight="${highlightKey(stat)}"] &`]: {
      '--stat-highlight': 'rgba(200,200,200,0.2)',
    },
  }
}

export const statOverlaySx = {
  backgroundColor: 'var(--stat-highlight, rgba(200,200,200,0))',
  transition: 'background-color 0.3s ease-in-out',
  pointerEvents: 'none',
} as const
