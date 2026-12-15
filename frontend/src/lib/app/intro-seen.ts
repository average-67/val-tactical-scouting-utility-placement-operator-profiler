const KEY = 'intro-seen'

export function claimIntro() {
  try {
    if (sessionStorage.getItem(KEY) || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return false
    sessionStorage.setItem(KEY, '1')
    return true
  } catch {
    return false
  }
}
