import { AgentIcon } from '@/components/shared/agent-icon'
import { Tip } from '@/components/shared/hint'
import { capitalise, SIDE_LABEL } from '@/lib/text/format'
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

type SideNameProps = { side: Side }

export const SideName = ({ side }: SideNameProps) => (
  <span className="flex items-center gap-1.5">
    <SideDot side={side} />
    {SIDE_LABEL[side]}
  </span>
)

type MaskProps = { src: string; w: number; h: number; className?: string; label?: string }

function Mask({ src, w, h, className, label, ...props }: MaskProps) {
  const m = `url("${src}")`
  return (
    <span
      {...props}
      role={label ? 'img' : undefined}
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
  )
}

type GlyphProps = MaskProps & { label: string; sub?: string }

function Glyph({ sub, ...mask }: GlyphProps) {
  const { src, w, h, label } = mask
  const picture = <Mask src={src} w={Math.min(48, Math.round((20 * w) / h))} h={20} />
  return (
    <Tip tip={{ title: label, sub, picture, quiet: true }}>
      <Mask {...mask} />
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
    <Tip tip={{ title: name, quiet: true }}>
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
      sub="Role"
      className={cn('bg-muted-foreground', className)}
    />
  ) : null
}

// the pictures of these two are dark, the others are light metal
const shade = (gun: string) =>
  cn(
    'in-data-[theme=light]:brightness-35',
    (gun === Weapon.operator || gun === 'melee') && 'not-in-data-[theme=light]:brightness-200',
  )

type GunArtProps = { gun: string; className?: string }

/** A gun as a picture. It turns while the pointer is on its tile. */
export const GunArt = ({
  gun,
  className = 'absolute inset-0 m-auto w-11/12 max-w-[30rem] [--turn:-12deg]',
}: GunArtProps) => (
  <img
    src={weaponImage(gun)}
    alt=""
    className={cn('turn drop-shadow-[0_10px_12px_rgb(0_0_0/0.45)]', shade(gun), className)}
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
    className={cn('turn bg-foreground', className)}
  />
)

const GunPicture = ({ gun }: { gun: string }) => (
  <img src={weaponImage(gun)} alt="" className={cn('h-5 w-12 object-contain', shade(gun))} />
)

type GunProps = { weapon: string; width: number; name?: string }

/** A gun in a row or a tile, shaded like `GunArt`; `WeaponImage` is its shape alone, for a mark on colour. */
export const Gun = ({ weapon, width, name = capitalise(weapon) }: GunProps) =>
  hasWeaponImage(weapon) ? (
    <Tip tip={{ title: name, picture: <GunPicture gun={weapon} />, quiet: true }}>
      <img
        src={weaponImage(weapon)}
        alt={name}
        width={Math.round(Math.min(width, (0.42 * width * 512) / WEAPON_H[weapon]))}
        className={cn('turn shrink-0', shade(weapon))}
      />
    </Tip>
  ) : (
    <span className="text-caption text-muted-foreground">{capitalise(weapon)}</span>
  )
