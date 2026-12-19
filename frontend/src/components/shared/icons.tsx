import { Tip } from '@/components/shared/hint'
import { capitalise } from '@/lib/text/format'
import { abilityTitle } from '@/lib/map/layer'
import { cn } from '@/lib/utils'
import {
  ABILITIES,
  abilityIcon,
  ROLE_NAME,
  roleIcon,
  roleOf,
  weaponImage,
} from '@/lib/game/val-assets'
import { Side, Weapon } from '@/api/generated'

type SideDotProps = { side: string }

export const SideDot = ({ side }: SideDotProps) => (
  <span
    className={cn(
      'size-2 shrink-0 rounded-full',
      side === Side.attacker ? 'bg-side-1' : 'bg-side-2',
    )}
  />
)

type GlyphProps = {
  src: string
  w: number
  h: number
  label: string
  className?: string
}

function Glyph({ src, w, h, label, className }: GlyphProps) {
  const m = `url("${src}")`
  return (
    <Tip tip={label}>
      <span
        role="img"
        aria-label={label}
        className={cn('inline-block shrink-0 bg-foreground', className)}
        style={{
          width: w,
          height: h,
          maskImage: m,
          WebkitMaskImage: m,
          maskSize: 'contain',
          WebkitMaskSize: 'contain',
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
          maskPosition: 'center',
          WebkitMaskPosition: 'center',
        }}
      />
    </Tip>
  )
}

type AbilityIconProps = {
  ability: string
  size?: number
  className?: string
}

export function AbilityIcon({ ability, size = 22, className }: AbilityIconProps) {
  const name = abilityTitle(ability)
  return ABILITIES.has(ability) ? (
    <Glyph
      src={abilityIcon(ability)}
      w={size}
      h={size}
      label={name}
      className={cn('bg-muted-foreground', className)}
    />
  ) : (
    <Tip tip={name}>
      <span
        className="inline-grid shrink-0 place-items-center rounded-sm bg-secondary text-caption text-muted-foreground"
        style={{ width: size, height: size }}
      >
        {name[0]}
      </span>
    </Tip>
  )
}

type RoleIconProps = {
  agent: string
  size?: number
  className?: string
}

export function RoleIcon({ agent, size = 18, className }: RoleIconProps) {
  const r = roleOf(agent)
  return r ? (
    <Glyph
      src={roleIcon(r)}
      w={size}
      h={size}
      label={ROLE_NAME[r]}
      className={cn('bg-muted-foreground', className)}
    />
  ) : null
}

type RoleGlyphProps = { role: keyof typeof ROLE_NAME; size?: number }

export const RoleGlyph = ({ role, size = 18 }: RoleGlyphProps) => (
  <Glyph
    src={roleIcon(role)}
    w={size}
    h={size}
    label={ROLE_NAME[role]}
    className="bg-muted-foreground"
  />
)

const WEAPON_H = { operator: 104, outlaw: 109, marshal: 89, odin: 139, judge: 150 } as const

type WeaponImageProps = {
  weapon?: keyof typeof WEAPON_H
  width?: number
  className?: string
}

export const WeaponImage = ({
  weapon = Weapon.operator,
  width = 260,
  className,
}: WeaponImageProps) => (
  <Glyph
    src={weaponImage(weapon)}
    w={width}
    h={Math.round((width * WEAPON_H[weapon]) / 512)}
    label={capitalise(weapon)}
    className={cn('bg-foreground', className)}
  />
)
