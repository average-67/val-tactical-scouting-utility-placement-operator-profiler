import { useEffect } from 'react'
import { rememberHeading } from './heading-state'

type HeadingProps = { text?: string }

export function Heading({ text }: HeadingProps) {
  useEffect(() => {
    rememberHeading(text)
  }, [text])
  return (
    <span className="word">
      <span className="word-in">{text}</span>
    </span>
  )
}
