import { allAttributeKeys } from '@genshin-optimizer/zzz/consts'
import { lighten, type Theme } from '@mui/material'

export const activeColor = (theme: Theme) =>
  lighten(theme.palette.primary.main, 0.4)

export const focusRing = {
  '&:focus-visible': { outline: '2px solid currentColor', outlineOffset: -2 },
}

// Keep these pairs local to Optimize, including its portalled filter dialogs.
export function optimizeTheme(theme: Theme): Theme {
  const { palette, components } = theme
  const accent = activeColor(theme)
  const wind = { ...palette.wind, main: lighten(palette.wind.main, 0.25) }
  const brightFills = [...allAttributeKeys, 'frost', 'info', 'success'] as const
  return {
    ...theme,
    palette: {
      ...palette,
      // These text hues need a lighter tint on striped slate stat rows.
      electric: {
        ...palette.electric,
        main: lighten(palette.electric.main, 0.4),
      },
      fire: { ...palette.fire, main: lighten(palette.fire.main, 0.35) },
      ether: { ...palette.ether, main: lighten(palette.ether.main, 0.35) },
      wind,
    },
    components: {
      ...components,
      MuiTypography: {
        ...components?.MuiTypography,
        variants: [
          ...(components?.MuiTypography?.variants ?? []),
          { props: { color: 'primary' }, style: { color: accent } },
        ],
      },
      MuiInputLabel: {
        ...components?.MuiInputLabel,
        styleOverrides: {
          ...components?.MuiInputLabel?.styleOverrides,
          root: { '&.Mui-focused': { color: accent } },
        },
      },
      MuiButton: {
        ...components?.MuiButton,
        variants: [
          ...(components?.MuiButton?.variants ?? []),
          {
            props: {},
            style: {
              ...focusRing,
              '&.Mui-disabled': { color: palette.neutral200.main },
            },
          },
          {
            // No game colour is readable on every fill
            props: { variant: 'contained' as const },
            style: { '& [data-color-text]': { color: 'inherit' } },
          },
          // Keep the original attribute fills. MUI's default dark hover
          // would lose contrast with the dark labels, especially on blue.
          ...brightFills.map((color) => ({
            props: { variant: 'contained' as const, color },
            style: {
              '&:enabled': {
                backgroundColor: palette[color].main,
                color: palette.neutral900.main,
                '&:hover': {
                  backgroundColor: lighten(palette[color].main, 0.15),
                },
              },
            },
          })),
          ...(['primary', 'secondary', 'error'] as const).map((color) => ({
            props: { variant: 'contained' as const, color },
            style: {
              '&:enabled': {
                boxShadow: `inset 0 0 0 1px ${color === 'primary' ? accent : palette.neutral300.main}`,
              },
            },
          })),
          {
            props: { variant: 'text', color: 'primary' },
            style: { '&:enabled': { color: accent } },
          },
          ...(['primary', 'info', 'success'] as const).map((color) => ({
            props: { variant: 'outlined' as const, color },
            style: {
              '&:enabled': {
                color: lighten(palette[color].main, 0.4),
                borderColor: 'currentColor',
              },
            },
          })),
        ],
      },
    },
  }
}
