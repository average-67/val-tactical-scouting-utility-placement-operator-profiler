import { useEffect, useState } from 'react'
import { lastHeading, rememberHeading } from './heading-state'

export function Heading({ text }: { text?: string }) {
  const [slide] = useState(() => lastHeading() !== undefined && lastHeading() !== text)
  useEffect(() => {
    rememberHeading(text)
  }, [text])
  return <span className={slide ? 'title-in inline-block' : undefined}>{text}</span>
}
