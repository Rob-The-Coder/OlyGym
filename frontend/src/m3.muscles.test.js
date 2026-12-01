// The Muscles explorer's type is a stylesheet contract: happy-dom lays nothing out, so the sheets
// are what a test can read. The failures worth pinning are a role drifting off its token, a rule
// repainting or winning by force, `.chip`, `.sech` and `.item .tt`/`.ss` being edited instead of
// outranked (Competitions, Settings, WeekEdit and the sheets still draw them), the hook classes
// going missing from the component, and a global rule being keyed on the hooks.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = f => readFileSync(resolve(process.cwd(), 'src/' + f), 'utf8')
const base = read('index.css')
const components = read('m3.components.css')
const explorer = read('components/MuscleExplorer.jsx')

const bare = css => css.replace(/\/\*[\s\S]*?\*\//g, '')
const rules = css => [...bare(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]])
const unique = (css, sel) => rules(css).filter(([s]) => s === sel).map(([, body]) => body)
const all = [...rules(base), ...rules(components)]
const scopedSels = ['.explorer-legend .chip', '.explorer-label', '.explorer-row .tt', '.explorer-row .ss']
const scoped = Object.fromEntries(scopedSels.map(sel => [sel, unique(components, sel)]))

describe('The Muscles explorer on the type roles', () => {
  it('sets each of the four rules once, on the role tokens', () => {
    expect(scoped['.explorer-legend .chip']).toEqual([
      'font-weight:var(--m3-type-label-l-weight);letter-spacing:var(--m3-type-label-l-track)',
    ])
    expect(scoped['.explorer-label']).toEqual([
      'font-size:12px;font-weight:var(--m3-type-label-m-weight);letter-spacing:var(--m3-type-label-m-track);text-transform:none',
    ])
    expect(scoped['.explorer-row .tt']).toEqual([
      'font-weight:var(--m3-type-body-l-weight);letter-spacing:var(--m3-type-body-l-track)',
    ])
    expect(scoped['.explorer-row .ss']).toEqual([
      'font-size:14px;font-weight:var(--m3-type-body-m-weight);letter-spacing:var(--m3-type-body-m-track)',
    ])
  })

  it('declares type only: no paint, no box and no force', () => {
    const body = sel => scoped[sel][0]
    const typeOnly = /^(font-size|font-weight|letter-spacing|text-transform):[^;]+(;(font-size|font-weight|letter-spacing|text-transform):[^;]+)*$/
    scopedSels.forEach(sel => {
      expect(body(sel)).toMatch(typeOnly)
      expect(body(sel)).not.toMatch(/!important/)
      expect(body(sel)).not.toMatch(/(^|;)(color|background|padding|height|border|border-radius|display|gap|margin|transition|transform|opacity):/)
    })
  })

  it('leaves index.css\'s legacy bodies exactly as they were', () => {
    const chip = unique(base, '.chip')
    expect(chip).toHaveLength(1)
    expect(chip[0]).toMatch(/font-size:\s*14px/)
    expect(chip[0]).toMatch(/font-weight:\s*400/)
    expect(chip[0]).toMatch(/letter-spacing:\s*-\.006em/)
    expect(chip[0]).toMatch(/text-transform:\s*capitalize/)
    expect(chip[0]).toMatch(/border-radius:\s*99px/)
    expect(unique(base, '.chip.on')).toEqual(['background:var(--acc);color:var(--on-acc);font-weight:500'])
    expect(unique(base, '.item .tt')).toEqual(['font-size:16px;font-weight:400;line-height:1.25;letter-spacing:-.009em'])
    expect(unique(base, '.item .ss')).toEqual(['color:var(--label-2);font-size:13px;margin-top:2px'])
  })

  it('leaves the component sheet\'s global chip, row and section label alone', () => {
    const chip = unique(components, '.chip')
    expect(chip).toHaveLength(1)
    expect(chip[0]).toMatch(/border-radius:\s*var\(--m3-shape-s\)/)
    expect(chip[0]).toMatch(/font-weight:\s*500/)
    expect(unique(components, '.item .ss')).toEqual(['font-size:14px'])
    const sech = unique(components, '.sech')
    expect(sech).toHaveLength(1)
    expect(sech[0]).toMatch(/font-size:\s*12px/)
    expect(sech[0]).toMatch(/font-weight:\s*var\(--m3-type-overline-weight\)/)
    expect(sech[0]).toMatch(/letter-spacing:\s*var\(--m3-type-overline-track\)/)
    expect(sech[0]).toMatch(/text-transform:\s*uppercase/)
  })

  it('puts the block last, after the chip and the section label it outranks', () => {
    const order = rules(components).map(([s]) => s)
    expect(order[order.length - 1]).toBe('.explorer-row .ss')
    scopedSels.forEach(sel => {
      expect(order.indexOf(sel)).toBeGreaterThan(order.indexOf('.chip'))
      expect(order.indexOf(sel)).toBeGreaterThan(order.indexOf('.sech'))
    })
  })

  it('puts the hooks on the elements the explorer already renders', () => {
    expect(explorer).toMatch(/className="chips explorer-legend"/)
    expect(explorer).toMatch(/className="sech explorer-label"/)
    expect(explorer).toMatch(/className="item explorer-row"/)
    // the names the sheet guards and the picker already query stay on the same elements
    expect(explorer).toMatch(/className="tt capitalize"/)
    expect(explorer).toMatch(/className="ss"/)
    expect(explorer).toMatch(/aria-pressed=/)
  })

  it('keys nothing on the hooks outside the explorer and adds no rule to index.css', () => {
    expect(bare(base)).not.toMatch(/explorer-/)
    expect(all.filter(([s]) => s.includes('explorer-')).map(([s]) => s)).toEqual(scopedSels)
    // no new global rule on the legend strip, the section label or the row either
    expect(unique(components, '.chips')).toEqual([])
    expect(unique(components, '.item .tt')).toEqual([])
  })
})
