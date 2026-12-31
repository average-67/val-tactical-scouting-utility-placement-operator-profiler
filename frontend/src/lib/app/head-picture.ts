import type { TipCard } from '@/lib/stats/tip'

/** One picture laid over the whole banner. */
export type Picture = { image: string; size?: string; at?: string }

/** One of the slices the banner is cut into while nothing is picked. */
export type Slice = Picture & { id: string; tip?: TipCard }

export type HeadPicture = {
  id: string
  pictures?: Picture[]
  slices?: Slice[]
}

const imagesOf = ({ pictures = [], slices = [] }: HeadPicture) =>
  [...pictures, ...slices].map((p) => p.image)

/** Settles when every image can be drawn at once, so that the banner never fades to an empty box. */
export const loaded = (picture: HeadPicture) =>
  Promise.all(
    imagesOf(picture).map((src) => {
      const image = new Image()
      image.src = src
      return image.decode?.().catch(() => {})
    }),
  )
