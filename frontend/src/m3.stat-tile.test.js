// The stat tile is a stylesheet contract as much as a component: happy-dom lays nothing out, so the
// CSS is what a test can read. The failures worth pinning are a tile that lays out a row instead of
// taking the row's cell, a figure that drifted off `title-l` or a lead that half-applies, a context
// line that grows the tile instead of ellipsising, a press answer invented instead of the shared
// state layer, and a hover or focus layer copied rather than joined. `index.css` is asserted
// untouched: `.tile` stays as it is, and this tile is not a variant of it.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = f => readFileSync(resolve(process.cwd(), 'src/' + f), 'utf8')
const base = read('index.css')
const components = read('m3.components.css')
const ui = read('components/ui.jsx')

const bare = css => css.replace(/\/\*[\s\S]*?\*\//g, '')
const rules = css => [...bare(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]])
const unique = (css, sel) => rules(css).filter(([s]) => s === sel).map(([, body]) => body)
const decls = (css, sel) => unique(css, sel).join(';')
// The selector list a rule shares with its neighbours, trimmed and split.
const selectorList = needle => {
  const found = rules(components).find(([s]) => s.split(',').map(x => x.trim()).includes(needle))
  return found && found[0].split(',').map(x => x.trim())
}

const TILE = '.m3-stat-tile'
const LABEL = TILE + '-l'
const FIGURE = TILE + '-v'
const LEAD = TILE + '-v-lead'
const META = TILE + '-s'
// Every rule that paints the tile, its state layers included.
const own = rules(components).filter(([s]) => s.split(',').some(part => part.trim().startsWith(TILE)))

