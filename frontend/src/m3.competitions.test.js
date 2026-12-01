// Competitions' bests are the shared stat tile on the row's own grid, and the two meet sheets
// still draw `.tile` under that same `.meet-tiles` row, so the stylesheet carries both densities
// on purpose until §15.10 item 16 gives the sheets their pass. The failures worth a test are the
// sheets' `.tile` rules being retargeted or deleted (that would silently restyle two sheets), a
// `.tile` override left behind for the screen, an override retargeted at the primitive for a value
// the primitive already sets, a fallback that stops stacking below 360px, the screen's density
// landing before the primitive, and an accent or a primary fill creeping into a row of numbers.
// `index.css` is asserted untouched, as the stat tile's own test does.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = f => readFileSync(resolve(process.cwd(), 'src/' + f), 'utf8')
const base = read('index.css')
const components = read('m3.components.css')

const bare = css => css.replace(/\/\*[\s\S]*?\*\//g, '')
// Top-level rules, with a media query kept whole as one item — the row's rule, the query that
// wraps the fallback, the sheets' five `.tile` rules and the screen's two density rules are the
// block's nine.
const topLevel = css => {
  const out = []
  let i = 0
  while (i < css.length) {
    const open = css.indexOf('{', i)
    if (open === -1) break
    const selector = css.slice(i, open).trim()
    let depth = 0, at = open
    for (; at < css.length; at++) {
      if (css[at] === '{') depth++
      else if (css[at] === '}' && --depth === 0) break
    }
    out.push([selector, css.slice(open + 1, at).trim()])
    i = at + 1
  }
  return out
}
const RULES = topLevel(bare(components))
const selects = (rule, sel) => rule[0].split(',').map(x => x.trim()).includes(sel)
const meet = sel => RULES.filter(r => selects(r, sel)).map(([, body]) => body)
const MEET_RULES = RULES.filter(([s, body]) => s.split(',').some(p => p.trim().startsWith('.meet-tiles'))
  || (s.startsWith('@media') && body.includes('.meet-tiles')))

describe('the Competitions stat row', () => {
  it('keeps the grid on the row class: three across, two below 360px', () => {
    expect(meet('.meet-tiles')).toEqual(['grid-template-columns:repeat(3,1fr);gap:8px'])
    const fallback = MEET_RULES.filter(([s]) => s.startsWith('@media'))
    expect(fallback).toHaveLength(1)
    expect(fallback[0][0]).toBe('@media (max-width:359px)')
    expect(fallback[0][1]).toBe('.meet-tiles{grid-template-columns:1fr 1fr}')
  })

  it('keeps the two meet sheets\' `.tile` density exactly as it ships', () => {
    // The meet sheet (sheets.jsx:2279) and its detail (:2334) still render these, so every one of
    // them is the sheets' contract, not the screen's.
    expect(meet('.meet-tiles .tile')).toEqual(['padding:12px'])
    expect(meet('.meet-tiles .tile .l')).toEqual(['font-size:11.5px;gap:4px;white-space:nowrap;overflow:hidden'])
    expect(meet('.meet-tiles .tile .l .icn')).toEqual(['font-size:14px'])
    expect(meet('.meet-tiles .tile .v')).toEqual(['font-size:22px;margin-top:4px'])
    expect(meet('.meet-tiles .tile .s')).toEqual(['font-size:11.5px;color:var(--m3-on-surface-variant)'])
  })

  it('draws the screen\'s density against the primitive, and nothing else', () => {
    // `min-width:auto` is the one value beyond Home's density, and it is the `.tile` row's own
    // sizing: the primitive's `min-width:0` makes the three tracks equal, which clips
    // `Clean & jerk` at 360px by 7px, while the old `.tile` let the middle track widen to 111px
    // and fit. Everything else the primitive already sets, so nothing else is written here.
    expect(meet('.meet-tiles .m3-stat-tile')).toEqual(['padding:12px;min-width:auto'])
    expect(meet('.meet-tiles .m3-stat-tile-l'))
      .toEqual(['font-size:11.5px;gap:4px;white-space:nowrap;overflow:hidden'])
    // the primitive already sets the glyph, the figure and the context line; a copy here is dead
    expect(bare(components)).not.toMatch(/\.meet-tiles \.m3-stat-tile \.icn/)
    expect(bare(components)).not.toMatch(/\.meet-tiles \.m3-stat-tile-v/)
    expect(bare(components)).not.toMatch(/\.meet-tiles \.m3-stat-tile-s/)
  })

  it('is nine rules and nothing else', () => {
    expect(MEET_RULES).toHaveLength(9)
  })

  it('lands the screen\'s density after the primitive, so the row wins', () => {
    const at = sel => RULES.findIndex(r => selects(r, sel))
    expect(at('.m3-stat-tile')).toBeGreaterThan(-1)
    expect(at('.m3-stat-tile-l')).toBeGreaterThan(-1)
    expect(at('.meet-tiles .m3-stat-tile')).toBeGreaterThan(at('.m3-stat-tile'))
    expect(at('.meet-tiles .m3-stat-tile-l')).toBeGreaterThan(at('.m3-stat-tile-l'))
  })

  it('leaves the legacy sheet alone', () => {
    expect(base).not.toContain('.meet-tiles')
  })

  it('paints nothing and shouts nothing: no accent, no primary, no !important', () => {
    for (const [selector, body] of MEET_RULES) {
      if (!selector.includes('.m3-stat-tile')) continue
      expect(body, selector).not.toMatch(/--acc/)
      expect(body, selector).not.toMatch(/--m3-primary/)
      expect(body, selector).not.toMatch(/!important/)
      // the label and context colours are the primitive's role, not a screen's choice
      expect(body, selector).not.toMatch(/color:/)
    }
  })
})
