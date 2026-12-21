import { AgentIcon } from '@/components/shared/agent-icon'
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
  WEAPON_H,
  weaponImage,
  hasWeaponImage,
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

type CastIconProps = { agent: string; ability: string; size: number; className?: string }

// Who cast it and what: the agent's portrait with the ability as a badge on its corner.
export const CastIcon = ({ agent, ability, size, className }: CastIconProps) => (
  <span className={cn('relative inline-grid shrink-0', className)}>
    <AgentIcon name={agent} size={size} className="rounded-none" />
    <span className="absolute -right-1.5 -bottom-1.5 grid place-items-center rounded-xs border border-background bg-foreground p-px">
      <AbilityIcon
        ability={ability}
        size={Math.max(12, Math.round(size / 2.4))}
        className="!bg-background"
      />
    </span>
  </span>
)

type GunFaceProps = { agent: string; weapon?: string; size: number }

// Who fired and with what: the agent's portrait with the gun across its foot.
export const GunFace = ({ agent, weapon, size }: GunFaceProps) => (
  <span className="relative inline-grid shrink-0">
    <AgentIcon name={agent} size={size} className="rounded-none" />
    {weapon && hasWeaponImage(weapon) && (
      <span className="absolute -bottom-1 left-1/2 grid h-3 w-[calc(100%+6px)] -translate-x-1/2 place-items-center rounded-xs bg-foreground">
        <WeaponImage
          weapon={weapon}
          width={Math.min(size, (9 * 512) / WEAPON_H[weapon])}
          className="bg-background"
        />
      </span>
    )}
  </span>
)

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

// A weapon as the API names it: its image, or its name when the catalog has none (an ability).
// A pistol is nearly as tall as wide: its height is capped, so guns of one row look one size.
export const Gun = ({ weapon, width }: { weapon: string; width: number }) =>
  hasWeaponImage(weapon) ? (
    <WeaponImage weapon={weapon} width={Math.min(width, (0.42 * width * 512) / WEAPON_H[weapon])} />
  ) : (
    <span className="text-caption text-muted-foreground">{capitalise(weapon)}</span>
  )
