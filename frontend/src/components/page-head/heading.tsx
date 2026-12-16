import { useEffect } from 'react'
import { rememberHeading } from './heading-state'

export function Heading({ text }: { text?: string }) {
  useEffect(() => {
    rememberHeading(text)
  }, [text])
  const words = text?.split(' ') ?? []
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((word, i) => (
          <span key={i}>
            {i > 0 && ' '}
            <span className="word">
              <span className="word-in" style={{ '--w': i } as React.CSSProperties}>
                {word}
              </span>
            </span>
          </span>
        ))}
      </span>
    </>
  )
}
