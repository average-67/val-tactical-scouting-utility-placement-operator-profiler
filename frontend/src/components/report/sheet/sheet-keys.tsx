import { Ed, SheetTitle } from '@/components/report/editor/kept'
import type { KeyCard } from '@/components/start/key-tiles'
import { Plus, Tile, Tiles } from './sheet-tiles'

type KeysProps = { title: string; keys: KeyCard[] }

export function Keys({ title, keys }: KeysProps) {
  return (
    <div className="rp-block rp-keys">
      <SheetTitle text={title} />
      {keys.length === 0 ? (
        <Ed k="none" text="Too few games for a plan." as="p" className="rp-note mt-3" />
      ) : (
        <Tiles>
          {keys.map(({ next, ...x }) => (
            <Tile
              key={x.k}
              k={x.k}
              art={x.art}
              label={x.verb}
              name={x.title}
              sub={x.counts}
              rate={x.share}
              unit={x.unit}
            >
              {next && (
                <Plus
                  icon={x.nextArt}
                  note={next.note}
                  text={next.title}
                  share={next.share}
                  unit={x.unit}
                />
              )}
            </Tile>
          ))}
        </Tiles>
      )}
    </div>
  )
}

type NotesProps = { title: string; parts: string[] }

export function Notes({ title, parts }: NotesProps) {
  return (
    <div className="rp-block">
      <SheetTitle text={title} />
      <div className="rp-notes">
        {parts.map((part) => (
          <section key={part}>
            <Ed k={`part:${part}`} text={part} as="h3" />
            <Ed k={`note:${part}`} text="" as="p" blank="Write here" className="rp-lines" />
          </section>
        ))}
      </div>
    </div>
  )
}
