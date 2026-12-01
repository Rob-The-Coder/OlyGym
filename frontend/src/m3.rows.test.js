// A row's rail is app-wide furniture, so its colour is one declaration in the sheet rather than a
// class per screen: Settings, Stats, Library, Home, Workout, the pickers and the sheets all draw
// `.lrow-i`. The failures worth a test are the colour and what must not move with it — the accent
// pair coming back, a second rule painting a rail of its own, the destructive row losing its error
// pair, or the swap dragging the geometry and the size overrides along. `index.css` is asserted
// untouched: its own box and the menu-sheet and effort-picker scopes that out-specify the base rule
// stay as they are, and no rule is added there.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = f => readFileSync(resolve(process.cwd(), 'src/' + f), 'utf8')
const base = read('index.css')
const components = read('m3.components.css')
const workout = read('views/Workout.jsx')
const sheets = read('sheets.jsx')

const bare = css => css.replace(/\/\*[\s\S]*?\*\//g, '')
const rules = css => [...bare(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]])
const unique = (css, sel) => rules(css).filter(([s]) => s === sel).map(([, body]) => body)
const decls = (css, sel) => unique(css, sel).join(';')
// The rules that paint the rail itself. `:has(.lrow-i)` only moves a separator, so it is not one.
const railRules = css => rules(css)
  .filter(([s]) => s.split(',').some(part => /(^|\s)\.lrow-i$/.test(part.trim())))

describe('the row rail', () => {
  it('paints the one rail on the highest container, never the accent', () => {
    const rail = unique(components, '.lrow-i')
    expect(rail).toHaveLength(1)
    expect(rail[0]).toMatch(/background:\s*var\(--m3-surface-container-highest\)/)
    expect(rail[0]).toMatch(/color:\s*var\(--m3-on-surface-variant\)/)
    // the pair it replaces is gone, and no literal arrives in its place
    expect(rail[0]).not.toMatch(/--m3-primary-container|--m3-on-primary-container/)
    expect(rail[0]).not.toMatch(/--acc\b|--tint/)
    expect(rail[0]).not.toMatch(/#[0-9a-f]{3,8}|rgba?\(|hsla?\(/i)
  })

  it('leaves colour to the destructive row and nothing else', () => {
    // Only the base rule and the destructive exception carry a fill; every other rail rule is a
    // size and stays colourless.
    const fills = railRules(components).filter(([, body]) => /background:/.test(body))
    expect(fills.map(([s]) => s)).toEqual(['.lrow-i', '.lrow.danger .lrow-i'])

    const danger = unique(components, '.lrow.danger .lrow-i')
    expect(danger).toHaveLength(1)
    expect(danger[0]).toMatch(/background:\s*var\(--m3-error-container\)/)
    expect(danger[0]).toMatch(/color:\s*var\(--m3-on-error-container\)/)

    for (const [selector, body] of railRules(components)) {
      expect(body, selector).not.toMatch(/--m3-primary|--acc\b|--tint/)
    }
  })

  it('does not move the list geometry with the colour', () => {
    expect(decls(components, '.lrow')).toMatch(/min-height:\s*56px/)
    expect(decls(components, '.lrow')).toMatch(/padding:\s*12px 16px/)
    expect(decls(components, '.sect-b,.card')).toMatch(/border-radius:\s*var\(--r-card\)/)
    // the separator still starts clear of the rail
    expect(decls(components, '.lrow:has(.lrow-i)+.lrow:has(.lrow-i)::before')).toMatch(/left:\s*61px/)
  })

  it('keeps the size overrides size-only, and none of them is deleted', () => {
    // Plan's day rows — a rail the markup does not draw yet — stay a 34px circle.
    const day = decls(components, '.day-row .lrow-i')
    expect(day).toMatch(/width:\s*34px/)
    expect(day).toMatch(/height:\s*34px/)
    expect(day).toMatch(/border-radius:\s*var\(--m3-shape-full\)/)
    expect(day).toMatch(/font-size:\s*18px/)
    expect(day).not.toMatch(/background|color/)

    // Workout's 38px plan tile and the sheet's calm 34px row carry geometry inline, never a fill.
    const workoutTile = workout.match(/<span className="lrow-i" style=\{\{ width: 38[^}]*\}\}/)
    expect(workoutTile).toBeTruthy()
    expect(workoutTile[0]).not.toMatch(/background|color/)

    const sheetRow = sheets.match(/<span className="lrow-i" style=\{\{ width: 34[^}]*\}\}/)
    expect(sheetRow).toBeTruthy()
    expect(sheetRow[0]).not.toMatch(/background|color/)
  })

  it('leaves index.css alone: the box, the sheet scopes and no new rail', () => {
    expect(unique(base, '.lrow-i')).toHaveLength(1)
    const box = decls(base, '.lrow-i')
    expect(box).toMatch(/width:\s*29px/)
    expect(box).toMatch(/height:\s*29px/)
    expect(box).toMatch(/border-radius:\s*7px/)
    expect(box).toMatch(/flex:\s*none/)
    expect(box).toMatch(/font-size:\s*18px/)
    // upstream's own fill is the tint fallback this sheet has always overridden, untouched here
    expect(box).toMatch(/background:\s*var\(--tint,var\(--acc\)\)/)
    expect(box).not.toMatch(/--m3-/)

    // every other rail index.css paints is scoped to the menu sheet or the effort picker
    for (const [selector] of railRules(base)) {
      if (selector === '.lrow-i') continue
      expect(selector).toMatch(/\.menu-list|\.effpick/)
    }
    // and those keep their colours because they out-specify the base rule
    expect(decls(base, '.menu-list .menu-item .lrow-i')).toMatch(/background:\s*var\(--surface-2\)/)
    expect(decls(base, '.effpick.menu-list .menu-item .effpick-n')).toMatch(/background:\s*var\(--bc\)/)
  })
})
