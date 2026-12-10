import { useCharacterContext } from '@genshin-optimizer/zzz/db-ui'
import type { IncompleteCharSheet } from '@genshin-optimizer/zzz/formula-ui'
import {
  CharMechanicsGroupedDisplay,
  incompleteCharSheets,
  incompleteSheetIssueUrl,
  incompleteSheetLabel,
} from '@genshin-optimizer/zzz/formula-ui'
import { Alert, AlertTitle, Link, Stack } from '@mui/material'
import { Fragment } from 'react'

export function CharSheetSection() {
  const { key: characterKey } = useCharacterContext()!
  const incomplete = incompleteCharSheets[characterKey]
  return (
    <Stack spacing={1}>
      {incomplete && <IncompleteSheetAlert incomplete={incomplete} />}
      <CharMechanicsGroupedDisplay charKey={characterKey} />
    </Stack>
  )
}

// TODO: translation
function IncompleteSheetAlert({
  incomplete: { note, issues },
}: {
  incomplete: IncompleteCharSheet
}) {
  return (
    <Alert severity="warning">
      <AlertTitle>{incompleteSheetLabel}</AlertTitle>
      {note}{' '}
      {issues.length ? (
        <>
          Tracked in{' '}
          {issues.map((issue, index) => (
            <Fragment key={issue}>
              {index > 0 && ', '}
              <Link
                href={incompleteSheetIssueUrl(issue)}
                target="_blank"
                rel="noreferrer"
              >
                #{issue}
              </Link>
            </Fragment>
          ))}
          .
        </>
      ) : (
        'No GitHub issue yet.'
      )}
    </Alert>
  )
}
