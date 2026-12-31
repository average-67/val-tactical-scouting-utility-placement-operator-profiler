import { Bento, Tile } from '@/components/shared/layout/bento'
import { NOT_DRAWN } from '@/components/design/game-lists'
import { Spec } from '@/components/design/spec'
import { Advanced, TipCharts } from './tip-charts'
import { TipInfos } from './tip-infos'
import { Edges, TipSamples } from './tip-samples'

export const Tooltips = () => (
  <Bento page="design-tooltips">
    <Tile id="labels" span={12}>
      <Spec
        title="What is this?"
        part="TipBody"
        use="Each card open in place, and live under it, in the game's colours and the neutral ones."
      >
        <TipSamples />
      </Spec>
    </Tile>
    <Tile id="infos" span={12}>
      <Spec title="Who or what is it?" part="TipBody" use="A picture, a name, a few values.">
        <TipInfos />
      </Spec>
    </Tile>
    <Tile id="advanced" span={12}>
      <Spec
        title="Tooltip, advanced"
        part="TipLayer, Columns"
        use="Point along the columns, or go through them with Tab: the card glides from one to the next."
        more={NOT_DRAWN.includes('Columns') ? 'No page of this app draws columns yet.' : undefined}
      >
        <Advanced />
      </Spec>
    </Tile>
    <Tile id="charts" span={12}>
      <Spec title="What is behind the number?" part="TipBody" use="One small chart and its rows.">
        <TipCharts />
      </Spec>
    </Tile>
    <Tile id="edges" span={12}>
      <Spec
        title="Edges, a scrolling box, a link and a button"
        part="TipLayer"
        use="Where the card has little room."
      >
        <Edges />
      </Spec>
    </Tile>
  </Bento>
)
