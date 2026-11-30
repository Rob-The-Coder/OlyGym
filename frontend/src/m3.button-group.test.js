// The button group has two forms, and the difference between them is the point. The default
// form is a row of detached chips with a thin gap; the connected form is the flush pill, still
// the explicit form for peer actions; the selectable form fills its line with chips that grow
// from their own labels, and hands a full-radius accent fill over from chip to chip while the
// chip's own shape never changes. The failures worth a test are a selectable row that still
// hugs its children, a chip whose border-radius moves, a fill painted on the chip's background
// instead of its own layer, a fill that falls back to the chip after the keyframes end, a chip
// that does not stand as tall as the small button beside it, a hand-off whose old fill collapses
// to a sliver or whose arrival leaves the row blank for a beat, an arrival that can overlap the
// departure, a Motion-section rule that out-specifies the reduced-motion blanket, and a new
// token or duration beyond the existing scale. Like m3.progress.test.js, the stylesheet is the
// artefact under test.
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
const unique = (css, sel) => rules(css).filter(([s]) => s === sel).map(([, body]) => body)
const decls = (css, sel) => unique(css, sel).join(';')
const count = (text, needle) => text.split(needle).length - 1
const groupRules = rules(components).filter(([s]) => s.startsWith('.m3-btn-group'))

const GROUP = '.m3-btn-group'
const CONNECTED = GROUP + '-connected'
const SELECT = GROUP + '-select'
const CHIP = SELECT + ' > .btn'
const FILL = CHIP + '::after'
const PRESSED = CHIP + '[aria-pressed="true"]'
const group = unique(components, GROUP)
const children = unique(components, GROUP + ' > .btn')
const chip = unique(components, CHIP).filter(body => !/transition\s*:/.test(body))
const fill = unique(components, FILL)
const pressed = unique(components, PRESSED)
const pressedFill = unique(components, PRESSED + '::after')
// The Motion section runs from its heading to the hand-off keyframes: the delay, the spring
// and the leaving origins all live there, beside the other controls that move on their own.
const MOTION = 'controls that move on their own'
const motion = components.slice(components.indexOf(MOTION), components.indexOf('@keyframes m3-fill-in'))
const keyframe = name => {
  // the body of a @keyframes block, braces balanced so its percentage blocks come along
  const open = components.indexOf('{', components.indexOf('@keyframes ' + name))
  let depth = 0, at = open
  for (; at < components.length; at++) {
    if (components[at] === '{') depth++
    else if (components[at] === '}' && --depth === 0) break
  }
  return components.slice(open + 1, at)
}
// A motion rule's timing by token name: the animation's own duration and curve, and the
// delay it is held back by. Reading names rather than numbers is the point — the scale in
// m3.tokens.css stays the only place a duration is written.
const timing = body => {
  const anim = body.match(/animation:\s*([a-z0-9-]+)\s+var\((--[a-z0-9-]+)\)\s+var\((--[a-z0-9-]+)\)/)
  const delay = body.match(/animation-delay:\s*var\((--[a-z0-9-]+)\)/)
  return anim && { name: anim[1], dur: anim[2], ease: anim[3], delay: delay && delay[1] }
}
const durationOf = token => Number(tokens.match(new RegExp(token + ':\\s*(\\d+)ms'))[1])
const GROUP_BLOCK = groupRules.map(([s, body]) => s + '{' + body + '}').join(';')
  + ';' + unique(components, '.seg-row ' + SELECT + ' > .btn').map(b => '.seg-row ' + SELECT + ' > .btn{' + b + '}').join(';')
  + ';@keyframes m3-fill-in{' + keyframe('m3-fill-in') + '}'
  + '@keyframes m3-fill-out{' + keyframe('m3-fill-out') + '}'
  + '@keyframes m3-ink{' + keyframe('m3-ink') + '}'

