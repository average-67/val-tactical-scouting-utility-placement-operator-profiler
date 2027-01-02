import { useWinter } from '@/hooks/screen/use-winter'
import { Builder, Chick, Pine, Slider, Snowman } from './figures'
import { Pile } from './pile'
import { Snow } from './snow'

type SceneProps = { place: string; live: boolean }

export const WinterScene = ({ place, live }: SceneProps) => (
  <div className="@container relative h-full">
    <Pine live={live} className="absolute bottom-0 left-[5%]" />
    <Snowman live={live} className="absolute bottom-0 left-[calc(5%+3.625rem)]" />
    <Slider live={live} className="absolute bottom-0" />
    <Chick live={live} className="absolute right-[calc(6%+6.5rem)] bottom-0 hidden @lg:block" />
    <Builder live={live} className="absolute right-[6%] bottom-0" />
    <Pile
      place={place}
      shape="ground"
      rows={8}
      edge={7}
      live={live}
      className="absolute inset-x-0 bottom-0"
    />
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
      className="pointer-events-none absolute inset-x-0 bottom-full h-18 print:hidden"
    >
      <WinterScene place="footer" live={live} />
    </div>
  )
}
