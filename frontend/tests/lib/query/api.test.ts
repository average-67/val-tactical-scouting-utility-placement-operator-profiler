import { describe, expect, it } from 'vitest'
import { errorOf } from '@/lib/query/api'

describe('errorOf', () => {
  it('returns code and params of a refusal', () => {
    expect(
      errorOf({ status: 422, data: { code: 'invalid_opponent', params: { reason: 'x' } } }),
    ).toEqual({ code: 'invalid_opponent', params: { reason: 'x' } })
  })

  it('gives an empty answer for a body without code', () => {
    expect(errorOf({ status: 404, data: null })).toEqual({})
  })

  it('is undefined for a success or no answer', () => {
    expect(errorOf({ status: 200, data: { code: 'x' } })).toBeUndefined()
    expect(errorOf(undefined)).toBeUndefined()
  })
})
