import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { usePin } from '@/hooks/use-pin'

describe('usePin', () => {
  it('holds a pin while the filters stay the same', () => {
    const { result } = renderHook(({ d }) => usePin(d), { initialProps: { d: ['a', 'b'] } })
    act(() => result.current[1]('x'))
    expect(result.current[0]).toBe('x')
  })

  it('drops the pin when a filter changes, and does not bring it back', async () => {
    const { result, rerender } = renderHook(({ d }) => usePin(d), { initialProps: { d: ['a'] } })
    act(() => result.current[1]('x'))
    rerender({ d: ['b'] })
    expect(result.current[0]).toBeUndefined()
    await act(async () => {})
    rerender({ d: ['a'] })
    expect(result.current[0]).toBeUndefined()
  })

  it('clears the pin with no id', () => {
    const { result } = renderHook(() => usePin(['a']))
    act(() => result.current[1]('x'))
    act(() => result.current[1]())
    expect(result.current[0]).toBeUndefined()
  })

  it('renders once per filter change when nothing is pinned', () => {
    let renders = 0
    const { rerender } = renderHook(({ d }) => (renders++, usePin(d)), {
      initialProps: { d: ['a'] },
    })
    rerender({ d: ['b'] })
    expect(renders).toBe(2)
  })
})