describe('the stat tile', () => {
  it('is the tile box on the large shape, and it never lays out a row', () => {
    const tile = unique(components, TILE)
    expect(tile).toHaveLength(1)
    const rule = tile[0]
    expect(rule).toMatch(/background:\s*var\(--surface\)/)
    expect(rule).toMatch(/border-radius:\s*var\(--m3-shape-l\)/)
    expect(rule).toMatch(/padding:\s*18px/)
    // a grid item's default min-width would let the context line widen the cell
    expect(rule).toMatch(/min-width:\s*0/)
    expect(rule).toMatch(/transition:\s*background var\(--fast\)/)
    // the row's grid stays with the row class; this tile is one stacked box
    expect(rule).not.toMatch(/display:\s*grid/)
    expect(rule).not.toMatch(/grid-template-columns/)
    expect(rule).not.toMatch(/display:\s*flex/)
  })

  it('sets the label in the label-m role, with a 14px glyph in front of it', () => {
    const label = unique(components, LABEL)
    expect(label).toHaveLength(1)
    expect(label[0]).toMatch(/color:\s*var\(--label-2\)/)
    expect(label[0]).toMatch(/font-size:\s*12px/)
    expect(label[0]).toMatch(/font-weight:\s*var\(--m3-type-label-m-weight\)/)
    expect(label[0]).toMatch(/letter-spacing:\s*var\(--m3-type-label-m-track\)/)
    expect(label[0]).toMatch(/display:\s*flex/)
    expect(label[0]).toMatch(/align-items:\s*center/)
    expect(label[0]).toMatch(/gap:\s*5px/)

    const glyph = unique(components, LABEL + ' .icn')
    expect(glyph).toHaveLength(1)
    expect(glyph[0]).toMatch(/font-size:\s*14px/)
    expect(glyph[0]).toMatch(/color:\s*var\(--label\)/)
  })

  it('sets the figure in title-l and follows it with the one display-s lead', () => {
    const figure = unique(components, FIGURE)
    expect(figure).toHaveLength(1)
    expect(figure[0]).toMatch(/font-size:\s*22px/)
    expect(figure[0]).toMatch(/font-weight:\s*var\(--m3-type-title-l-weight-emphasized\)/)
    expect(figure[0]).toMatch(/letter-spacing:\s*var\(--m3-type-title-l-track\)/)
    expect(figure[0]).toMatch(/line-height:\s*1\.1/)
    expect(figure[0]).toMatch(/margin-top:\s*5px/)

    const lead = unique(components, LEAD)
    expect(lead).toHaveLength(1)
    expect(lead[0]).toMatch(/font-size:\s*36px/)
    expect(lead[0]).toMatch(/font-weight:\s*var\(--m3-type-display-s-weight-emphasized\)/)
    expect(lead[0]).toMatch(/letter-spacing:\s*var\(--m3-type-display-s-track\)/)
    // the lead restates the whole role, so it cannot half-apply
    expect(lead[0]).toMatch(/font-weight:/)
    expect(lead[0]).toMatch(/letter-spacing:/)

    // the variant has to come after the base for its size to win
    const order = rules(components)
    const baseAt = order.findIndex(([s]) => s === FIGURE)
    const leadAt = order.findIndex(([s]) => s === LEAD)
    expect(baseAt).toBeGreaterThan(-1)
    expect(leadAt).toBeGreaterThan(baseAt)
  })

  it('keeps the context to the one ellipsised line', () => {
    const meta = unique(components, META)
    expect(meta).toHaveLength(1)
    expect(meta[0]).toMatch(/color:\s*var\(--label-2\)/)
    expect(meta[0]).toMatch(/font-size:\s*11\.5px/)
    expect(meta[0]).toMatch(/margin-top:\s*2px/)
    expect(meta[0]).toMatch(/white-space:\s*nowrap/)
    expect(meta[0]).toMatch(/overflow:\s*hidden/)
    expect(meta[0]).toMatch(/text-overflow:\s*ellipsis/)
  })

  it('answers a press and joins the existing hover layer instead of copying it', () => {
    const press = unique(components, TILE + '.tappable:active')
    expect(press).toHaveLength(1)
    expect(press[0]).toMatch(/background:\s*color-mix\(in srgb,var\(--label\) var\(--m3-state-press\),transparent\)/)

    // the layer `.tile.tappable` and `.item` already share, not a second copy of it
    const hover = selectorList('.btn:hover')
    expect(hover).toContain(TILE + '.tappable:hover')
    expect(hover).toEqual(expect.arrayContaining(['.item:hover', '.tile.tappable:hover']))
    const copies = rules(components).filter(([s]) => s.split(',').map(x => x.trim()).includes(TILE + '.tappable:hover'))
    expect(copies).toHaveLength(1)

    // the focus treatment stays index.css's global ring, as it is for `.tile`
    expect(selectorList('.lrow.tap:focus-visible')).not.toContain(TILE + ':focus-visible')
  })

  it('does not move on press, never shouts, and is never accent-filled', () => {
    expect(own.length).toBeGreaterThanOrEqual(7)
    for (const [selector, body] of own) {
      expect(body, selector).not.toMatch(/transform/)
      expect(body, selector).not.toMatch(/!important/)
      expect(body, selector).not.toMatch(/--acc/)
      expect(body, selector).not.toMatch(/--m3-primary/)
    }
  })

  it('passes the tone into the figure from the component, with no size of its own', () => {
    const source = ui.slice(ui.indexOf('export function StatTile'))
    expect(source).toMatch(/style=\{tone \? \{ color: tone \} : undefined\}/)
    // the size and the weight are the stylesheet's, never the component's
    expect(source).not.toMatch(/fontSize/)
    expect(source).not.toMatch(/fontWeight/)
    // and the interaction is `tappable`'s, not a second keyboard implementation
    expect(source).toMatch(/tappable\(onClick\)/)
  })

  it('leaves index.css alone: `.tile` is still the tile, and the new class is not in that sheet', () => {
    expect(decls(base, '.tile')).toMatch(/background:\s*var\(--surface\)/)
    expect(bare(base)).not.toContain(TILE)
  })
})
