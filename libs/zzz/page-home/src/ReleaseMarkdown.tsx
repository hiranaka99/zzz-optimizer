import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export function ReleaseMarkdown({ text }: { text: string }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
}
