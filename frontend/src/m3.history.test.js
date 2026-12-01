// History's totals are the shared stat tile and its month heading is a type role, so all the
// stylesheet still says is the row's two tracks and the heading's role block. The failures worth
// a test are a `.tile` override left behind for a tile History no longer draws, a density or a
// gap or an accent creeping back onto the row, the heading keeping the overline treatment
// (uppercase, the caption ink, the overline tokens), History's two selectors leaking into
// `index.css`, and the shared legacy `.tile`/`.tiles` rules being edited instead of outranked.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = f => readFileSync(resolve(process.cwd(), 'src/' + f), 'utf8')
const base = read('index.css')
const components = read('m3.components.css')

const bare = css => css.replace(/\/\*[\s\S]*?\*\//g, '')
const rules = css => [...bare(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2].trim()])
const unique = (css, sel) => rules(css).filter(([s]) => s === sel).map(([, body]) => body)
// The heading's whole role block, byte for byte: the `headline-s` 24/500 role `.hero-t` ships,
// with the space above the group kept where it was.
const MLABEL = 'font-size:24px;font-weight:var(--m3-type-headline-s-weight-emphasized);letter-spacing:var(--m3-type-headline-s-track);line-height:1.15;margin:14px 2px 8px'

describe('History on its roles', () => {
  it('keeps the totals row to its two tracks and nothing else', () => {
    const row = rules(components).filter(([s]) => s.includes('.hist-tiles'))
    expect(row).toHaveLength(1)
    expect(row[0][1]).toBe('grid-template-columns:1fr 1fr')
  })

  it('leaves no tile rule under the row, in either sheet', () => {
    // a descendant or combinator selector is the shape of the density rules this replaces
    expect(bare(components)).not.toMatch(/\.hist-tiles[ >+~]/)
    expect(base).not.toContain('.hist-tiles')
  })

  it('paints nothing and shouts nothing on the row', () => {
    for (const [selector, body] of rules(components).filter(([s]) => s.includes('.hist-tiles'))) {
      expect(body, selector).not.toMatch(/--acc/)
      expect(body, selector).not.toMatch(/--m3-primary/)
      expect(body, selector).not.toMatch(/!important/)
      expect(body, selector).not.toMatch(/color:/)
      expect(body, selector).not.toMatch(/gap:/)
      expect(body, selector).not.toMatch(/padding/)
      expect(body, selector).not.toMatch(/font-size/)
    }
  })

  it("moves the month heading onto the title role, in the page's own ink", () => {
    expect(unique(components, '.mlabel')).toEqual([MLABEL])
    const heading = unique(components, '.mlabel')[0]
    // the overline treatment retires whole: casing, caption ink, the overline weight and tracking
    expect(heading).not.toMatch(/text-transform/)
    expect(heading).not.toMatch(/color/)
    expect(heading).not.toMatch(/--m3-type-overline/)
    expect(heading).not.toMatch(/!important/)
    expect(base).not.toContain('.mlabel')
  })

  it('leaves the legacy tiles row and tile exactly as they were', () => {
    // History left `.tile`; the workout sheet, the meet sheet and Competitions still draw it
    expect(unique(base, '.tiles'))
      .toEqual(['display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px', 'grid-template-columns:repeat(4,1fr)'])
    expect(unique(base, '.tile')).toEqual(['background:var(--surface);border-radius:var(--r-card);padding:14px'])
    expect(unique(components, '.tiles')).toEqual(['gap:12px'])
    expect(unique(components, '.tile')).toEqual(['border-radius:var(--r-card);padding:18px'])
    expect(unique(components, '.tile .v'))
      .toEqual(['font-size:30px;font-weight:var(--m3-type-display-m-weight-emphasized);letter-spacing:var(--m3-type-display-m-track)'])
  })
})
