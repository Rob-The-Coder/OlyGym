// The button group is one pill of connected peer actions: the outer corners keep the full
// shape, the shared edges square off, and one hairline in an existing outline role marks the
// seam. The failure worth a test is the loose row coming back — a gap, a second divider, a
// shadow around the group, or a child losing the pill it has everywhere else. Like
// m3.progress.test.js, the stylesheet is the artefact under test.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = f => readFileSync(resolve(process.cwd(), 'src/' + f), 'utf8')
const base = read('index.css')            // upstream — never edited, but it supplies `.btn`'s width
const tokens = read('m3.tokens.css')
const components = read('m3.components.css')
const ui = read('components/ui.jsx')
const stats = read('views/Stats.jsx')
const workout = read('views/Workout.jsx')

const bare = css => css.replace(/\/\*[\s\S]*?\*\//g, '')
const rules = css => [...bare(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]])
const matching = (css, sel) => rules(css)
  .filter(([s]) => s.split(',').map(x => x.trim()).includes(sel))
const decls = (css, sel) => matching(css, sel).map(([, body]) => body).join(';')
const unique = sel => matching(components, sel).map(([, body]) => body)
const count = (css, needle) => css.split(needle).length - 1

const GROUP = '.m3-btn-group'
const group = unique(GROUP)
const children = unique(GROUP + ' > .btn')
const first = unique(GROUP + ' > .btn:first-child')
const last = unique(GROUP + ' > .btn:last-child')
const only = unique(GROUP + ' > .btn:only-child')
const divider = unique(GROUP + ' > .btn + .btn')
const block = [group, children, first, last, only, divider].flat()

describe('the connected button group', () => {
  it('adds exactly the six rules between .btn.xs and the icon button', () => {
    expect(group).toHaveLength(1)
    expect(children).toHaveLength(1)
    expect(first).toHaveLength(1)
    expect(last).toHaveLength(1)
    expect(only).toHaveLength(1)
    expect(divider).toHaveLength(1)

    const css = bare(components)
    const start = css.indexOf(GROUP + '{')
    const end = css.lastIndexOf('box-shadow:inset 1px 0 0 var(--m3-outline-variant)')
    expect(start).toBeGreaterThan(css.indexOf('.btn.xs{'))
    expect(end).toBeGreaterThan(start)
    expect(end).toBeLessThan(css.indexOf('.iconbtn{'))
  })

  it('is a block-level fit-content pill that paints nothing of its own', () => {
    const rule = group[0]
    expect(rule).toMatch(/display:\s*flex/)
    expect(rule).not.toMatch(/display:\s*inline-flex/)
    expect(rule).toMatch(/width:\s*fit-content/)
    expect(rule).toMatch(/max-width:\s*100%/)
    expect(rule).toMatch(/border-radius:\s*var\(--m3-shape-full\)/)
    expect(rule).not.toMatch(/(?:^|;)\s*gap\s*:/)
    expect(rule).not.toMatch(/(?:^|;)\s*background(?:-color)?\s*:/)
    expect(rule).not.toMatch(/(?:^|;)\s*border\s*:/)
    expect(rule).not.toMatch(/(?:^|;)\s*border-width\s*:/)
    expect(rule).not.toMatch(/(?:^|;)\s*box-shadow\s*:/)
  })

  it('hugs its children and squares only the shared edges', () => {
    // The base .btn is width:100%, so inside the group it has to hug; a filled child's own
    // elevation is flattened so the connected shape is the only edge.
    expect(children[0]).toMatch(/width:\s*auto/)
    expect(children[0]).toMatch(/border-radius:\s*0/)
    expect(children[0]).toMatch(/box-shadow:\s*none/)
    // A button between two neighbours is square on both sides (the children rule above); the
    // outer corners keep the pill, and a defensive single child keeps it on both sides.
    expect(first[0]).toMatch(/border-radius:\s*var\(--m3-shape-full\) 0 0 var\(--m3-shape-full\)/)
    expect(last[0]).toMatch(/border-radius:\s*0 var\(--m3-shape-full\) var\(--m3-shape-full\) 0/)
    expect(only[0]).toMatch(/border-radius:\s*var\(--m3-shape-full\)/)
  })

  it('marks each seam with one hairline and draws no second edge', () => {
    expect(divider[0]).toMatch(/box-shadow:\s*inset 1px 0 0 var\(--m3-outline-variant\)/)
    // The later child only draws the seam; the child rule flattens elevation with `none`, and
    // no other rule in the block paints a shadow.
    const shadows = block.filter(rule => /box-shadow\s*:/.test(rule) && !/box-shadow:\s*none/.test(rule))
    expect(shadows).toEqual([divider[0]])
    // A border would take layout width and re-pad the button; the hairline is an inset shadow.
    for (const rule of block) {
      expect(rule).not.toMatch(/(?:^|;)\s*border\s*:/)
      expect(rule).not.toMatch(/(?:^|;)\s*border-(?:left|right|top|bottom)(?:-width|-style|-color)?\s*:/)
      expect(rule).not.toMatch(/(?:^|;)\s*gap\s*:/)
    }
  })

  it('spends only the two existing roles, with no literal colour and no motion', () => {
    const blockText = block.join(';')
    const vars = [...blockText.matchAll(/var\((--[a-z0-9-]+)\)/g)].map(m => m[1])
    expect(new Set(vars)).toEqual(new Set(['--m3-shape-full', '--m3-outline-variant']))
    expect(blockText).not.toMatch(/#[0-9a-f]{3,8}|rgba?\(|hsla?\(|color-mix/i)
    expect(blockText).not.toMatch(/transition|animation|--m3-dur|--m3-ease/)
    expect(tokens).not.toContain('btn-group')
  })

  it('leaves every other .btn on the full pill and the base width in index.css', () => {
    const radiusRules = rules(components)
      .filter(([selector, body]) => /\.btn\b/.test(selector) && /border-radius\s*:/.test(body))
    expect(radiusRules.length).toBeGreaterThan(0)
    for (const [selector, body] of radiusRules) {
      const scoped = selector.split(',').every(s => s.trim().startsWith(GROUP))
      if (!scoped) expect(body).toMatch(/border-radius:\s*var\(--m3-shape-full\)/)
    }
    expect(decls(base, '.btn')).toMatch(/(?:^|;)\s*width:\s*100%/)
  })

  it('defines the primitive as an acting group and adopts it once in each view', () => {
    expect(ui).toMatch(/export function ButtonGroup\(/)
    const start = ui.indexOf('export function ButtonGroup(')
    const end = ui.indexOf('\n}', start)
    const primitive = ui.slice(start, end)
    expect(primitive).toMatch(/role="group"/)
    expect(primitive).toMatch(/aria-label=\{label\}/)
    expect(primitive).not.toMatch(/aria-pressed|aria-checked|aria-current|onChange|value|onClick|tabIndex/)
    for (const view of [stats, workout]) {
      expect(count(view, '<ButtonGroup>')).toBe(1)
      expect(count(view, '</ButtonGroup>')).toBe(1)
    }
  })
})
