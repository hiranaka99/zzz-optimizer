import {
  BootstrapTooltip,
  type CardBackgroundColor,
  ColorText,
} from '@genshin-optimizer/common/ui'
import {
  getUnitStr,
  type Unit,
  valueString,
} from '@genshin-optimizer/common/util'
import type { Read, Tag } from '@genshin-optimizer/game-opt/engine'
import {
  CalcContext,
  TagContext,
  useSetDebugTarget,
} from '@genshin-optimizer/game-opt/formula-ui'
import type { BaseRead } from '@genshin-optimizer/pando/engine'
import { read } from '@genshin-optimizer/pando/engine'
import HelpIcon from '@mui/icons-material/Help'
import type { ListProps, PaletteColor, SxProps, Theme } from '@mui/material'
import { Box, List, ListItem, styled, Typography } from '@mui/material'
import { memo, useContext, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CompareCalcContext,
  moveRovingFocus,
  RovingFocus,
  RovingFocusContext,
  TagRowIdContext,
  useRovingFocus,
} from '../context'
import type { Field, MultiTagField, TagField, TextField } from '../types'
import { isMultiTagField } from '../types'
import { FormulaDetails, type FormulaResult } from './FormulaDetails'
import { FormulaPanel } from './FormulaPanel'

const fieldRow = {
  width: '100%',
  display: 'flex',
  justifyContent: 'space-between',
  gap: 1,
  py: 0.25,
} as const
const multiRow = { ...fieldRow, alignItems: 'center' }
const stackedRow = { ...fieldRow, alignItems: 'flex-start' }
const fieldTitle = {
  display: 'flex',
  gap: 1,
  alignItems: 'center',
  marginRight: 'auto',
}
const valueGroup = {
  display: 'flex',
  gap: 0.5,
  alignItems: 'center',
  justifyContent: 'flex-end',
}
const fieldValue = { ...valueGroup, flexWrap: 'wrap' }
const multiValues = { ...fieldValue, flexDirection: 'row', gap: 1 }
const stackedValues = {
  ...valueGroup,
  flexDirection: 'column',
  gap: 0.25,
  alignItems: 'flex-end',
  flexWrap: 'nowrap',
}
const labelStyle = { color: 'text.secondary' }
const changeStyle = { ml: 0.5 }

function rowStyles(
  base: typeof fieldRow,
  custom?: SxProps<Theme>
): SxProps<Theme> {
  return custom ? [base, ...(Array.isArray(custom) ? custom : [custom])] : base
}

/**
 * The change to show next to a value: points for a percentage, or the relative
 * change for a flat value. CRIT Rate from 10% to 29% is +19 points, not +190%.
 */
export function valueChange(
  value: number,
  base: number | undefined,
  unit: Unit
): number | undefined {
  if (base === undefined || (unit !== '%' && base === 0)) return undefined
  const change = unit === '%' ? value - base : (value - base) / base
  // Leave out what would read as 0.0
  return Math.round(change * 1000) === 0 ? undefined : change
}

export function CompareValueDisplay({
  calcValue,
  compareCalcValue,
  unit,
  toFixed,
}: {
  calcValue: number
  compareCalcValue: number | undefined
  unit: Unit
  toFixed?: number
}) {
  const { t } = useTranslation('ui')
  const change = valueChange(calcValue, compareCalcValue, unit)

  return (
    <>
      <span>{valueString(calcValue, unit, toFixed)}</span>
      {!!change && (
        <BootstrapTooltip
          title={
            <Typography>
              Compare to{' '}
              <strong>{valueString(compareCalcValue!, unit, toFixed)}</strong>
            </Typography>
          }
        >
          <ColorText color={change > 0 ? 'success' : 'error'} sx={changeStyle}>
            {change > 0 ? '+' : ''}
            {unit === '%'
              ? t('points', { value: (change * 100).toFixed(1) })
              : valueString(change, '%', 1)}
          </ColorText>
        </BootstrapTooltip>
      )}
    </>
  )
}

