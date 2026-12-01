// The Home row is the shared stat tile on the row's own grid, so all the stylesheet still says is
// the grid and the two densities that keep three tiles across at 360px. The failures worth a test
// are a `.tile` override left behind for a tile Home no longer draws, an override retargeted at
// the primitive for a value the primitive already sets, a fallback that stops stacking below
// 360px, a retargeted padding that lands before the primitive and so loses, and an accent or a
// primary fill creeping into a row of numbers. `index.css` is asserted untouched, as the stat
// tile's own test does.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = f => readFileSync(resolve(process.cwd(), 'src/' + f), 'utf8')
const base = read('index.css')
const components = read('m3.components.css')

const bare = css => css.replace(/\/\*[\s\S]*?\*\//g, '')
// Top-level rules, with a media query kept whole as one item — the row's rule, the query that
// wraps the fallback, and the two retargeted density rules are the block's four.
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
const home = sel => RULES.filter(r => selects(r, sel)).map(([, body]) => body)
const HOME_RULES = RULES.filter(([s, body]) => s.split(',').some(p => p.trim().startsWith('.home-tiles'))
  || (s.startsWith('@media') && body.includes('.home-tiles')))

describe('the Home stat row', () => {
  it('keeps the grid on the row class: three across, two below 360px', () => {
    expect(home('.home-tiles')).toEqual(['grid-template-columns:repeat(3,1fr);gap:8px'])
    const fallback = HOME_RULES.filter(([s]) => s.startsWith('@media'))
    expect(fallback).toHaveLength(1)
    expect(fallback[0][0]).toBe('@media (max-width:359px)')
    expect(fallback[0][1]).toBe('.home-tiles{grid-template-columns:1fr 1fr}')
  })

  it('keeps only the density the 360px fit needs, retargeted at the primitive', () => {
    expect(home('.home-tiles .m3-stat-tile')).toEqual(['padding:12px'])
    expect(home('.home-tiles .m3-stat-tile-l'))
      .toEqual(['font-size:11.5px;gap:4px;white-space:nowrap;overflow:hidden'])
  })

  it('is four rules and nothing else — the primitive already sets the rest', () => {
    expect(HOME_RULES).toHaveLength(4)
    // the deleted overrides: the glyph, the figure size and offset, the context line's size and
    // colour. Each is the primitive's now, so a copy here would be dead.
    expect(bare(components)).not.toMatch(/\.home-tiles \.m3-stat-tile \.icn/)
    expect(bare(components)).not.toMatch(/\.home-tiles \.m3-stat-tile-v/)
    expect(bare(components)).not.toMatch(/\.home-tiles \.m3-stat-tile-s/)
  })

  it('lands the retargeted rules after the primitive, so the row wins', () => {
    const at = sel => RULES.findIndex(r => selects(r, sel))
    expect(at('.m3-stat-tile')).toBeGreaterThan(-1)
    expect(at('.m3-stat-tile-l')).toBeGreaterThan(-1)
    expect(at('.home-tiles .m3-stat-tile')).toBeGreaterThan(at('.m3-stat-tile'))
    expect(at('.home-tiles .m3-stat-tile-l')).toBeGreaterThan(at('.m3-stat-tile-l'))
  })

  it('leaves no `.tile` selector under the row, in either sheet', () => {
    expect(bare(components)).not.toMatch(/\.home-tiles\s+\.tile/)
    expect(bare(base)).not.toMatch(/\.home-tiles\s+\.tile/)
    expect(base).not.toContain('.home-tiles')
  })

  it('paints nothing and shouts nothing: no accent, no primary, no !important', () => {
    for (const [selector, body] of HOME_RULES) {
      expect(body, selector).not.toMatch(/--acc/)
      expect(body, selector).not.toMatch(/--m3-primary/)
      expect(body, selector).not.toMatch(/!important/)
      // the label and context colours are the primitive's role, not a screen's choice
      expect(body, selector).not.toMatch(/color:/)
    }
  })
})
