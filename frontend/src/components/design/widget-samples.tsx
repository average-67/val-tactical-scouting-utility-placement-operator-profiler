import { GraphSamples } from './graph-samples'
import { PictureSamples } from './picture-samples'
import { ShareSamples } from './share-samples'

/** Every way to draw a number: one look per job, the same in both apps. */
export const WidgetSamples = () => (
  <>
    <ShareSamples />
    <GraphSamples />
    <PictureSamples />
  </>
)
