import { Skeleton, Typography } from '@mui/material'
import { Fragment, type ReactElement, type ReactNode, Suspense } from 'react'
import { Trans, useTranslation } from 'react-i18next'

export function TranslateBase({
  ns,
  key18,
  values,
  components,
}: {
  ns: string
  key18: string
  values?: Record<string, string | number>
  components?: Record<string, ReactElement>
}) {
  const { t } = useTranslation(ns)
  const textKey = `${ns}:${key18}`
  const text = t(textKey, { returnObjects: true, ...values })
  const props = { t, components, values }
  if (typeof text === 'string')
    return (
      <span>
        <Trans i18nKey={textKey} {...props} />
      </span>
    )

  function renderBlock(block: object, path: string): ReactNode {
    const list = Array.isArray(block)
    const paragraphs = Object.entries(block).map(([key, value]) => {
      const i18nKey = `${path}.${key}`
      if (value && typeof value === 'object')
        return <Fragment key={key}>{renderBlock(value, i18nKey)}</Fragment>
      if (typeof value !== 'string' || value === '<br/>') return null
      const paragraph = (
        <Trans key={key} i18nKey={i18nKey} parent={Paragraph} {...props} />
      )
      return list ? <li key={key}>{paragraph}</li> : paragraph
    })
    return list ? (
      <Typography component="div">
        <ul>{paragraphs}</ul>
      </Typography>
    ) : (
      paragraphs
    )
  }

  return (
    <Suspense fallback={<Skeleton />}>{renderBlock(text, textKey)}</Suspense>
  )
}

function Paragraph({ children }: { children?: ReactNode }) {
  return <Typography gutterBottom>{children}</Typography>
}
