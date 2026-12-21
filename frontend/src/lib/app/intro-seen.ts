import { stillMotion } from '@/lib/app/motion'
const KEY = 'intro-seen'

export function claimIntro() {
  try {
    if (sessionStorage.getItem(KEY) || stillMotion()) return false
    sessionStorage.setItem(KEY, '1')
    return true
  } catch {
    return false
  }
}
