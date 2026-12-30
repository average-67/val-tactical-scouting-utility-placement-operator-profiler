import { picture } from './sample'
import { TipFrame } from './tip-samples'

export const TipInfos = () => (
  <div className="mt-5 grid gap-5">
    <TipFrame
      name="Thing with an identity"
      tip={{ title: 'Omen', sub: 'Controller', picture: picture('Omen', 36) }}
    />
  </div>
)
