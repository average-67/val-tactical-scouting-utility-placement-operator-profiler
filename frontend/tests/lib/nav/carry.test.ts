import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rememberMyTeam, useMyTeam } from '@/lib/nav/carry'

const mine = () => renderHook(() => useMyTeam())
const remember = (slug: string) => act(() => rememberMyTeam(slug))

afterEach(() => {
  vi.restoreAllMocks()
  act(() => rememberMyTeam(''))
})

describe('the remembered team', () => {
  it('reads back what was stored', () => {
    const { result } = mine()
    remember('cloud9')
    expect(result.current).toBe('cloud9')
    remember('')
    expect(result.current).toBe('')
  })

  it('keeps the team when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const { result } = mine()
    remember('sentinels')
    expect(result.current).toBe('sentinels')
    remember('')
    expect(result.current).toBe('')
  })
})
