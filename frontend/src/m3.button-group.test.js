// The button group has two forms, and the shape is the feature. The default is a row of
// detached chips with a thin gap; the connected form is the flush pill, still the explicit
// form for peer actions; the selectable form paints the chosen segment as a full accent
// pill and morphs its radius while the fill holds. The failures worth a test are a group
// that paints its own surface, a seam or square corner leaking into the default row, the
// morph moving something other than the radius, and a new token or duration beyond the
// existing scale. Like m3.progress.test.js, the stylesheet is the artefact under test.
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
const unique = sel => rules(components).filter(([s]) => s === sel).map(([, body]) => body)
const decls = (css, sel) => rules(css).filter(([s]) => s === sel).map(([, body]) => body).join(';')
const count = (text, needle) => text.split(needle).length - 1
const groupRules = rules(components).filter(([s]) => s.startsWith('.m3-btn-group'))

const GROUP = '.m3-btn-group'
const CONNECTED = GROUP + '-connected'
const SELECT = GROUP + '-select'
const group = unique(GROUP)
const children = unique(GROUP + ' > .btn')
const selectRules = groupRules.filter(([s]) => s.startsWith(SELECT + ' > .btn'))
const chip = selectRules.filter(([s, body]) => s === SELECT + ' > .btn' && !/transition\s*:/.test(body))
const morph = selectRules.filter(([, body]) => /transition\s*:/.test(body))

