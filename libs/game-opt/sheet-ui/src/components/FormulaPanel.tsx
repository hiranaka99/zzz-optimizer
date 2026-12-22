import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { BaseRead } from '@genshin-optimizer/pando/engine'
import CloseIcon from '@mui/icons-material/Close'
import type { Theme } from '@mui/material'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Tab,
  Tabs,
  Typography,
} from '@mui/material'
import type { Ref } from 'react'
import { useContext, useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CompareCalcContext, FormulaTextCacheContext } from '../context'
import { FormulaDetails, type FormulaResult } from './FormulaDetails'

// The tooltip's own colours, so the formula reads the same in both.
const paperStyle = {
  m: { xs: 1, sm: 4 },
  width: { xs: 'calc(100% - 16px)', sm: 'calc(100% - 64px)' },
  maxHeight: { xs: 'calc(100% - 16px)', sm: 'calc(100% - 64px)' },
  color: 'common.white',
  backgroundColor: 'common.black',
  backgroundImage: 'none',
  border: (theme: Theme) => `1px solid ${theme.palette.divider}`,
}

const tabStyle = { minHeight: 48, textTransform: 'none' }

/**
 * The formula of a value, in a dialog that stays open. While builds are being
 * compared, it switches between the formulas of the value in both.
 */
export function FormulaPanel({
  ref,
  open,
  onClose,
  onExited,
  onDebug,
  computed,
  fieldRead,
}: {
  ref?: Ref<HTMLDivElement>
  open: boolean
  onClose: () => void
  onExited: () => void
  /** Opens the debug view on top of the panel, where that view is available. */
  onDebug?: () => void
  computed: FormulaResult
  /** The read behind `computed`, to work it out for the other build */
  fieldRead: BaseRead
}) {
  const { t } = useTranslation('ui')
  const titleId = useId()
  const contentId = useId()
  const calc = useContext(CalcContext)
  const formulaTextCache = useContext(FormulaTextCacheContext)
  const tag = useContext(TagContext)
  const compare = useContext(CompareCalcContext)
  const [tab, setTab] = useState<'current' | 'other'>('current')
  const other = useMemo(
    () =>
      compare && tab === 'other'
        ? {
            calc: compare.calc,
            computed: compare.calc.withTag(tag).compute(fieldRead),
            // The cache in context holds formulas of the other calculator.
            formulaTextCache: new Map(),
          }
        : undefined,
    [compare, tab, tag, fieldRead]
  )
  const shown = other ?? { calc, computed, formulaTextCache }
  const missing = other && !compare!.has(fieldRead.tag)
  return (
    <Dialog
      ref={ref}
      open={open}
      onClose={onClose}
      // React bubbles clicks to the row that rendered this dialog.
      onClick={(e) => e.stopPropagation()}
      aria-labelledby={titleId}
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { sx: paperStyle }, transition: { onExited } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', pr: 1 }}>
        <DialogTitle id={titleId} sx={{ flexGrow: 1 }}>
          {t('formulaDetails')}
        </DialogTitle>
        <IconButton
          aria-label={t('close')}
          color="inherit"
          onClick={onClose}
          sx={{ width: 44, height: 44 }}
        >
          <CloseIcon />
        </IconButton>
      </Box>
      {compare && (
        <Tabs
          value={tab}
          onChange={(_, tab) => setTab(tab)}
          variant="fullWidth"
          textColor="inherit"
          aria-label={t('compareBuilds')}
        >
          {(['current', 'other'] as const).map((value) => (
            <Tab
              key={value}
              value={value}
              label={value === 'other' ? compare.name : compare.currentName}
              id={`${contentId}-${value}`}
              aria-controls={contentId}
              sx={tabStyle}
            />
          ))}
        </Tabs>
      )}
      <DialogContent
        dividers
        sx={{ overflowWrap: 'anywhere' }}
        {...(compare && {
          id: contentId,
          role: 'tabpanel',
          tabIndex: 0,
          'aria-labelledby': `${contentId}-${tab}`,
        })}
      >
        {/* Both builds share these elements, so a row opened in one stays open
            in the other. */}
        <CalcContext.Provider value={shown.calc}>
          <FormulaTextCacheContext.Provider value={shown.formulaTextCache}>
            {missing ? (
              <Typography>{t('notInBuild')}</Typography>
            ) : (
              <FormulaDetails computed={shown.computed} expandable />
            )}
          </FormulaTextCacheContext.Provider>
        </CalcContext.Provider>
      </DialogContent>
      {onDebug && (
        <DialogActions>
          <Button variant="text" color="inherit" onClick={onDebug}>
            {t('openDebugView')}
          </Button>
        </DialogActions>
      )}
    </Dialog>
  )
}
