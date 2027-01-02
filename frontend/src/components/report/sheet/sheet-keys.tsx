import { Ed, KeptTile, SheetTitle, TileList } from '@/components/report/editor/kept'
import type { KeyCard } from '@/components/start/key-tiles'
import { Rate } from './sheet-tiles'

const SHOWN = 3

type KeysProps = { title: string; keys: KeyCard[] }

export function Keys({ title, keys }: KeysProps) {
  return (
    <div className="rp-block">
      <SheetTitle text={title} />
      {keys.length === 0 ? (
        <Ed k="none" text="Too few games for a plan." as="p" className="rp-note mt-3" />
      ) : (
        <ol className="rp-keys">
          <TileList>
            {keys.slice(0, SHOWN).map((x) => (
              <KeptTile
                key={x.k}
                k={x.k}
                label={x.title}
                rate={x.share}
                unit={x.unit}
                tone={x.tone}
                className="rp-aim"
              >
                <span className="rp-aimart" aria-hidden>
                  {x.art}
                </span>
                <Ed k={`${x.k}:title`} text={x.title} as="h3" />
                <Rate share={x.share} unit={x.unit} />
                <Ed k={`${x.k}:why`} text={x.why} as="p" className="rp-note" />
                <Ed k={`${x.k}:plan`} text={x.plan} as="p" className="rp-do" />
              </KeptTile>
            ))}
          </TileList>
        </ol>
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
