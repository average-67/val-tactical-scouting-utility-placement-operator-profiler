import type { TipCard } from '@/lib/stats/tip'

export type Picture = { image: string; size?: string; at?: string }

export type Slice = Picture & { id: string; tip?: TipCard }

export type HeadPicture = {
  id: string
  pictures?: Picture[]
  slices?: Slice[]
}

const imagesOf = ({ pictures = [], slices = [] }: HeadPicture) =>
  [...pictures, ...slices].map((p) => p.image)

export const loaded = (picture: HeadPicture) =>
  Promise.all(
    imagesOf(picture).map((src) => {
      const image = new Image()
      image.src = src
      return image.decode?.().catch(() => {})
    }),
  )
