import { theme } from '@genshin-optimizer/zzz/theme'
import { blend, decomposeColor, getContrastRatio } from '@mui/system'

it('keeps fixed Typography colors at 4.5:1 contrast on every ZZZ surface', () => {
  const { palette } = theme
  const surfaces = [
    palette.background.default,
    palette.contentDark.main,
    palette.contentNormal.main,
    palette.contentLight.main,
    palette.contentZzz.main,
  ]
  const colors = [
    palette.text.primary,
    palette.text.secondary,
    palette.warning.main,
    palette.warning.light,
  ]

  for (const color of colors) {
    const opacity = decomposeColor(color).values[3] ?? 1
    for (const surface of surfaces) {
      const visible = blend(surface, color, opacity)
      expect(
        getContrastRatio(visible, surface),
        `${color} on ${surface}`
      ).toBeGreaterThanOrEqual(4.5)
    }
  }
})
