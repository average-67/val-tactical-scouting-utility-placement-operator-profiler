import { rmSync } from 'node:fs'
import { CALLS } from './helpers'

export default function globalSetup() {
  rmSync(CALLS, { force: true })
}
