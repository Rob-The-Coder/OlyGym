// The expressive list item is a stylesheet contract as much as a component: happy-dom lays nothing
// out, so the CSS is what a test can read. The failures worth pinning are a row that shrinks below
// the 68px density the lists already have, a leading slot that drifts off its 48px box or borrows
// the `.lrow-i` rail's neutral fill, a title that ellipsises instead of wrapping, a meta line that
// grows the row with a second line, a press answer invented instead of the shared state layer, and
// a hover or focus layer copied rather than joined. `index.css` is asserted untouched: `.item` is
// still the sheet and picker row, and this row is not a variant of it.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = f => readFileSync(resolve(process.cwd(), 'src/' + f), 'utf8')
const base = read('index.css')
const components = read('m3.components.css')

const bare = css => css.replace(/\/\*[\s\S]*?\*\//g, '')
const rules = css => [...bare(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]])
const unique = (css, sel) => rules(css).filter(([s]) => s === sel).map(([, body]) => body)
const decls = (css, sel) => unique(css, sel).join(';')
// The selector list a rule shares with its neighbours, trimmed and split.
const selectorList = needle => {
  const found = rules(components).find(([s]) => s.split(',').map(x => x.trim()).includes(needle))
  return found && found[0].split(',').map(x => x.trim())
}

const ROW = '.m3-list-item'
const LEAD = ROW + '-lead'
const COLUMN = ROW + '-m'
const TITLE = ROW + '-t'
const META = ROW + '-s'
// Every rule that paints the row, its state layers included.
const own = rules(components).filter(([s]) => s.split(',').some(part => part.trim().startsWith(ROW)))

