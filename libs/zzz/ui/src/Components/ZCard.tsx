import { CardThemed, cardPalette } from '@genshin-optimizer/common/ui'
import { styled } from '@mui/material'

export const ZCard = styled(CardThemed)(({ theme, bgt }) => ({
  border: `${theme.spacing(0.5)} solid ${cardPalette(theme, bgt)?.light}`,
}))
