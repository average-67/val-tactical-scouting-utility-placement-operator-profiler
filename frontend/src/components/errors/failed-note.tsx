import { Note } from '@/components/shared/layout/block'
import { CODES } from '@/components/errors/error-copy'
import { errorOf } from '@/lib/query/api'

type FailedNoteProps = { res?: { status: number; data: unknown } }

export function FailedNote({ res }: FailedNoteProps) {
  const code = errorOf(res)?.code
  return <Note>{(code && CODES[code]?.text) ?? 'Could not load this. Try again.'}</Note>
}