describe('the button group: a chip row that selects, a pill that acts', () => {
  it('is a detached chip row: it wraps, hugs its children and leaves a 2px gap', () => {
    expect(group).toHaveLength(1)
    const rule = group[0]
    expect(rule).toMatch(/display:\s*flex/)
    expect(rule).toMatch(/flex-wrap:\s*wrap/)
    expect(rule).toMatch(/width:\s*fit-content/)
    expect(rule).toMatch(/max-width:\s*100%/)
    expect(rule).toMatch(/gap:\s*2px/)
    // The row is the gap and nothing else: no container fill, border or elevation.
    expect(rule).not.toMatch(/(?:^|;)\s*background(?:-color)?\s*:/)
    expect(rule).not.toMatch(/(?:^|;)\s*border\s*:/)
    expect(rule).not.toMatch(/(?:^|;)\s*box-shadow\s*:/)
  })

  it('lets the base .btn hug and rounds each chip to the small shape', () => {
    // The base .btn is width:100%, so inside the group it has to hug.
    expect(children).toHaveLength(1)
    expect(children[0]).toMatch(/width:\s*auto/)
    expect(children[0]).toMatch(/border-radius:\s*var\(--m3-shape-s\)/)
  })

  it('keeps every square edge, seam and shadow inside the connected form', () => {
    const seams = groupRules.filter(([s]) => /\+\s*\.btn/.test(s))
    expect(seams).toHaveLength(1)
    expect(seams[0][0]).toBe(CONNECTED + ' > .btn + .btn')
    const corners = groupRules.filter(([s, body]) => /:first-child|:last-child|:only-child/.test(s) && /border-radius/.test(body))
    expect(corners).toHaveLength(3)
    for (const [selector] of corners) expect(selector.startsWith(CONNECTED + ' > .btn')).toBe(true)
    // The only box-shadow declarations are the connected child reset and its seam.
    for (const [selector] of groupRules.filter(([, body]) => /box-shadow\s*:/.test(body))) {
      expect(selector.startsWith(CONNECTED)).toBe(true)
    }
  })

  it('keeps the flush pill as the explicit form, with the six old rules verbatim', () => {
    expect(unique(CONNECTED)).toEqual(['gap:0;border-radius:var(--m3-shape-full)'])
    expect(unique(CONNECTED + ' > .btn')).toEqual(['border-radius:0;box-shadow:none'])
    expect(unique(CONNECTED + ' > .btn:first-child'))
      .toEqual(['border-radius:var(--m3-shape-full) 0 0 var(--m3-shape-full)'])
    expect(unique(CONNECTED + ' > .btn:last-child'))
      .toEqual(['border-radius:0 var(--m3-shape-full) var(--m3-shape-full) 0'])
    expect(unique(CONNECTED + ' > .btn:only-child')).toEqual(['border-radius:var(--m3-shape-full)'])
    expect(unique(CONNECTED + ' > .btn + .btn'))
      .toEqual(['box-shadow:inset 1px 0 0 var(--m3-outline-variant)'])
    expect(count(components, CONNECTED)).toBe(6)
    const css = bare(components)
    expect(css.indexOf(CONNECTED + '{')).toBeGreaterThan(css.indexOf('.btn.xs{'))
    expect(css.indexOf(CONNECTED + ' > .btn + .btn{')).toBeLessThan(css.indexOf('.iconbtn{'))
  })

  it('paints the unchosen segment as a quiet chip and the chosen one as an accent pill', () => {
    expect(chip).toHaveLength(1)
    expect(chip[0][1]).toMatch(/position:\s*relative/)
    expect(chip[0][1]).toMatch(/background:\s*var\(--surface-2\)/)
    expect(chip[0][1]).toMatch(/color:\s*var\(--label-2\)/)
    expect(chip[0][1]).toMatch(/border-radius:\s*var\(--m3-shape-s\)/)
    const pressed = unique(SELECT + ' > .btn[aria-pressed="true"]')
    expect(pressed).toHaveLength(1)
    expect(pressed[0]).toMatch(/background:\s*var\(--acc\)/)
    expect(pressed[0]).toMatch(/color:\s*var\(--on-acc\)/)
    expect(pressed[0]).toMatch(/border-radius:\s*var\(--m3-shape-full\)/)
  })

  it('answers a press on the chip fill, not with .btn.plain:active', () => {
    const presses = groupRules.filter(([s]) => s.startsWith(SELECT + ' > .btn') && /:active$/.test(s))
    expect(presses).toHaveLength(2)
    const onPress = presses.map(([, body]) => body).find(body => /--on-acc/.test(body))
    const offPress = presses.map(([, body]) => body).find(body => /--surface-2/.test(body))
    expect(onPress).toMatch(/color-mix\(in srgb,var\(--on-acc\) var\(--m3-state-press\),var\(--acc\)\)/)
    expect(offPress).toMatch(/color-mix\(in srgb,var\(--label\) var\(--m3-state-press\),var\(--surface-2\)\)/)
  })

  it('grows the chips’ hit area vertically only, so a tap cannot cover its neighbour', () => {
    const hit = unique(SELECT + ' > .btn::before')
    expect(hit).toHaveLength(1)
    expect(hit[0]).toMatch(/content:\s*''/)
    expect(hit[0]).toMatch(/position:\s*absolute/)
    expect(hit[0]).toMatch(/inset:\s*-8px 0(?:;|$)/)
  })

  it('morphs only the radius, in the Motion section, on the existing duration and curve', () => {
    expect(morph).toHaveLength(1)
    const body = morph[0][1]
    expect(body).toMatch(/transition:\s*border-radius var\(--m3-dur-medium\) var\(--m3-ease-emphasized\)/)
    // The shorthand repeats .btn's own background transition, so the fill does not snap.
    expect(body).toMatch(/background var\(--fast\) var\(--ease\)/)
    // Exactly one border-radius transition in the whole group block.
    expect(groupRules.filter(([, b]) => /transition[^;]*border-radius/.test(b))).toHaveLength(1)
    // It sits with the controls that move on their own: after the segmented thumb, before
    // the switch knob.
    const raw = components
    const at = raw.indexOf(SELECT + ' > .btn {')
    expect(at).toBeGreaterThan(raw.indexOf('.seg-sel { transition'))
    expect(at).toBeLessThan(raw.indexOf('.sw .knob {'))
  })

  it('spends only existing roles, with no literal colour, new token or extra motion', () => {
    const blockText = groupRules.map(([s, body]) => s + '{' + body + '}').join(';')
    const allowed = new Set([
      '--m3-shape-full', '--m3-shape-s', '--m3-outline-variant', '--acc', '--on-acc',
      '--surface-2', '--label', '--label-2', '--m3-state-press', '--m3-dur-medium',
      '--m3-ease-emphasized', '--fast', '--ease',
    ])
    for (const varName of blockText.matchAll(/var\((--[a-z0-9-]+)\)/g)) expect(allowed.has(varName[1])).toBe(true)
    expect(blockText).not.toMatch(/#[0-9a-f]{3,8}|rgba?\(|hsla?\(/i)
    expect(blockText).not.toMatch(/!important|animation|@keyframes/)
    expect(blockText).not.toMatch(/(?:^|;|\{)\s*--[a-z0-9-]+\s*:/)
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

  it('defines the two forms in the primitive and adopts the selectable one on Stats', () => {
    expect(ui).toMatch(/export function ButtonGroup\(/)
    const start = ui.indexOf('export function ButtonGroup(')
    const primitive = ui.slice(start, ui.indexOf('\n}\n', start))
    expect(primitive).toMatch(/role="group"/)
    expect(primitive).toMatch(/aria-label=\{label\}/)
    expect(primitive).toMatch(/aria-pressed=\{o\.value === value\}/)
    expect(primitive).toMatch(/onSelect && onSelect\(o\.value\)/)
    expect(primitive).toMatch(/m3-btn-group-connected/)
    expect(primitive).toMatch(/m3-btn-group-select/)
    // Controlled only: the segment state lives in the caller.
    expect(primitive).not.toMatch(/useState|useReducer/)

    // The three range rows are selectable; Goal/Log keeps the action form.
    expect(count(stats, '<ButtonGroup')).toBe(4)
    expect(count(stats, 'options={rangeOpts(')).toBe(3)
    expect(count(stats, '<ButtonGroup>')).toBe(1)
    expect(count(stats, '<Segmented')).toBe(2)
    // The only Segmented still carrying the range class is Exercise progress' metric filter;
    // no window row keeps it.
    expect(count(stats, 'Segmented className="seg-range"')).toBe(1)

    // Workout's peer pair is the one connected group, with no options.
    expect(count(workout, '<ButtonGroup')).toBe(1)
    expect(count(workout, '<ButtonGroup connected>')).toBe(1)
    expect(count(workout, 'm3-btn-group-select')).toBe(0)
  })
})
