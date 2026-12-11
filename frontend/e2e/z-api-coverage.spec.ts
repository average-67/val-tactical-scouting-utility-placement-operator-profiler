import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from './fixtures'
import { APP } from './app'
import { CALLS } from './helpers'

// Runs last (file name) and reads what the earlier tests recorded: every path in the contract must be
// called by some page, or be listed in APP.unusedEndpoints with a reason.
test('every endpoint in the contract is called by some page', async () => {
  const contract = JSON.parse(readFileSync(new URL('../../contract/openapi.json', import.meta.url), 'utf8')) as { paths: Record<string, Record<string, unknown>> }
  const calls = (existsSync(CALLS) ? readFileSync(CALLS, 'utf8') : '').split('\n').filter(Boolean)
  const uncovered: string[] = []
  for (const [path, methods] of Object.entries(contract.paths)) {
    for (const method of Object.keys(methods)) {
      const re = new RegExp(`^${method.toUpperCase()} ${path.replace(/\{[^}]+\}/g, '[^/]+').replace(/\./g, '\\.')}$`)
      const key = `${method.toUpperCase()} ${path}`
      if (!calls.some((c) => re.test(c)) && !(key in APP.unusedEndpoints)) uncovered.push(key)
    }
  }
  expect(uncovered, 'endpoints no page called').toEqual([])
})