describe('the button group: a chip row that selects, a pill that acts', () => {
  it('keeps the action form a detached chip row: wrapped, hugging, with a 2px gap', () => {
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

  it('fills its line and grows each chip from its own label, never into equal columns', () => {
    // Only the selectable form spans the row; the action form keeps fit-content.
    expect(unique(components, SELECT)).toEqual(['width:100%'])
    // grow with an auto basis: equal columns would be `flex:1` or a fixed width, and the
    // labels would stop differing by their own width.
    const own = chip[0]
    expect(own).toMatch(/flex-grow:\s*1/)
    expect(own).toMatch(/flex-basis:\s*auto/)
    expect(own).not.toMatch(/flex:\s*1(?:;|$)/)
    expect(own).not.toMatch(/(?:^|;)\s*width\s*:/)
    // The row that shares its line with another control takes the grow back from
    // `.seg-row .btn{flex:none}` and gets the tighter inline padding it needs to fit five
    // chips beside that button; height and gap are untouched.
    const shared = unique(components, '.seg-row ' + SELECT + ' > .btn')
    expect(shared).toHaveLength(1)
    expect(shared[0]).toMatch(/flex-grow:\s*1/)
    expect(shared[0]).toMatch(/flex-basis:\s*auto/)
    expect(shared[0]).toMatch(/padding-inline:\s*8px/)
    expect(shared[0]).not.toMatch(/(?:^|;)\s*(?:height|min-height|gap)\s*:/)
    // A chip alone on a wrapped line cannot swallow that line, and the chip's own label is
    // the floor that stops the cap from cutting it — a cap of a third binds nothing while
    // four or five chips share one line.
    expect(shared[0]).toMatch(/max-width:\s*calc\(100% \/ 3\)/)
    expect(shared[0]).toMatch(/min-width:\s*fit-content/)
    // The .seg-row rules themselves keep the button on the group's line.
    const segRow = bare(components)
    expect(segRow).toMatch(/\.seg-row \.m3-btn-group\{margin-bottom:0;flex:1 1 0;min-width:0\}/)
    expect(segRow).toMatch(/\.seg-row \.btn\{flex:none\}/)
  })

  it('stands every selectable chip 36px tall, the height of .btn.sm', () => {
    // The Muscle-balance row shares its line with a small action button, so the chips take
    // that button's height and the row has one line height. The label keeps the 12px of
    // `.btn.xs`: the box grows, the type does not. A floor, not a fixed height, so a longer
    // label can still grow the chip instead of clipping.
    expect(chip).toHaveLength(1)
    expect(chip[0]).toMatch(/min-height:\s*36px/)
    expect(chip[0]).not.toMatch(/(?:^|;)\s*height\s*:/)
    const small = unique(components, '.btn.sm')
    expect(small).toHaveLength(1)
    expect(small[0]).toMatch(/min-height:\s*36px/)
    // The shared row takes the grow and the tighter padding, never the height.
    const shared = unique(components, '.seg-row ' + SELECT + ' > .btn')
    expect(shared).toHaveLength(1)
    expect(shared[0]).not.toMatch(/(?:^|;)\s*(?:height|min-height|gap)\s*:/)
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
    expect(unique(components, CONNECTED)).toEqual(['gap:0;border-radius:var(--m3-shape-full)'])
    expect(unique(components, CONNECTED + ' > .btn')).toEqual(['border-radius:0;box-shadow:none'])
    expect(unique(components, CONNECTED + ' > .btn:first-child'))
      .toEqual(['border-radius:var(--m3-shape-full) 0 0 var(--m3-shape-full)'])
    expect(unique(components, CONNECTED + ' > .btn:last-child'))
      .toEqual(['border-radius:0 var(--m3-shape-full) var(--m3-shape-full) 0'])
    expect(unique(components, CONNECTED + ' > .btn:only-child')).toEqual(['border-radius:var(--m3-shape-full)'])
    expect(unique(components, CONNECTED + ' > .btn + .btn'))
      .toEqual(['box-shadow:inset 1px 0 0 var(--m3-outline-variant)'])
    expect(count(components, CONNECTED)).toBe(6)
    const css = bare(components)
    expect(css.indexOf(CONNECTED + '{')).toBeGreaterThan(css.indexOf('.btn.xs{'))
    expect(css.indexOf(CONNECTED + ' > .btn + .btn{')).toBeLessThan(css.indexOf('.iconbtn{'))
  })

  it('keeps the chip’s fill, ink and radius in both states, and paints the accent on its own layer', () => {
    expect(chip).toHaveLength(1)
    expect(chip[0]).toMatch(/position:\s*relative/)
    expect(chip[0]).toMatch(/background:\s*var\(--surface-2\)/)
    expect(chip[0]).toMatch(/color:\s*var\(--label-2\)/)
    expect(chip[0]).toMatch(/border-radius:\s*var\(--m3-shape-s\)/)
    // The chosen chip keeps that same box; only the ink changes on the button itself.
    expect(pressed).toHaveLength(1)
    expect(pressed[0]).toBe('z-index:1;color:var(--on-acc)')
    expect(pressed[0]).not.toMatch(/background|border-radius/)
    // The accent is a layer of its own: full radius, hidden and collapsed at rest.
    expect(fill).toHaveLength(1)
    expect(fill[0]).toMatch(/content:\s*''/)
    expect(fill[0]).toMatch(/position:\s*absolute/)
    expect(fill[0]).toMatch(/inset:\s*0(?:;|$)/)
    expect(fill[0]).toMatch(/border-radius:\s*var\(--m3-shape-full\)/)
    expect(fill[0]).toMatch(/background:\s*var\(--acc\)/)
    expect(fill[0]).toMatch(/opacity:\s*0(?:;|$)/)
    expect(fill[0]).toMatch(/transform:\s*scaleX\(0\)/)
    // ... and fully painted at rest when chosen, so reduced motion needs no keyframe.
    expect(pressedFill).toEqual(['opacity:1;transform:scaleX(1)'])
    // The label rides above that layer.
    const label = unique(components, CHIP + ' > span')
    expect(label).toHaveLength(1)
    expect(label[0]).toMatch(/position:\s*relative/)
    expect(label[0]).toMatch(/z-index:\s*1/)
    // No select rule changes the radius, and none paints the button's background for the state.
    for (const [selector, body] of groupRules.filter(([s]) => s.startsWith(SELECT))) {
      if (body.includes('border-radius') && !selector.includes('::after')) {
        expect(body).toMatch(/border-radius:\s*var\(--m3-shape-s\)/)
      }
    }
  })

  it('answers a press on the chip fill and tints the accent fill when chosen', () => {
    const presses = groupRules.filter(([s]) => s.startsWith(SELECT + ' > .btn') && /:active/.test(s))
    expect(presses).toHaveLength(2)
    const onPress = presses.find(([s]) => s.endsWith('::after'))
    const offPress = presses.find(([s]) => !s.endsWith('::after'))
    expect(onPress[0]).toBe(PRESSED + ':active::after')
    expect(onPress[1]).toMatch(/background:color-mix\(in srgb,var\(--on-acc\) var\(--m3-state-press\),var\(--acc\)\)/)
    expect(offPress[0]).toBe(CHIP + '[aria-pressed="false"]:active')
    expect(offPress[1]).toMatch(/background:color-mix\(in srgb,var\(--label\) var\(--m3-state-press\),var\(--surface-2\)\)/)
  })

  it('grows the chips’ hit area vertically only, so a tap cannot cover its neighbour', () => {
    const hit = unique(components, CHIP + '::before')
    expect(hit).toHaveLength(1)
    expect(hit[0]).toMatch(/content:\s*''/)
    expect(hit[0]).toMatch(/position:\s*absolute/)
    expect(hit[0]).toMatch(/inset:\s*-8px 0(?:;|$)/)
  })

  it('cross-fades the fill: short shrink-out first, then the wider arrival settling', () => {
    // No radius animation anywhere in the group, and the old morph rule is gone.
    expect(GROUP_BLOCK).not.toMatch(/transition[^;{}]*border-radius/)
    expect(unique(components, CHIP).filter(body => /transition\s*:/.test(body))).toHaveLength(0)

    // The departure: its own keyframes on the short duration, anchored by data-origin.
    const out = unique(components, CHIP + '[data-leaving]::after')
    expect(out).toHaveLength(1)
    expect(out[0]).toMatch(/animation:\s*m3-fill-out var\(--m3-dur-short\) var\(--m3-ease-standard\) forwards/)
    const outFrames = keyframe('m3-fill-out')
    expect(outFrames).toMatch(/from\s*\{[^}]*transform:\s*scaleX\(1\)[^}]*opacity:\s*1/)
    // The fill keeps almost all of its width the whole way and fades in place: it must not
    // collapse to a sliver, and it must still shrink enough to read as a hand-off.
    const outEnd = outFrames.match(/to\s*\{([^}]*)\}/)[1]
    const shrink = Number(outEnd.match(/transform:\s*scaleX\(([\d.]+)\)/)[1])
    expect(shrink).toBeGreaterThanOrEqual(0.9)
    expect(shrink).toBeLessThanOrEqual(0.95)
    expect(outEnd).toMatch(/opacity:\s*0\s*$/)
    const originOf = side => unique(components, CHIP + `[data-origin="${side}"]::after`)
    expect(originOf('left')).toHaveLength(1)
    expect(originOf('left')[0]).toMatch(/transform-origin:\s*left/)
    expect(originOf('right')).toHaveLength(1)
    expect(originOf('right')[0]).toMatch(/transform-origin:\s*right/)
    // Its ink fades on the same duration and curve as its fill.
    expect(unique(components, CHIP + '[data-leaving]')).toHaveLength(1)
    expect(unique(components, CHIP + '[data-leaving]').join(';'))
      .toMatch(/transition:\s*color var\(--m3-dur-short\) var\(--m3-ease-standard\)/)

    // The arrival: keyframes that start wider than the chip and end at its width, kept back
    // until the departure is over, then running the short duration too — the old medium one
    // left the row blank for a beat and made the hand-off ~400ms.
    const incoming = PRESSED + '::after'
    const inRule = unique(components, SELECT + '[data-animated] > .btn[aria-pressed="true"]::after')
    expect(inRule).toHaveLength(1)
    const inTiming = timing(inRule[0])
    expect(inTiming).toEqual({
      name: 'm3-fill-in', dur: '--m3-dur-short', ease: '--m3-ease-spring', delay: '--m3-dur-short',
    })
    expect(inRule[0]).toMatch(/animation-fill-mode:\s*backwards/)
    const inFrames = keyframe('m3-fill-in')
    expect(inFrames).toMatch(/0%\s*\{[^}]*transform:\s*scaleX\(1\.18\)[^}]*opacity:\s*0/)
    expect(inFrames).toMatch(/100%\s*\{[^}]*transform:\s*scaleX\(1\)[^}]*opacity:\s*1/)
    // The ink steps to the on-accent colour with the fill, never before it: same duration,
    // same curve, same delay as the fill it rides.
    const inkRule = unique(components, SELECT + '[data-animated] > .btn[aria-pressed="true"]')
    expect(inkRule).toHaveLength(1)
    const inkTiming = timing(inkRule[0])
    expect(inkTiming).toEqual({
      name: 'm3-ink', dur: '--m3-dur-short', ease: '--m3-ease-spring', delay: '--m3-dur-short',
    })
    expect(inkTiming.dur).toBe(inTiming.dur)
    expect(inkTiming.delay).toBe(inTiming.delay)
    const ink = keyframe('m3-ink')
    expect(ink).toMatch(/0%\s*\{\s*color:\s*var\(--label-2\)\s*\}/)
    expect(ink).toMatch(/1%\s*\{\s*color:\s*var\(--on-acc\)\s*\}/)

    // Tap to settled: the departure runs the short duration, the arrival is held back for
    // that same duration (so it paints in the frame the fade ends, with no empty beat) and
    // then runs its own — short + short = 300ms, under a third of a second.
    const departure = durationOf(inTiming.delay)
    expect(departure).toBe(durationOf(timing(out[0]).dur))
    expect(departure + durationOf(inTiming.dur)).toBeLessThanOrEqual(333)

    // Both sit with the controls that move on their own, after the segmented thumb.
    const raw = components
    expect(raw.indexOf(CHIP + '[data-leaving]::after {')).toBeGreaterThan(raw.indexOf('.seg-sel { transition'))
    expect(raw.indexOf(incoming + ' {')).toBeLessThan(raw.indexOf('.sw .knob {'))
  })

  it('opts into that motion only when motion is welcome, so reduce stays instant', () => {
    // index.css turns animations and transitions off with `*`, which does not reach a
    // pseudo-element: the fill's keyframes must be absent, not merely overridden.
    const guard = motion.indexOf('@media (prefers-reduced-motion: no-preference)')
    expect(guard).toBeGreaterThan(-1)
    for (const rule of [
      CHIP + '[data-leaving]::after {',
      CHIP + '[data-leaving] {',
      SELECT + '[data-animated] > .btn[aria-pressed="true"]::after {',
      SELECT + '[data-animated] > .btn[aria-pressed="true"] {',
    ]) expect(motion.indexOf(rule)).toBeGreaterThan(guard)
    // Nothing here out-specifies index.css: no !important, and the static fill is the
    // settled state (asserted above), so nothing is left unpainted with motion off.
    expect(GROUP_BLOCK).not.toMatch(/!important/)
    expect(decls(base, ':focus-visible')).toMatch(/outline:2\.5px solid var\(--acc\)/)
  })

  it('spends only existing roles, with no literal colour, new token or extra motion', () => {
    const allowed = new Set([
      '--m3-shape-full', '--m3-shape-s', '--m3-outline-variant', '--acc', '--on-acc',
      '--surface-2', '--label', '--label-2', '--m3-state-press', '--m3-dur-short',
      '--m3-dur-medium', '--m3-ease-standard', '--m3-ease-spring',
      '--m3-ease-emphasized', '--fast', '--ease',
    ])
    for (const varName of GROUP_BLOCK.matchAll(/var\((--[a-z0-9-]+)\)/g)) expect(allowed.has(varName[1])).toBe(true)
    expect(GROUP_BLOCK).not.toMatch(/#[0-9a-f]{3,8}|rgba?\(|hsla?\(/i)
    expect(GROUP_BLOCK).not.toMatch(/!important/)
    expect(GROUP_BLOCK).not.toMatch(/(?:^|;|\{)\s*--[a-z0-9-]+\s*:/)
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
    // the comment above the primitive and the constant it spends are part of the contract
    const primitive = ui.slice(ui.lastIndexOf('// A small set of buttons', start), ui.indexOf('\n}\n', start))
    expect(primitive).toMatch(/role="group"/)
    expect(primitive).toMatch(/aria-label=\{label\}/)
    expect(primitive).toMatch(/aria-pressed=\{o\.value === value\}/)
    expect(primitive).toMatch(/onSelect && onSelect\(v\)/)
    expect(primitive).toMatch(/m3-btn-group-connected/)
    expect(primitive).toMatch(/m3-btn-group-select/)
    // The transient marks are the animation bookkeeping the stylesheet reads; the pressed
    // segment is still the `value` prop and nothing else.
    expect(primitive).toMatch(/data-animated=/)
    expect(primitive).toMatch(/data-leaving=/)
    expect(primitive).toMatch(/data-origin=/)
    expect(primitive).toMatch(/const LEAVE_MS = 150/)
    expect(primitive).not.toMatch(/aria-pressed=\{animated|aria-pressed=\{leaving/)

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
