import { useId } from 'react'
import { useWinter } from '@/hooks/screen/use-winter'
import { snowGround } from '@/lib/app/winter/lying-snow'
import { FINE } from '@/lib/app/winter/winter-art'
import { Builder, Chick, Pine, Slider, Snowman } from './figures'
import { Snow } from './snow'
import { SnowBed } from './snow-bed'
import { Sprite } from './sprite'

const GROUND = snowGround(240, 10)

function Ground({ live }: { live: boolean }) {
  const id = useId()
  const [wide, high] = [GROUND[0].length * FINE, GROUND.length * FINE]
  return (
    <SnowBed live={live} width="100%" height={high} className="absolute inset-x-0 bottom-0">
      <pattern id={id} width={wide} height={high} patternUnits="userSpaceOnUse">
        <Sprite rows={GROUND} />
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </SnowBed>
  )
}

export const WinterScene = ({ live }: { live: boolean }) => (
  <div className="@container relative h-full">
    <Ground live={live} />
    <Pine live={live} className="absolute bottom-2 left-[5%]" />
    <Snowman live={live} className="absolute bottom-2 left-[calc(5%+58px)]" />
    <Slider live={live} className="absolute bottom-2 left-[40%]" />
    <Chick live={live} className="absolute right-[calc(6%+104px)] bottom-2 hidden @lg:block" />
    <Builder live={live} className="absolute right-[6%] bottom-2" />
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
