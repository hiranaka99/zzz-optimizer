import { Button, LinearProgress, Stack, Typography } from '@mui/material'
import { type ReactNode, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'

const pageSize = 20

/** How far the work is, and the ranked rows so far. */
export function UpgradeResults<Item>({
  status,
  progress,
  progressText,
  items,
  children,
}: {
  /** Announced, so it should only change when the work starts or ends. */
  status: ReactNode
  /** From 0 to 1 while there is work left */
  progress: number | undefined
  /** The same in words, which isn't announced at each change */
  progressText?: ReactNode
  items: readonly Item[]
  /** Renders an item as a list item that can take focus, with a key. */
  children: (item: Item) => ReactNode
}) {
  const { t } = useTranslation('upgrades')
  const progressId = useId()
  const [limit, setLimit] = useState(pageSize)
  const list = useRef<HTMLUListElement>(null)
  return (
    <>
      <Typography role="status" sx={{ fontWeight: 700 }}>
        {status}
      </Typography>
      {progress !== undefined && (
        <div>
          <LinearProgress
            aria-label={t('progress')}
            aria-describedby={progressText ? progressId : undefined}
            variant="determinate"
            value={progress * 100}
            sx={{ height: 8, borderRadius: '4px' }}
          />
          {progressText && (
            <Typography
              id={progressId}
              variant="body2"
              color="text.secondary"
              sx={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {progressText}
            </Typography>
          )}
        </div>
      )}
      {!!items.length && (
        <Stack
          ref={list}
          component="ul"
          aria-label={t('list')}
          spacing={0.5}
          sx={{ m: 0, p: 0, container: 'upgrades / inline-size' }}
        >
          {items.slice(0, limit).map(children)}
        </Stack>
      )}
      {items.length > limit && (
        <Button
          variant="outlined"
          color="inherit"
          sx={{ minHeight: 44, alignSelf: 'flex-start' }}
          onClick={() => {
            flushSync(() => setLimit(limit + pageSize))
            // The button can go away. Continue at the first new row.
            const row = list.current?.children[limit]
            if (row instanceof HTMLElement) row.focus()
          }}
        >
          {t('showMore', { count: Math.min(pageSize, items.length - limit) })}
        </Button>
      )}
    </>
  )
}
