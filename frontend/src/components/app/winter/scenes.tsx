import { useWinter } from '@/hooks/use-winter'
import { Snow } from '@/components/app/snow'
import { Boombox, City, Penguin, Pine, Sign, Snowman } from './figures'
import { Pile } from './pile'

const LEFT = { peak: 12, reach: 42, deep: 5, seed: 1 }
const RIGHT = { peak: 19, reach: 38, deep: 5, seed: 4 }
const SMALL = { peak: 9, reach: 22, deep: 3.4, seed: 2 }
const TINY = { peak: 2, reach: 4, deep: 2.2, seed: 1 } // beside the logo of the narrow sidebar

/** On the page head: a drift on each corner, the snowman and his penguins. */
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
        place="head-left"
        shape={LEFT}
        rows={14}
        edge={8}
        live={live}
        className={`${corner} left-0 hidden sm:block`}
      />
      <Pile
        place="head-right"
        shape={RIGHT}
        corner="right"
        rows={14}
        edge={8}
        live={live}
        className={`${corner} right-0`}
      />
      <Snowman live={live} className="absolute -top-[4px] right-9 hidden lg:block" />
      <Penguin as="chick" live={live} className="absolute top-[8px] right-[9px] hidden lg:block" />
      <Penguin live={live} className="absolute -top-[4px] right-[108px] hidden lg:block" />
    </div>
  )
}

/** On the team card of the sidebar. The card is one link: only its top edge gives way to the snow. */
export function CardWinter({ rail = false }: { rail?: boolean }) {
  const { on, live } = useWinter()
  if (!on) return null
  return (
    <Pile
      key={rail ? 'rail' : 'open'}
      place={rail ? 'card-rail' : 'card'}
      shape={rail ? TINY : SMALL}
      corner="right"
      rows={9}
      edge={4}
      live={live}
      boxed
      className="absolute inset-x-0 -top-3 z-[1] print:hidden"
    />
  )
}

/** The sidebar has its own sky: it covers the snow behind the page. */
export function SidebarSky() {
  const { live } = useWinter()
  if (!live) return null
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 [--snow:var(--snow-shade)]">
      <Snow boxed />
    </div>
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
      <div className="relative hidden h-[min(100%,190px)] w-full overflow-hidden [@container(min-height:84px)]:block">
        {rail ? (
          <Pine young live={live} boxed className="absolute bottom-0 left-4" />
        ) : (
          <>
            <City className="absolute inset-x-0 bottom-0" />
            <Pine live={live} boxed className="absolute bottom-0 left-5" />
            <Pine young live={live} boxed className="absolute bottom-[3px] left-[66px]" />
            <Penguin as="chick" live={live} className="absolute bottom-[6px] left-[118px]" />
            <Pine young live={live} boxed className="absolute right-7 bottom-[8px]" />
          </>
        )}
        <Pile
          place="sidebar"
          shape="ground"
          rows={8}
          edge={7}
          live={live}
          boxed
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
      <City className="absolute inset-x-0 bottom-0" />
      <Pine live={live} className="absolute bottom-0 left-[6%]" />
      <Pine young live={live} className="absolute bottom-[5px] left-[calc(6%+42px)]" />
      <Sign live={live} className="absolute bottom-[6px] left-[24%] hidden sm:block" />
      <Pine young live={live} className="absolute right-[18%] bottom-[9px] hidden sm:block" />
      <Pine live={live} className="absolute right-[calc(18%-48px)] bottom-0 hidden sm:block" />
      <Penguin
        as="cool"
        live={live}
        className="absolute bottom-[10px] left-[34%] hidden sm:block"
      />
      <Boombox
        live={live}
        className="absolute bottom-[15px] left-[calc(34%+34px)] hidden sm:block"
      />
      <Penguin
        as="rain"
        live={live}
        className="absolute bottom-[10px] left-[48%] hidden sm:block"
      />
      <Snowman live={live} className="absolute bottom-[10px] left-[62%] hidden sm:block" />
      <Penguin
        live={live}
        className="absolute bottom-[10px] left-[calc(62%+46px)] hidden sm:block"
      />
      <Pile
        place="footer"
        shape="ground"
        rows={8}
        edge={7}
        live={live}
        className="absolute inset-x-0 bottom-0"
      />
    </div>
  )
}
