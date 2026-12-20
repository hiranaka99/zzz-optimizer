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

function iconStyle({ size = 1, sideMargin = false }: ImgIconProps) {
  const margin = `${0.5 * (1 - size)}em`
  return {
    display: 'inline-block',
    width: `${size}em`,
    height: `${size}em`,
    marginTop: margin,
    marginBottom: margin,
    marginLeft: sideMargin ? margin : undefined,
    marginRight: sideMargin ? margin : undefined,
    verticalAlign: 'text-bottom',
  }
}

const StyledImgIcon = styled(IconImage, {
  name: 'ImgIcon',
  slot: 'Root',
  shouldForwardProp: (prop) => !blockedForwardProps.includes(prop),
})<ImgIconProps>(iconStyle)

/**
 * An `img` wrapper that automates margin to make sure that the icon is always `1em` tall, no matter what `size` it is.
 */
export function ImgIcon(props: ComponentProps<typeof StyledImgIcon>) {
  if (props.sx || props.as || props.theme) return <StyledImgIcon {...props} />
  const { size, sideMargin, style, ...image } = props
  return (
    <img
      loading="lazy"
      decoding="async"
      alt=""
      {...image}
      style={{ ...iconStyle({ size, sideMargin }), ...style }}
    />
  )
}
