import { useWinter } from '@/hooks/use-winter'
import { Snow } from '@/components/app/snow'
import { Pine, Snowman } from './figures'
import { Pile } from './pile'

const LEFT = { peak: 5, reach: 52, deep: 3.1, seed: 1 }
const RIGHT = { peak: 17, reach: 40, deep: 3.2, seed: 4 }
const SMALL = { peak: 4, reach: 26, deep: 2.6, seed: 2 }

/** On the page head: a drift on each corner, and the snowman. */
export function HeadWinter() {
  const { on, live } = useWinter()
  if (!on) return null
  const corner = 'absolute top-0 w-1/2 max-w-[450px]'
  return (
    <div
      data-winter="head"
      className="pointer-events-none absolute -inset-x-[3px] -top-6 z-[1] h-0 print:hidden"
    >
      <Pile
        shape={LEFT}
        rows={14}
        edge={8}
        live={live}
        className={`${corner} left-0 hidden sm:block`}
      />
      <Pile
        shape={RIGHT}
        corner="right"
        rows={14}
        edge={8}
        live={live}
        className={`${corner} right-0`}
      />
      <Snowman live={live} className="absolute top-0 right-9 hidden lg:block" />
    </div>
  )
}

/** On the team card of the sidebar. The card is one link, so this snow is only to look at. */
export function CardWinter() {
  const { on } = useWinter()
  if (!on) return null
  return (
    <Pile
      shape={SMALL}
      corner="right"
      rows={9}
      edge={4}
      live={false}
      className="absolute inset-x-0 -top-3 z-[1] print:hidden"
    />
  )
}

/** In the free space at the foot of the sidebar; it goes when the space is too low for a tree. */
export function SidebarWinter({ rail = false }: { rail?: boolean }) {
  const { on, live } = useWinter()
  if (!on) return null
  return (
    <div
      data-winter="sidebar"
      className="pointer-events-none relative -mx-3 -mt-6 -mb-4 flex min-h-0 flex-1 items-end [container-type:size]"
    >
      <div className="relative hidden h-[min(100%,190px)] w-full overflow-hidden [--snow:var(--snow-shade)] [@container(min-height:84px)]:block">
        {live && <Snow boxed />}
        {rail ? (
          <Pine young live={live} className="absolute bottom-[3px] left-4" />
        ) : (
          <>
            <Pine live={live} className="absolute bottom-[3px] left-5" />
            <Pine young live={live} className="absolute bottom-0 left-[66px]" />
            <Pine young live={live} className="absolute right-7 bottom-[3px]" />
          </>
        )}
        <Pile
          shape="ground"
          rows={8}
          edge={7}
          live={live}
          className="absolute inset-x-0 bottom-0"
        />
      </div>
    </div>
  )
}

/** On top of the footer, at the end of every page. */
export function FooterWinter() {
  const { on, live } = useWinter()
  if (!on) return null
  return (
    <div
      data-winter="footer"
      className="pointer-events-none absolute inset-x-0 bottom-full h-[60px] print:hidden"
    >
      <Pine live={live} className="absolute bottom-0 left-[6%]" />
      <Pine young live={live} className="absolute bottom-[3px] left-[calc(6%+42px)]" />
      <Pine young live={live} className="absolute right-[18%] bottom-[3px] hidden sm:block" />
      <Pine live={live} className="absolute right-[calc(18%-48px)] bottom-0 hidden sm:block" />
      <Snowman live={live} className="absolute bottom-3 left-[62%] hidden sm:block" />
      <Pile shape="ground" rows={8} edge={7} live={live} className="absolute inset-x-0 bottom-0" />
    </div>
  )
}
