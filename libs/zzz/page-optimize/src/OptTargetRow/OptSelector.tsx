import { DropdownButton } from '@genshin-optimizer/common/ui'
import {
  useCharacterContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { sameFormula } from '@genshin-optimizer/zzz/formula'
import {
  OptFormulaSections,
  OptTargetDebugHelp,
  OptTargetSelectedLabel,
  OrdinaryLuminizeStatus,
  refFromJoinedRow,
  useCharCatalogRows,
  useOptCategoryCollapse,
  useResolvedOptTarget,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import { Box } from '@mui/material'
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { OptTargetFieldMenuItem } from './OptTargetFieldMenuItem'

export function OptSelector({ ref }: { ref?: Ref<HTMLButtonElement> }) {
  const character = useCharacterContext()
  const characterKey = character?.key
  const { database } = useDatabaseContext()
  const calc = useZzzCalcContext()
  const { t } = useTranslation('page_optimize')
  const { ref: currentRef, tag, calcRead } = useResolvedOptTarget()
  const { statRows, categorySections, otherRows } = useCharCatalogRows(
    characterKey,
    calc
  )
  const collapse = useOptCategoryCollapse()

  return (
    <DropdownButton
      ref={ref}
      color={tag ? 'success' : 'warning'}
      title={
        currentRef ? (
          <Box
            sx={{
              display: 'flex',
              gap: 0.75,
              alignItems: 'center',
              minWidth: 0,
              overflow: 'hidden',
              textWrap: 'nowrap',
            }}
          >
            <strong>{t(tag ? 'target' : 'unavailableTarget')}</strong>
            <OptTargetSelectedLabel formulaRef={currentRef} inline />
            {tag && <OptTargetDebugHelp tag={tag} calcRead={calcRead} />}
          </Box>
        ) : (
          t('selectTarget')
        )
      }
      variant={tag ? 'outlined' : undefined}
      sx={{
        height: '100%',
        minWidth: 0,
        maxWidth: '100%',
        width: '100%',
        justifyContent: 'flex-start',
      }}
    >
      {characterKey === 'Remielle' && (
        <Box
          sx={{ px: 2, py: 1, typography: 'body2' }}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <OrdinaryLuminizeStatus />
        </Box>
      )}
      {characterKey && (
        <OptFormulaSections
          statRows={statRows}
          otherRows={otherRows}
          categorySections={categorySections}
          collapse={collapse}
          renderRow={(row) => {
            const formulaRef = refFromJoinedRow(row)
            if (!formulaRef) return null
            return (
              <OptTargetFieldMenuItem
                key={`${formulaRef.sheet}:${formulaRef.name}`}
                formulaRef={formulaRef}
                selected={sameFormula(currentRef, formulaRef)}
                onSelect={() =>
                  database.teams.setFrame0(characterKey, { ref: formulaRef })
                }
              />
            )
          }}
        />
      )}
    </DropdownButton>
  )
}
