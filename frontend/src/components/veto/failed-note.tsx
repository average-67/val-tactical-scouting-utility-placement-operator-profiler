import { Note } from '@/components/shared/layout'
import { CODES } from '@/components/errors/error-copy'
import { errorOf } from '@/lib/query/api'

export function FailedNote({ res }: { res: { status: number; data: unknown } }) {
  const code = errorOf(res)?.code
  return <Note>{(code && CODES[code]?.text) ?? 'Could not load this. Try again.'}</Note>
}
