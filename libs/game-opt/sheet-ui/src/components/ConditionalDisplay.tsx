import type { CardBackgroundColor } from '@genshin-optimizer/common/ui'
import {
  CardThemed,
  DropdownButton,
  NumberInputLazy,
  SqBadge,
  usePrev,
} from '@genshin-optimizer/common/ui'
import type {
  IListConditionalData,
  INumConditionalData,
} from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import ArrowRightAltIcon from '@mui/icons-material/ArrowRightAlt'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import type { SliderProps } from '@mui/material'
import { Box, Button, MenuItem, Slider, Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import {
  memo,
  use,
  useCallback,
  useContext,
  useId,
  useMemo,
  useState,
} from 'react'
import {
  ConditionalValuesContext,
  type CondValue,
  SetConditionalContext,
  SheetStructureContext,
  SrcDstDisplayContext,
} from '../context'
import type { Conditional } from '../types'
import { FieldsDisplay } from './FieldDisplay'
import { HeaderDisplay } from './HeaderDisplay'

type ConditionalsProps = {
  bgt?: CardBackgroundColor
  conditional: Conditional
}

export function ConditionalsDisplay(props: ConditionalsProps) {
  const { sheet, name } = props.conditional.metadata
  const values = useContext(ConditionalValuesContext)
  const selected = values.filter(
    (row) => row.condValue && row.sheet === sheet && row.condKey === name
  )
  return <ConditionalRows {...props} filteredConditionals={selected} />
}

type RowProps = ConditionalsProps & { filteredConditionals: CondValue[] }

// Validation recreates even unchanged records. Compare only the values and
// source/target pairs selected by this control.
function sameRows(a: RowProps, b: RowProps) {
  return (
    a.conditional === b.conditional &&
    a.bgt === b.bgt &&
    a.filteredConditionals.length === b.filteredConditionals.length &&
    a.filteredConditionals.every(({ src, dst, condValue }, i) => {
      const row = b.filteredConditionals[i]
      return src === row.src && dst === row.dst && condValue === row.condValue
    })
  )
}

const ConditionalRows = memo(function ConditionalRows({
  conditional,
  bgt,
  filteredConditionals,
}: RowProps) {
  const {
    srcDisplay,
    dstDisplay,
    showSrcPicker: showSrcPickerOpt,
    showDstPicker: showDstPickerOpt,
  } = useContext(SrcDstDisplayContext)
  // Pickers default to shown; ZZZ opts out via context flags.
  const showSrcPicker = showSrcPickerOpt ?? true
  const showDstPicker = showDstPickerOpt ?? true
  const tag = useContext(TagContext)
  const { targeted } = conditional

  const hasExisting = useCallback(
    (src: string, dst: string | null) =>
      filteredConditionals.some(({ src: s, dst: d }) => s === src && d === dst),
    [filteredConditionals]
  )

  const tagSrc =
    typeof tag?.src === 'string' && tag.src in srcDisplay
      ? tag.src
      : Object.keys(srcDisplay)[0]
  const [src, setSrc] = useState<string>(tagSrc ?? Object.keys(srcDisplay)[0])
  // When src picker is off, always follow TagContext (main kit / teammate card).
  const effectiveSrc = showSrcPicker ? src : tagSrc

  // Set to first dst if targeted, else null
  const [dst, setDst] = useState<string | null>(
    targeted ? Object.keys(dstDisplay)[0] : null
  )
  // Hide the empty adder when every dst for this src is already used.
  // "All" (dst=null) is not counted — it kept a duplicate empty row after a
  // named target was already set.
  const canAddTargeted = useMemo(() => {
    if (!targeted || !effectiveSrc) return false
    const dstKeys = Object.keys(dstDisplay)
    if (!dstKeys.length) return false
    return dstKeys.some((d) => !hasExisting(effectiveSrc, d))
  }, [targeted, effectiveSrc, dstDisplay, hasExisting])
  const showEmptyConditional = targeted
    ? canAddTargeted
    : !filteredConditionals.length
  // A non-targeted row changes between unset and set in place so its
  // dropdown trigger keeps focus after a keyboard selection.
  const rows = filteredConditionals.map(({ src, dst, condValue }) => (
    <ConditionalDisplay
      key={`${src}:${dst ?? 'all'}`}
      conditional={conditional}
      src={src}
      dst={dst}
      value={condValue}
      bgt={bgt}
    />
  ))
  if (showEmptyConditional)
    rows.push(
      <ConditionalDisplay
        key={targeted ? 'new' : `${effectiveSrc}:all`}
        conditional={conditional}
        bgt={bgt}
        src={effectiveSrc}
        setSrc={showSrcPicker ? setSrc : undefined}
        dst={dst}
        setDst={targeted && showDstPicker ? setDst : undefined}
        value={0}
        disabled={hasExisting(effectiveSrc, dst)}
      />
    )
  return <Stack spacing={1}>{rows}</Stack>
}, sameRows)

const ConditionalDisplay = memo(function ConditionalDisplay({
  conditional,
  src,
  setSrc,
  dst,
  setDst,
  value,
  bgt = 'normal',
  disabled,
}: {
  conditional: Conditional
  src: string
  setSrc?: (src: string) => void
  dst: string | null
  setDst?: (dst: string | null) => void
  value: number
  bgt?: CardBackgroundColor
  disabled?: boolean
}) {
  const { header, fields, targeted } = conditional
  const { sheet, name } = conditional.metadata
  const setConditional = useContext(SetConditionalContext)
  const setValue = useCallback(
    (value: number) => setConditional(sheet, name, src, dst, value),
    [setConditional, sheet, name, src, dst]
  )
  const {
    srcDisplay,
    dstDisplay,
    showSrcPicker: showSrcPickerOpt,
    showDstPicker: showDstPickerOpt,
  } = useContext(SrcDstDisplayContext)
  const showSrcPicker = showSrcPickerOpt ?? true
  const showDstPicker = showDstPickerOpt ?? true
  const showSrcDstChrome =
    !!targeted && (showSrcPicker || showDstPicker || setSrc || setDst)
  const tag = useContext(TagContext)
  const newTag = useMemo(
    () => ({
      ...tag,
      src,
      // Disc/char conditionals often store dst=null; keep TagContext dst for reads.
      dst: dst ?? tag.dst ?? null,
    }),
    [tag, src, dst]
  )
  return (
    <CardThemed bgt={bgt}>
      {!!header && <HeaderDisplay header={header} />}
      {showSrcDstChrome && (
        <CondSrcDst
          src={src}
          srcDisplay={srcDisplay}
          setSrc={setSrc}
          dst={dst}
          dstDisplay={dstDisplay}
          setDst={setDst}
        />
      )}
      <ConditionalSelector
        disabled={disabled}
        conditional={conditional}
        setValue={setValue}
        value={value}
      />
      {!!fields && (
        <TagContext.Provider value={newTag}>
          <FieldsDisplay bgt={bgt} fields={fields} />
        </TagContext.Provider>
      )}
    </CardThemed>
  )
})
type ConditionalProps = {
  conditional: Conditional
  setValue: (value: number) => void
  value: number
  disabled?: boolean
}
function ConditionalSelector(props: ConditionalProps) {
  switch (props.conditional.metadata.type) {
    case 'bool':
      return <BoolConditional {...props} />
    case 'list':
      return <ListConditional {...props} />
    case 'num':
      return <NumConditional {...props} />
    default:
      return null
  }
}
function Badge({ children }: { children: ReactNode }) {
  if (!children) return null
  return <SqBadge sx={{ ml: 1 }}>{children}</SqBadge>
}

// Static labels are independent of live formula values. Only functions need
// the calculator, including dynamically resolved labels and menu options.
function useConditionalText({ label, badge }: Conditional) {
  const dynamic = typeof label === 'function' || typeof badge === 'function'
  const calc = dynamic ? (use(SheetStructureContext) ?? use(CalcContext)) : null
  if (dynamic && !calc) return null
  return (value: number) => ({
    label: typeof label === 'function' ? label(calc!, value) : label,
    badge: typeof badge === 'function' ? badge(calc!, value) : badge,
  })
}

/** Most conditionals are off, so only those that are on get a fill. */
const switchStyle = (on: boolean) =>
  ({
    variant: on ? 'contained' : 'outlined',
    color: on ? 'success' : 'inherit',
    sx: {
      borderRadius: 0,
      borderColor: 'secondary.main',
      minHeight: { xs: 44, sm: 0 },
    },
  }) as const

function BoolConditional({
  conditional,
  setValue,
  value,
  disabled,
}: ConditionalProps) {
  const text = useConditionalText(conditional)
  const { sheet: sheetKey, name: condKey } = conditional.metadata
  if (!sheetKey || !condKey) throw new Error('metadata missing')
  if (!text) return null

  const { label: labelEle, badge: badgeEle } = text(value)
  return (
    <Button
      fullWidth
      size="small"
      {...switchStyle(!!value)}
      aria-pressed={!!value}
      onClick={() => setValue(+!value)}
      // disabled={disabled}
      startIcon={value ? <CheckBoxIcon /> : <CheckBoxOutlineBlankIcon />}
      disabled={disabled}
    >
      {labelEle} <Badge>{badgeEle}</Badge>
    </Button>
  )
}
function ListConditional({
  conditional,
  setValue,
  value,
  disabled,
}: ConditionalProps) {
  const text = useConditionalText(conditional)
  const {
    sheet: sheetKey,
    name: condKey,
    list,
  } = conditional.metadata as IListConditionalData
  if (!sheetKey || !condKey) throw new Error('metadata missing')
  if (!text) return null

  // 0 without an `unsetOption`, so only unset itself is the default.
  const unsetIndex = conditional.unsetOption
    ? list.indexOf(conditional.unsetOption) + 1
    : 0
  const current = value === unsetIndex ? 0 : value
  const { label, badge } = text(current)
  return (
    <DropdownButton
      focusMenu
      fullWidth
      size="small"
      {...switchStyle(!!current)}
      title={
        <>
          {label} <Badge>{badge}</Badge>
        </>
      }
      disabled={disabled}
    >
      {/* Keep the default distinct from an explicit "0" option. */}
      {() =>
        [undefined, ...list].map((val, ind) => {
          if (unsetIndex && !ind) return null
          const optionValue = ind === unsetIndex ? 0 : ind
          const option = text(optionValue)
          return (
            <MenuItem
              key={val === undefined ? 'default' : `option:${val}`}
              onClick={() => setValue(optionValue)}
              selected={current === optionValue}
              disabled={current === optionValue}
            >
              {option.label}
              <Badge>{option.badge}</Badge>
            </MenuItem>
          )
        })
      }
    </DropdownButton>
  )
}

function NumConditional({
  conditional,
  setValue,
  value,
  disabled,
}: ConditionalProps) {
  const text = useConditionalText(conditional)
  const inputId = useId()
  const {
    sheet: sheetKey,
    name: condKey,
    int_only,
    min,
    max,
  } = conditional.metadata as INumConditionalData
  if (!sheetKey || !condKey) throw new Error('metadata missing')
  if (!text) return null

  const { label: labelEle, badge: badgeEle } = text(value)
  if (typeof min === 'undefined' || typeof max === 'undefined')
    return (
      <NumberInputLazy
        id={inputId}
        fullWidth
        float={!int_only}
        slotProps={{
          htmlInput: { min, max, inputMode: int_only ? 'numeric' : 'decimal' },
          input: {
            startAdornment: labelEle && (
              <Box component="label" htmlFor={inputId} sx={{ mr: 1 }}>
                {labelEle}
              </Box>
            ),
            endAdornment: <Badge>{badgeEle}</Badge>,
          },
        }}
        value={value}
        onChange={(newVal) => setValue(newVal)}
        disabled={disabled}
      />
    )
  const labelId = `${inputId}-label`
  return (
    <Box sx={{ px: 2 }}>
      {(labelEle || badgeEle) && (
        <Typography
          component="div"
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <div id={labelId}>{labelEle}</div> <Badge>{badgeEle}</Badge>
        </Typography>
      )}
      <CondSlider
        aria-labelledby={labelEle ? labelId : undefined}
        max={max}
        min={min}
        step={int_only ? 1 : 0.01}
        value={value}
        // onChange={(_e, v) => setInnerValue(v as number)}
        onChangeCommitted={(_e, v) => setValue(v as number)}
        valueLabelDisplay="auto"
        disabled={disabled}
      />
    </Box>
  )
}
function CondSlider(props: Omit<SliderProps, 'onChange'>) {
  const [innerValue, setInnerValue] = useState(props.value)

  // Handle multiple sliders, currently only works in non strict mode
  if (usePrev(props.value) !== props.value) {
    setInnerValue(props.value)
  }

  return (
    <Slider
      {...props}
      onChange={(_e, v) => setInnerValue(v as number)}
      value={innerValue}
    />
  )
}

function CondSrcDst<S extends string, D extends string>({
  src,
  srcDisplay,
  setSrc,
  dst,
  dstDisplay,
  setDst,
}: {
  src: S
  srcDisplay: Record<S, ReactNode>
  setSrc?: (src: S) => void
  dst: D | null
  dstDisplay: Record<D, ReactNode>
  setDst?: (dst: D | null) => void
}) {
  if (!Object.keys(srcDisplay).length || !Object.keys(dstDisplay).length)
    return null
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <SrcDisplay target={src} targetMap={srcDisplay} setTarget={setSrc} />
      <ArrowRightAltIcon />
      <DstDisplay target={dst} targetMap={dstDisplay} setTarget={setDst} />
    </Box>
  )
}

