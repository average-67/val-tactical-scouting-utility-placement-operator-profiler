import { APP } from '@/lib/game/app'

export const unitCount = (n: number) => `${n} ${n === 1 ? APP.unit.slice(0, -1) : APP.unit}`
