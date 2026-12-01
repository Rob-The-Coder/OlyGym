// Stats' figures are a stylesheet contract: happy-dom lays nothing out, so the sheets are what a
// test can read. The failures worth pinning are the effort summaries drifting off the tiles'
// `title-l` role, the new rule quietly repainting or winning by force, the old `.stat-v`, `.tiles`
// and `.tile` being edited instead of outranked, the display figure losing its role, and a density
// rule appearing for the tile row that the screen never asked for.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = f => readFileSync(resolve(process.cwd(), 'src/' + f), 'utf8')
const base = read('index.css')
const components = read('m3.components.css')

const bare = css => css.replace(/\/\*[\s\S]*?\*\//g, '')
const rules = css => [...bare(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]])
const unique = (css, sel) => rules(css).filter(([s]) => s === sel).map(([, body]) => body)
const all = [...rules(base), ...rules(components)]

describe('Stats figures on their roles', () => {
  it('puts the effort summaries on the tiles\' title-l role, and nothing else', () => {
    const statv = unique(components, '.stat-v')
    expect(statv).toHaveLength(1)
    expect(statv[0]).toMatch(/font-size:\s*22px/)
    expect(statv[0]).toMatch(/font-weight:\s*var\(--m3-type-title-l-weight-emphasized\)/)
    expect(statv[0]).toMatch(/letter-spacing:\s*var\(--m3-type-title-l-track\)/)
    expect(statv[0]).toMatch(/line-height:\s*1\.1/)
    // a role change only: the yellow and the placement stay where they are
    expect(statv[0]).not.toMatch(/color/)
    expect(statv[0]).not.toMatch(/!important/)
    expect(statv[0]).not.toMatch(/transform/)
  })

  it('leaves index.css\'s one-off .stat-v defined and outranked', () => {
    const legacy = unique(base, '.stat-v')
    expect(legacy).toHaveLength(1)
    expect(legacy[0]).toMatch(/font-size:\s*26px/)
    expect(legacy[0]).toMatch(/font-weight:\s*600/)
    expect(legacy[0]).toMatch(/letter-spacing:\s*-\.026em/)
    expect(legacy[0]).toMatch(/line-height:\s*1\.1/)
  })

  it('leaves the legacy tiles row and tile exactly as they were', () => {
    const tiles = unique(base, '.tiles')
    expect(tiles[0]).toBe('display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px')
    // two up by default, four up only where there is room
    expect(tiles).toEqual(['display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px', 'grid-template-columns:repeat(4,1fr)'])
    expect(unique(base, '.tile')).toEqual(['background:var(--surface);border-radius:var(--r-card);padding:14px'])
    expect(unique(base, '.tile .v')).toEqual(['font-size:26px;font-weight:600;letter-spacing:-.026em;margin-top:5px;line-height:1.1'])
    expect(unique(components, '.tiles')).toEqual(['gap:12px'])
    expect(unique(components, '.tile')).toEqual(['border-radius:var(--r-card);padding:18px'])
  })

  it('keeps the best total on the display-s role', () => {
    const big = unique(components, '.card .big')
    expect(big).toHaveLength(1)
    expect(big[0]).toMatch(/font-size:\s*36px/)
    expect(big[0]).toMatch(/font-weight:\s*var\(--m3-type-display-s-weight-emphasized\)/)
    expect(big[0]).toMatch(/letter-spacing:\s*var\(--m3-type-display-s-track\)/)
  })

  it('adds no tile rule to either sheet and no density rule for the row', () => {
    expect(bare(base)).not.toMatch(/m3-stat-tile/)
    expect(all.some(([s]) => s.includes('.tiles') && s.includes('m3-stat-tile'))).toBe(false)
  })
})