function SrcDisplay<T extends string>({
  target,
  targetMap,
  setTarget,
}: {
  target: T
  targetMap: Record<T, ReactNode>
  setTarget?: (t: T) => void
}) {
  if (setTarget)
    return (
      <SrcDropDown target={target} targetMap={targetMap} onChange={setTarget} />
    )
  return targetMap[target]
}

function SrcDropDown<K extends string>({
  target,
  targetMap,
  onChange,
}: {
  target: K
  targetMap: Record<K, ReactNode>
  onChange: (target: K) => void
}) {
  const onlyOption = Object.keys(targetMap).length === 1
  // TODO: Translate
  return (
    <DropdownButton title={targetMap[target]} disabled={onlyOption}>
      {Object.entries(targetMap).map(([key, display]) => (
        <MenuItem key={key} onClick={() => onChange(key as K)}>
          {display}
        </MenuItem>
      ))}
    </DropdownButton>
  )
}

function DstDisplay<T extends string>({
  target,
  targetMap,
  setTarget,
}: {
  target: T | null
  targetMap: Record<T, ReactNode>
  setTarget?: (t: T | null) => void
}) {
  if (setTarget)
    return (
      <DstDropDown target={target} targetMap={targetMap} onChange={setTarget} />
    )
  if (target) return targetMap[target]
  return 'All'
}

function DstDropDown<K extends string>({
  target,
  targetMap,
  onChange,
}: {
  target: K | null
  targetMap: Record<K, ReactNode>
  onChange: (target: K | null) => void
}) {
  const onlyOption = Object.keys(targetMap).length === 1
  // TODO: Translate
  return (
    <DropdownButton
      title={target ? targetMap[target] : 'All'}
      disabled={onlyOption}
    >
      <MenuItem key="all" onClick={() => onChange(null)}>
        All
      </MenuItem>
      {Object.entries(targetMap).map(([key, display]) => (
        <MenuItem key={key} onClick={() => onChange(key as K)}>
          {display}
        </MenuItem>
      ))}
    </DropdownButton>
  )
}
