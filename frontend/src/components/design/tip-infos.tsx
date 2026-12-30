import { picture, WHO } from './sample'
import { TipFrame } from './tip-samples'

export const TipInfos = () => (
  <div className="mt-5 grid gap-5">
    <TipFrame
      name="Thing with an identity"
      tip={{ title: WHO.name, sub: WHO.role, picture: picture(WHO.name, 36) }}
    />
  </div>
)
