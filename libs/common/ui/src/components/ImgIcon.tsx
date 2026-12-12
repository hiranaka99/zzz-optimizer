import { styled } from '@mui/material'
import type { ComponentProps } from 'react'

interface ImgIconProps {
  size?: number
  sideMargin?: boolean
}

const blockedForwardProps = [
  'as',
  'classes',
  'ownerState',
  'sideMargin',
  'size',
  'sx',
  'theme',
] as readonly PropertyKey[]

function IconImage(props: ComponentProps<'img'>) {
  return <img loading="lazy" decoding="async" alt="" {...props} />
}

/**
 * An `img` wrapper that automates margin to make sure that the icon is always `1em` tall, no matter what `size` it is.
 */
export const ImgIcon = styled(IconImage, {
  name: 'ImgIcon',
  slot: 'Root',
  shouldForwardProp: (prop) => !blockedForwardProps.includes(prop),
})<ImgIconProps>(({ size = 1, sideMargin = false }) => ({
  display: 'inline-block',
  width: `${size}em`,
  height: `${size}em`,
  marginTop: `${0.5 * (1 - size)}em`,
  marginBottom: `${0.5 * (1 - size)}em`,
  marginLeft: sideMargin ? `${0.5 * (1 - size)}em` : undefined,
  marginRight: sideMargin ? `${0.5 * (1 - size)}em` : undefined,
  verticalAlign: 'text-bottom',
}))
