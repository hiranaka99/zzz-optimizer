import { memo } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const plugins = [remarkGfm]

export const ReleaseMarkdown = memo(function ReleaseMarkdown({
  text,
}: {
  text: string
}) {
  return <ReactMarkdown remarkPlugins={plugins}>{text}</ReactMarkdown>
})