function useCompareCalcValue(
  fieldRead: Read | BaseRead,
  contextTag: Tag
): number | undefined {
  const compareCalc = useContext(CompareCalcContext)?.calc
  return useMemo(() => {
    if (!compareCalc) return undefined
    return compareCalc.withTag(contextTag).compute(fieldRead).val
  }, [compareCalc, contextTag, fieldRead])
}

export function FieldsDisplay({
  fields,
  bgt = 'normal',
}: {
  fields: Field[]
  bgt?: CardBackgroundColor
}) {
  return (
    <FieldDisplayList sx={{ m: 0 }} bgt={bgt}>
      {fields.map((field, i) => (
        <FieldDisplay key={i} field={field} />
      ))}
    </FieldDisplayList>
  )
}

function FieldDisplay({ field }: { field: Field }) {
  if ('fieldValue' in field) return <TextFieldDisplay field={field} />
  if (isMultiTagField(field)) return <MultiTagFieldDisplay field={field} />
  return <TagFieldDisplay field={field} />
}

function TextFieldDisplay({ field }: { field: TextField }) {
  const { title, subtitle, variant, toFixed, fieldValue, unit } = field
  const titleEle = <span>{title}</span>
  const subtitleEle = subtitle && <span> {subtitle}</span>
  return (
    <Box component={ListItem} sx={fieldRow}>
      <Typography component="div" color={variant}>
        {titleEle}
        {subtitleEle}
      </Typography>
      <Typography component="div">
        {typeof fieldValue === 'number' && toFixed !== undefined
          ? fieldValue.toFixed(toFixed)
          : fieldValue}
        {unit}
      </Typography>
    </Box>
  )
}

export function MultiTagFieldDisplay({
  field,
  showZero = process.env['NODE_ENV'] === 'development',
  rowSx,
  'data-stat': stat,
  getRead,
}: {
  field: MultiTagField
  showZero?: boolean
  rowSx?: SxProps<Theme>
  'data-stat'?: string
  /** Resolve a listing `Read` instead of `read(fieldRef)`. */
  getRead?: (tag: Tag) => Read | BaseRead
}) {
  const calc = useContext(CalcContext)
  const compareCalc = useContext(CompareCalcContext)?.calc
  const contextTag = useContext(TagContext)
  const getRowId = useContext(TagRowIdContext)
  const { icon, title, subtitle, fieldRefs } = field
  const titleId = useId()

  const taggedCalc = useMemo(
    () => (calc ? calc.withTag(contextTag) : undefined),
    [calc, contextTag]
  )
  const taggedCompareCalc = useMemo(
    () => (compareCalc ? compareCalc.withTag(contextTag) : undefined),
    [compareCalc, contextTag]
  )
  const computed = useMemo(
    () =>
      taggedCalc
        ? fieldRefs.map(({ label, ref: fieldRef }) => {
            const fieldRead = getRead ? getRead(fieldRef) : read(fieldRef)
            const valueCalcRes = taggedCalc.compute(fieldRead)
            const compareCalcValue = taggedCompareCalc
              ? taggedCompareCalc.compute(fieldRead).val
              : undefined
            return {
              label,
              fieldRef,
              fieldRead,
              valueCalcRes,
              compareCalcValue,
            }
          })
        : [],
    [fieldRefs, getRead, taggedCalc, taggedCompareCalc]
  )

  let rowId: string | undefined
  if (getRowId) {
    for (const { ref } of fieldRefs) {
      rowId = getRowId(ref)
      if (rowId) break
    }
  }
  const stackValues = fieldRefs.length > 1
  const styles = rowStyles(stackValues ? stackedRow : multiRow, rowSx)

  if (!calc) return null

  if (!showZero && computed.every(({ valueCalcRes }) => !valueCalcRes.val))
    return null

  return (
    <Box data-tag-row={rowId} data-stat={stat} component={ListItem} sx={styles}>
      <Typography id={titleId} component="div" sx={fieldTitle}>
        {icon}
        {title}
        {subtitle}
      </Typography>
      <Typography
        component="div"
        sx={stackValues ? stackedValues : multiValues}
      >
        {computed.map(
          (
            { label, fieldRef, fieldRead, valueCalcRes, compareCalcValue },
            index
          ) => {
            const labelId = `${titleId}-${index}`
            const calcValue = valueCalcRes.val
            if (!showZero && !calcValue && !compareCalcValue) return null
            const tag = fieldRead.tag ?? fieldRef
            const unit = getUnitStr(tag['name'] || tag['q'] || '')
            return (
              <Box
                key={`${tag['sheet']}_${tag['name']}_${tag['q']}`}
                sx={valueGroup}
              >
                {label && (
                  <Typography
                    id={labelId}
                    component="span"
                    variant="body2"
                    sx={labelStyle}
                  >
                    {label}
                  </Typography>
                )}
                <CompareValueDisplay
                  calcValue={calcValue}
                  compareCalcValue={compareCalcValue}
                  unit={unit}
                />
                <FormulaHelpIcon
                  computed={valueCalcRes}
                  fieldRead={fieldRead}
                  titleIds={label ? `${titleId} ${labelId}` : titleId}
                />
              </Box>
            )
          }
        )}
      </Typography>
    </Box>
  )
}

