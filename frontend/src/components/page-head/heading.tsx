import { useEffect } from 'react'
import { rememberHeading } from './heading-state'

export function Heading({ text }: { text?: string }) {
  useEffect(() => {
    rememberHeading(text)
  }, [text])
  return (
    <span className="word">
      <span className="word-in">{text}</span>
    </span>
  )
}
