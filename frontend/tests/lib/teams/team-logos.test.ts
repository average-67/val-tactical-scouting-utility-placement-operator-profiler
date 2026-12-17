import { describe, expect, it } from 'vitest'
import { indexLogos } from '@/lib/teams/team-logos'

describe('indexLogos', () => {
  it('pairs a light and a dark file by slug', () => {
    const logos = indexLogos({
      '/src/assets/logos/cloud9.png': '/a.png',
      '/src/assets/logos/cloud9.dark.png': '/b.png',
      '/src/assets/logos-dev/g2-gozen.png': '/c.png',
    })
    expect(logos.get('cloud9')).toEqual({ light: '/a.png', dark: '/b.png' })
    expect(logos.get('g2-gozen')).toEqual({ light: '/c.png' })
  })
})