export function TagFieldDisplay({
  field,
  showZero = field.showZero ?? process.env['NODE_ENV'] === 'development',
  calcRead: calcReadOverride,
  rowSx,
  'data-stat': stat,
}: {
  field: TagField

  // Show field, even if the value is zero
  showZero?: TagField['showZero']
  /** Use when `listFormulas` returns a full `Read`. */
  calcRead?: Read
  rowSx?: SxProps<Theme>
  'data-stat'?: string
}) {
  const calc = useContext(CalcContext)
  const contextTag = useContext(TagContext)
  const getRowId = useContext(TagRowIdContext)
  const styles = rowStyles(fieldRow, rowSx)
  const fieldRead = useMemo(
    () => calcReadOverride ?? read(field.fieldRef),
    [calcReadOverride, field.fieldRef]
  )

  const valueCalcRes = useMemo(
    () => calc?.withTag(contextTag).compute(fieldRead),
    [calc, contextTag, fieldRead]
  )
  const compareCalcValue = useCompareCalcValue(fieldRead, contextTag)
  const titleId = useId()

  if (!calc || !valueCalcRes) return null

  const { icon, title, subtitle, unit: unitOverride } = field

  const calcValue = valueCalcRes.val
  if (!calcValue && !compareCalcValue) {
    const visible =
      typeof showZero === 'function'
        ? showZero(calc.withTag(contextTag))
        : showZero
    if (!visible) return null
  }

  const unitTag = fieldRead.tag ?? field.fieldRef
  const unit = unitOverride ?? getUnitStr(unitTag['q'] || unitTag['name'] || '')

  const fieldVal = (
    <CompareValueDisplay
      calcValue={calcValue}
      compareCalcValue={compareCalcValue}
      unit={unit}
      toFixed={field.toFixed}
    />
  )

  return (
    <Box
      data-tag-row={getRowId?.(field.fieldRef)}
      data-stat={stat}
      component={ListItem}
      sx={styles}
    >
      <Typography id={titleId} component="div" sx={fieldTitle}>
        {icon}
        {title}
        {subtitle}
      </Typography>
      <Typography component="div" sx={fieldValue}>
        {fieldVal}
      </Typography>
      <FormulaHelpIcon
        computed={valueCalcRes}
        fieldRead={fieldRead}
        titleIds={titleId}
      />
    </Box>
  )
}
// Rows are too close to each other for a taller target, but fingers can have a
// wider one, over the value that it explains.
const coarse =
  typeof matchMedia === 'function' && !!matchMedia('(pointer: coarse)')?.matches
const helpStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  width: coarse ? 44 : 24,
  height: 24,
  // The 16px icon sets the spacing. The rest of the target may overlap it.
  margin: coarse ? '0 -14px' : '0 -4px',
  color: 'inherit',
  font: 'inherit',
  padding: 0,
  border: 0,
  background: 'none',
  cursor: 'help',
} as const
const noPointer = { pointerEvents: 'none' } as const