describe('the expressive list item', () => {
  it('is the 68px list row on the large shape, and it cannot be selected by a long press', () => {
    const row = unique(components, ROW)
    expect(row).toHaveLength(1)
    const rule = row[0]
    expect(rule).toMatch(/display:\s*flex/)
    expect(rule).toMatch(/align-items:\s*center/)
    expect(rule).toMatch(/gap:\s*14px/)
    expect(rule).toMatch(/width:\s*100%/)
    expect(rule).toMatch(/text-align:\s*left/)
    // the density `.list .item` carries today
    expect(rule).toMatch(/min-height:\s*68px/)
    expect(rule).toMatch(/padding:\s*12px 14px/)
    expect(rule).toMatch(/background:\s*var\(--surface\)/)
    expect(rule).toMatch(/border-radius:\s*var\(--m3-shape-l\)/)
    expect(rule).toMatch(/transition:\s*background var\(--fast\)/)
    // index.css gives `user-select:none` to `.item` and cannot be edited
    expect(rule).toMatch(/[;\s]-webkit-user-select:\s*none/)
    expect(rule).toMatch(/[;\s]user-select:\s*none/)
  })

  // The row's density is a floor, not a height: Library's 56px poster lead grows the row past the
  // 68px glyph row instead of being clipped to it.
  it('holds its density as a floor, so a taller lead grows the row', () => {
    const rule = unique(components, ROW)[0]
    expect(rule).toMatch(/min-height:\s*68px/)
    expect(rule).not.toMatch(/(^|[;\s])height:/)
    expect(rule).not.toMatch(/overflow:\s*hidden/)
  })

  it('leads with a 48px neutral slot, never the rail fill', () => {
    const lead = unique(components, LEAD)
    expect(lead).toHaveLength(1)
    expect(lead[0]).toMatch(/flex:\s*none/)
    expect(lead[0]).toMatch(/width:\s*48px/)
    expect(lead[0]).toMatch(/height:\s*48px/)
    expect(lead[0]).toMatch(/border-radius:\s*var\(--m3-shape-m\)/)
    expect(lead[0]).toMatch(/display:\s*flex/)
    expect(lead[0]).toMatch(/align-items:\s*center/)
    expect(lead[0]).toMatch(/justify-content:\s*center/)
    // a 22px glyph inside the 48px box
    expect(lead[0]).toMatch(/font-size:\s*22px/)
    // the quiet pair `.att-n` and `.empty .ico` already use
    expect(lead[0]).toMatch(/background:\s*var\(--m3-surface-container-high\)/)
    expect(lead[0]).toMatch(/color:\s*var\(--m3-on-surface-variant\)/)
    expect(lead[0]).not.toMatch(/--acc/)
    expect(lead[0]).not.toMatch(/--m3-primary/)
  })

  it('wraps a long title in a column that gives up its width', () => {
    const column = unique(components, COLUMN)
    expect(column).toHaveLength(1)
    expect(column[0]).toMatch(/flex:\s*1/)
    expect(column[0]).toMatch(/min-width:\s*0/)
    expect(column[0]).toMatch(/display:\s*flex/)
    expect(column[0]).toMatch(/flex-direction:\s*column/)
    expect(column[0]).toMatch(/gap:\s*2px/)

    const title = unique(components, TITLE)
    expect(title).toHaveLength(1)
    expect(title[0]).toMatch(/font-size:\s*16px/)
    expect(title[0]).toMatch(/font-weight:\s*var\(--m3-type-title-m-weight\)/)
    expect(title[0]).toMatch(/letter-spacing:\s*var\(--m3-type-title-m-track\)/)
    expect(title[0]).toMatch(/line-height:\s*1\.25/)
    // it wraps; the meta line is the one that gives up its tail
    expect(title[0]).toMatch(/overflow-wrap:\s*anywhere/)
    expect(title[0]).not.toMatch(/text-overflow/)
    expect(title[0]).not.toMatch(/white-space/)
  })

  it('keeps the meta to exactly the one ellipsised line', () => {
    const meta = unique(components, META)
    expect(meta).toHaveLength(1)
    expect(meta[0]).toMatch(/color:\s*var\(--label-2\)/)
    expect(meta[0]).toMatch(/font-size:\s*14px/)
    expect(meta[0]).toMatch(/white-space:\s*nowrap/)
    expect(meta[0]).toMatch(/overflow:\s*hidden/)
    expect(meta[0]).toMatch(/text-overflow:\s*ellipsis/)
  })

  it('answers a press and joins the existing hover and focus layers', () => {
    const press = unique(components, ROW + ':active')
    expect(press).toHaveLength(1)
    expect(press[0]).toMatch(/background:\s*color-mix\(in srgb,var\(--label\) var\(--m3-state-press\),transparent\)/)

    // the layer `.item` and `.lrow.tap` already share, not a second copy of it
    const hover = selectorList('.btn:hover')
    expect(hover).toContain('.m3-list-item:hover')
    expect(hover).toEqual(expect.arrayContaining(['.item:hover', '.lrow.tap:hover']))
    const focus = selectorList('.lrow.tap:focus-visible')
    expect(focus).toContain('.m3-list-item:focus-visible')
    expect(focus).toContain('.item:focus-visible')
    for (const selector of ['.m3-list-item:hover', '.m3-list-item:focus-visible']) {
      const copies = rules(components).filter(([s]) => s.split(',').map(x => x.trim()).includes(selector))
      expect(copies).toHaveLength(1)
    }
  })

  it('does not move on press and never shouts over the base layer', () => {
    expect(own.length).toBeGreaterThanOrEqual(6)
    for (const [selector, body] of own) {
      expect(body, selector).not.toMatch(/transform/)
      expect(body, selector).not.toMatch(/!important/)
    }
  })

  it('leaves index.css alone: `.item` is still the sheet and picker row', () => {
    expect(decls(base, '.item')).toMatch(/display:\s*flex/)
    expect(bare(base)).not.toContain('.m3-list-item')
    // one density on the class itself, not a second `.list`-scoped copy of the row
    expect(rules(components).filter(([s]) => /\.list\s+\.m3-list-item/.test(s))).toHaveLength(0)
  })

  // The poster lead is sized by the list, not by the primitive: 56×56 on §15.3's 12px radius.
  it('sizes the list picture at 56px on the 12px radius beside the row', () => {
    const thumb = unique(components, '.list .thumb')
    expect(thumb).toHaveLength(1)
    expect(thumb[0]).toMatch(/width:\s*56px/)
    expect(thumb[0]).toMatch(/height:\s*56px/)
    expect(thumb[0]).toMatch(/border-radius:\s*var\(--m3-shape-m\)/)
  })
})
