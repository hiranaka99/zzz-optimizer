import type {
  AutocompleteProps,
  AutocompleteRenderOptionState,
  ChipProps,
  TextFieldProps,
} from '@mui/material'
import {
  Autocomplete,
  Chip,
  ListItem,
  ListItemIcon,
  ListItemText,
  TextField,
} from '@mui/material'
import type { HTMLAttributes, JSX, Key, ReactNode } from 'react'
import { useMemo } from 'react'
import { ColorText } from './ColorText'

export type GeneralAutocompleteOption<T extends string> = {
  key: T
  label: string
  alternateNames?: string[]
}

function filterByName<T extends string>(
  options: GeneralAutocompleteOption<T>[],
  { inputValue }: { inputValue: string }
) {
  const query = inputValue.toLowerCase()
  return options.filter(
    (opt) =>
      opt.label.toLowerCase().includes(query) ||
      opt.alternateNames?.some((name) => name.toLowerCase().includes(query))
  )
}

type OptionContent<T extends string> = {
  toImg: (key: T) => JSX.Element | undefined
  wrapOptionContent?: (key: T, content: ReactNode) => ReactNode
}

function optionRenderer<T extends string>(
  { toImg, wrapOptionContent }: OptionContent<T>,
  totals?: Record<T, string>
) {
  return (
    { key, ...props }: HTMLAttributes<HTMLLIElement> & { key: Key },
    option: GeneralAutocompleteOption<T>,
    { selected }: AutocompleteRenderOptionState
  ) => {
    const content = (
      <>
        <ListItemIcon>{toImg(option.key)}</ListItemIcon>
        <ListItemText>
          <ColorText sx={{ display: 'flex', gap: 1 }}>
            {selected ? (
              <strong>{option.label}</strong>
            ) : (
              <span>{option.label}</span>
            )}
            {totals && <Chip size="small" label={totals[option.key]} />}
          </ColorText>
        </ListItemText>
      </>
    )
    return (
      <ListItem sx={{ whiteSpace: 'normal' }} key={key} {...props}>
        {wrapOptionContent ? wrapOptionContent(option.key, content) : content}
      </ListItem>
    )
  }
}

export type GeneralAutocompleteProps<T extends string> = OptionContent<T> & {
  label?: string
  textFieldProps?: TextFieldProps
  valueKey: T | null
  onChange: (v: T | null) => void
} & Omit<
    AutocompleteProps<GeneralAutocompleteOption<T>, false, boolean, false>,
    | 'renderInput'
    | 'isOptionEqualToValue'
    | 'renderOption'
    | 'onChange'
    | 'value'
  >

export function GeneralAutocomplete<T extends string>({
  'aria-label': ariaLabel,
  options,
  valueKey,
  label,
  onChange,
  toImg,
  textFieldProps,
  wrapOptionContent,
  ...acProps
}: GeneralAutocompleteProps<T>) {
  const value = options.find((o) => o.key === valueKey)
  return (
    <Autocomplete
      autoHighlight
      options={options}
      value={value ?? null}
      onChange={(_, next) => onChange(next?.key ?? null)}
      isOptionEqualToValue={(option, value) => option.key === value.key}
      renderInput={(params) => (
        <TextField
          {...params}
          {...textFieldProps}
          label={label}
          color={value?.key ? 'success' : 'primary'}
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps.input,
              startAdornment: value && toImg(value.key),
            },
            htmlInput: {
              ...params.slotProps.htmlInput,
              'aria-label': ariaLabel,
              autoComplete: 'new-password',
            },
          }}
        />
      )}
      renderOption={optionRenderer({ toImg, wrapOptionContent })}
      filterOptions={filterByName}
      {...acProps}
    />
  )
}

type GeneralAutocompleteMultiProps<T extends string> = OptionContent<T> & {
  options: GeneralAutocompleteOption<T>[]
  valueKeys: T[]
  totals: Record<T, string>
  label: string
  onChange: (keys: T[]) => void
  chipProps?: ChipProps
  fullWidth?: boolean
}

export function GeneralAutocompleteMulti<T extends string>({
  options,
  valueKeys,
  label,
  onChange,
  toImg,
  totals,
  chipProps,
  wrapOptionContent,
  fullWidth,
}: GeneralAutocompleteMultiProps<T>) {
  const value = useMemo(
    () =>
      valueKeys
        .map((key) => options.find((o) => o.key === key))
        .filter((o) => o !== undefined),
    [options, valueKeys]
  )
  return (
    <Autocomplete
      autoHighlight
      options={options}
      multiple
      fullWidth={fullWidth}
      disableCloseOnSelect
      value={value}
      onChange={(_, next) => onChange(next.map((v) => v.key))}
      isOptionEqualToValue={(option, value) => option.key === value.key}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          color={valueKeys.length ? 'success' : 'primary'}
          slotProps={{
            ...params.slotProps,
            htmlInput: {
              ...params.slotProps.htmlInput,
              autoComplete: 'new-password',
            },
          }}
        />
      )}
      renderOption={optionRenderer({ toImg, wrapOptionContent }, totals)}
      renderValue={(selected, getItemProps) =>
        selected.map(({ key, label }, index) => (
          <Chip
            {...chipProps}
            {...getItemProps({ index })}
            key={key}
            icon={toImg(key)}
            label={
              <span>
                {label} <strong>{totals[key]}</strong>
              </span>
            }
          />
        ))
      }
      filterOptions={filterByName}
    />
  )
}
