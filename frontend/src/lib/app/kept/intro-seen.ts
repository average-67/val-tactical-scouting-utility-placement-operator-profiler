import { stillMotion } from '@/lib/app/motion/motion'
import { readStored, writeStored } from '@/lib/app/kept/storage'
const KEY = 'intro-seen'

export function claimIntro() {
  if (readStored(KEY, true) !== null || stillMotion()) return false
  return writeStored(KEY, '1', true)
}
