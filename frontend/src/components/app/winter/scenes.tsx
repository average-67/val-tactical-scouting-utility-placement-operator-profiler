import { useId } from 'react'
import { useWinter } from '@/hooks/screen/use-winter'
import { Penguin, Pine, Snowman } from './figures'
import { Snow } from './snow'

const PITCH = 6
const HILL =
  'M0 2C50 4 40 27 110 28H190C300 28 340 17 450 19S600 32 700 29 770 28 830 28H960C985 28 985 12 1000 8V40H0Z'
const LAYERS = [
  { down: 0, dot: 2 },
  { down: 7, dot: 3 },
  { down: 15, dot: 4 },
]

function Drift() {
  const id = useId()
  return (
    <svg aria-hidden className="absolute inset-x-0 bottom-0 h-10 w-full">
      {LAYERS.map(({ down, dot }) => (
        <g key={dot}>
          <pattern
            id={`${id}dots${dot}`}
            width={PITCH}
            height={PITCH}
            patternUnits="userSpaceOnUse"
          >
            <rect width={dot} height={dot} fill="var(--snow)" />
          </pattern>
          <mask id={`${id}hill${dot}`}>
            <svg viewBox="0 0 1000 40" preserveAspectRatio="none" width="100%" height="100%">
              <path d={HILL} transform={`translate(0 ${down})`} fill="white" />
            </svg>
          </mask>
          <rect
            width="100%"
            height="100%"
            fill={`url(#${id}dots${dot})`}
            mask={`url(#${id}hill${dot})`}
          />
        </g>
      ))}
    </svg>
  )
}

export const WinterScene = ({ live }: { live: boolean }) => (
  <div className="relative h-full">
    <Drift />
    <Pine live={live} className="absolute bottom-2 left-[7%]" />
    <Penguin live={live} className="absolute right-[calc(9%+52px)] bottom-2" />
    <Snowman live={live} className="absolute right-[9%] bottom-2" />
  </div>
)

export function SidebarSky() {
  const { live } = useWinter()
  if (!live) return null
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 [--snow:var(--snow-shade)]">
      <Snow boxed />
    </div>
  )
}

export function FooterWinter() {
  const { on, live } = useWinter()
  if (!on) return null
  return (
    <div
      data-winter="footer"
      className="pointer-events-none absolute inset-x-0 bottom-full h-[72px] print:hidden"
    >
      <WinterScene live={live} />
    </div>
  )
}