const FormulaHelpIcon = memo(function FormulaHelpIcon({
  computed,
  fieldRead,
  titleIds,
}: {
  computed: FormulaResult
  fieldRead: BaseRead
  /** Elements that name the value, so that each button has its own name. */
  titleIds: string
}) {
  const setDebugTarget = useSetDebugTarget()
  const { t } = useTranslation('ui')
  const [hint, setHint] = useState(false)
  // Undefined until opened, so that idle icons don't each carry a dialog.
  const [panel, setPanel] = useState<'open' | 'closing'>()
  const panelRef = useRef<HTMLDivElement>(null)
  const isTouch = useRef(false)
  const id = useId()
  const buttonId = `${id}-button`
  const { activate, ...roving } = useRovingFocus(
    computed.meta.tag ? id : undefined
  )
  if (!computed.meta.tag) return null
  // The tooltip remounts the icon. Browsers drop a click whose target went away
  // while it was pressed, so the button takes the pointer instead.
  const icon = <HelpIcon fontSize="inherit" style={noPointer} />
  // Keep the focus target mounted while the tooltip and formula are lazy.
  return (
    <>
      <button
        type="button"
        id={buttonId}
        {...roving}
        style={helpStyle}
        aria-label={t('formula')}
        aria-labelledby={`${titleIds} ${buttonId}`}
        aria-haspopup="dialog"
        aria-describedby={hint ? id : undefined}
        onFocus={(e) => {
          activate()
          // The panel hands focus back when it closes. Don't answer with the tooltip.
          if (!panelRef.current?.contains(e.relatedTarget)) setHint(true)
        }}
        onBlur={() => setHint(false)}
        onPointerEnter={(e) => {
          isTouch.current = e.pointerType === 'touch'
        }}
        onMouseEnter={() => {
          // A tap sends this too, but it opens the panel instead.
          if (!isTouch.current) setHint(true)
        }}
        onMouseLeave={() => setHint(false)}
        onClick={(e) => {
          // Safari doesn't focus a clicked button, and the panel returns focus
          // to whatever had it.
          e.currentTarget.focus()
          setHint(false)
          setPanel('open')
        }}
      >
        {hint ? (
          <BootstrapTooltip
            id={id}
            open
            onClose={() => setHint(false)}
            title={<FormulaDetails computed={computed} />}
          >
            {icon}
          </BootstrapTooltip>
        ) : (
          icon
        )}
      </button>
      {panel && (
        <FormulaPanel
          ref={panelRef}
          open={panel === 'open'}
          onClose={() => setPanel('closing')}
          onExited={() => setPanel(undefined)}
          onDebug={setDebugTarget && (() => setDebugTarget(fieldRead))}
          computed={computed}
          fieldRead={fieldRead}
        />
      )}
    </>
  )
})

type FieldDisplayListProps = Pick<ListProps, 'children' | 'sx'> & {
  bgt?: CardBackgroundColor
}
const StyledFieldList = styled(List)<FieldDisplayListProps>(
  ({ theme, bgt = 'normal' }) => {
    const palette =
      bgt === 'light'
        ? 'contentLight'
        : bgt === 'dark'
          ? 'contentDark'
          : 'contentNormal'
    return {
      borderRadius: theme.shape.borderRadius,
      overflow: 'hidden',
      margin: 0,
      '> .MuiListItem-root:nth-of-type(even)': {
        backgroundColor: (theme.palette[palette] as PaletteColor)['main'],
      },
      '> .MuiListItem-root:nth-of-type(odd)': {
        backgroundColor: (theme.palette[palette] as PaletteColor)['dark'],
      },
    }
  }
)

/** Striped stat rows. Their formula buttons are one tab stop, with arrow keys. */
export function FieldDisplayList(props: FieldDisplayListProps) {
  const [focus] = useState(() => new RovingFocus())
  return (
    <RovingFocusContext.Provider value={focus}>
      <StyledFieldList {...props} onKeyDown={moveRovingFocus} />
    </RovingFocusContext.Provider>
  )
}
