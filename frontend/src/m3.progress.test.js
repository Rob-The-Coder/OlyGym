// The wave is the app's one determinate progress treatment, and it now reads as four parts: the
// wavy fill, the knob on its end, a fixed gap and the muted remainder track. The failure worth a
// test is still the second wave coming back, plus a part drifting away from the fill's geometry or
// curves. Like m3.tokens.test.js, the stylesheet is the artefact under test.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = f => readFileSync(resolve(process.cwd(), 'src/' + f), 'utf8')
const base = read('index.css')            // upstream — never edited, but it spends too
const tokens = read('m3.tokens.css')      // the roles
const components = read('m3.components.css')
const settings = read('views/Settings.jsx')

const bare = css => css.replace(/\/\*[\s\S]*?\*\//g, '')
const rules = css => [...bare(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]])
const matching = (css, sel) => rules(css)
  .filter(([s]) => s.split(',').map(x => x.trim()).includes(sel))
const decls = (css, sel) => matching(css, sel).map(([, body]) => body).join(';')
const unique = sel => matching(components, sel).map(([, body]) => body)
const count = (css, needle) => css.split(needle).length - 1

const row = decls(components, '.m3-progress')
const fill = decls(components, '.m3-progress i')
const knobs = unique('.m3-progress-knob')
const tracks = unique('.m3-progress-track')
const ends = unique('.m3-progress-end')

// A per-surface rule is grouped: every selector in it is scoped to the surface and only the
// knob and the track appear, so the two parts move together on the fill's own curve.
const leftTransitions = scope => rules(components)
  .filter(([sels]) => sels.split(',').every(s => s.trim().startsWith(scope + ' ')))
  .filter(([, body]) => /transition:\s*left/.test(body))

describe('the one progress indicator', () => {
  it('draws the wave once, in the shared fill rule', () => {
    // The -webkit- and standard declarations of the same mask, and nowhere else.
    expect(count(bare(components), 'M-5 3 Q')).toBe(2)
    expect(count(bare(base), 'M-5 3 Q')).toBe(0)
    expect(count(bare(tokens), 'M-5 3 Q')).toBe(0)
    expect(count(fill, 'M-5 3 Q')).toBe(2)
    expect(count(bare(components), '@keyframes m3flow')).toBe(1)
    expect(count(bare(components), 'animation:m3flow')).toBe(1)
    expect(count(bare(base), 'mask')).toBe(0)
  })

  it('is a 6px transparent pill that no longer clips its parts', () => {
    expect(row).toMatch(/height:\s*6px/)
    expect(row).toMatch(/background:\s*(?:transparent|none)/)
    expect(row).toMatch(/border-radius:\s*var\(--m3-shape-full\)/)
    expect(row).toMatch(/position:\s*relative/)
    expect(row).toMatch(/overflow:\s*visible/)
    expect(row).toMatch(/--p:\s*0%/)
    // index.css still paints a track for both surfaces; the shared rule neutralises it and the
    // only remainder is the muted one the new element draws.
    expect(decls(base, '.wprog')).toMatch(/background:\s*var\(--surface-2\)/)
    expect(decls(base, '#timer .bar')).toMatch(/background:\s*var\(--surface-3\)/)
    expect(tracks[0]).toMatch(/background:\s*var\(--m3-outline\)/)
  })

  it('paints the fill with the accent and the wave', () => {
    expect(fill).toMatch(/display:\s*block/)
    expect(fill).toMatch(/height:\s*100%/)
    expect(fill).toMatch(/background:\s*var\(--acc\)/)
    expect(fill).toMatch(/border-radius:\s*var\(--m3-shape-full\)/)
    expect(fill).toMatch(/-webkit-mask-image:\s*url\(/)
    expect(fill).toMatch(/mask-image:\s*url\(/)
    expect(fill).toMatch(/-webkit-mask-repeat:\s*repeat-x/)
    expect(fill).toMatch(/mask-repeat:\s*repeat-x/)
    expect(fill).toMatch(/-webkit-mask-size:\s*20px 100%/)
    expect(fill).toMatch(/mask-size:\s*20px 100%/)
    expect(fill).toMatch(/animation:\s*m3flow/)
    expect(fill).toMatch(/transition:\s*width var\(--m3-dur-medium\) var\(--m3-ease-standard\)/)
  })

  it('puts one accent knob on the value, clamped inside the row at both ends', () => {
    expect(knobs).toHaveLength(1)
    const knob = knobs[0]
    expect(knob).toMatch(/width:\s*8px/)
    expect(knob).toMatch(/height:\s*8px/)
    expect(knob).toMatch(/border-radius:\s*50%/)
    expect(knob).toMatch(/background:\s*var\(--acc\)/)
    expect(knob).toMatch(/left:\s*clamp\(4px,\s*var\(--p\),\s*calc\(100% - 4px\)\)/)
    expect(knob).toMatch(/translate\(-50%,\s*-50%\)/)
    expect(knob).toMatch(/transition:\s*left var\(--m3-dur-medium\) var\(--m3-ease-standard\)/)
  })

  it('draws one muted remainder track that starts 4px clear of the knob', () => {
    expect(tracks).toHaveLength(1)
    const track = tracks[0]
    expect(track).toMatch(/height:\s*3px/)
    expect(track).toMatch(/background:\s*var\(--m3-outline\)/)
    expect(track).toMatch(/right:\s*0/)
    expect(track).toMatch(/left:\s*clamp\(12px,\s*calc\(var\(--p\) \+ 8px\),\s*100%\)/)
    expect(track).toMatch(/overflow:\s*hidden/)
    expect(track).toMatch(/translateY\(-50%\)/)
    expect(track).toMatch(/transition:\s*left var\(--m3-dur-medium\) var\(--m3-ease-standard\)/)
    expect(track).not.toMatch(/mask|animation|gradient/)
  })

  it('ends the track with one accent dot clipped by it', () => {
    expect(ends).toHaveLength(1)
    const dot = ends[0]
    expect(dot).toMatch(/width:\s*3px/)
    expect(dot).toMatch(/height:\s*3px/)
    expect(dot).toMatch(/border-radius:\s*50%/)
    expect(dot).toMatch(/background:\s*var\(--acc\)/)
    expect(dot).toMatch(/top:\s*0/)
    expect(dot).toMatch(/right:\s*0/)
  })

  it('colours all three new parts with roles, never a literal', () => {
    for (const rule of [...knobs, ...tracks, ...ends]) {
      expect(rule).not.toMatch(/#[0-9a-f]{3,8}|rgba?\(|hsla?\(/i)
    }
  })

  it('keeps only the Workout’s spatial-curve transition on its own surface', () => {
    const workout = decls(components, '.wprog i')
    expect(workout).toMatch(/transition:\s*width var\(--m3-dur-long\) var\(--m3-ease-emphasized-decelerate\)/)
    expect(workout).not.toMatch(/mask/)
  })

  it('moves the knob and the track’s edge on each surface’s own curve', () => {
    const workout = leftTransitions('.wprog')
    expect(workout).toHaveLength(1)
    expect(workout[0][0]).toMatch(/\.wprog \.m3-progress-knob/)
    expect(workout[0][0]).toMatch(/\.wprog \.m3-progress-track/)
    expect(workout[0][1])
      .toMatch(/transition:\s*left var\(--m3-dur-long\) var\(--m3-ease-emphasized-decelerate\)/)

    const timer = leftTransitions('#timer .bar')
    expect(timer).toHaveLength(1)
    expect(timer[0][0]).toMatch(/#timer \.bar \.m3-progress-knob/)
    expect(timer[0][0]).toMatch(/#timer \.bar \.m3-progress-track/)
    expect(timer[0][1]).toMatch(/transition:\s*left 1s linear/)
  })

  it('keeps the timer’s 6px bar and neutralises its upstream track', () => {
    const timer = decls(components, '#timer .bar')
    expect(timer).toMatch(/height:\s*6px/)
    expect(timer).toMatch(/background:\s*(?:transparent|none)/)
    expect(timer).toMatch(/overflow:\s*visible/)
    expect(timer).not.toMatch(/mask|animation/)
    expect(timer).not.toMatch(/--surface-3|--m3-surface-container-highest/)
    // index.css still paints the timer's track through its ID rule; this rule beats it.
    expect(decls(base, '#timer .bar')).toMatch(/background:\s*var\(--surface-3\)/)
    // The fill is the shared rule now: the old `#timer .bar i` copy is gone.
    expect(decls(components, '#timer .bar i')).toBe('')
  })

  it('no longer builds a bar on an undefined track token', () => {
    // Spelled in pieces so the token this test retires cannot be found in `src`.
    const phantom = ['--fill', '3'].join('-')
    for (const css of [base, tokens, components, settings]) expect(css).not.toContain(phantom)
  })
})
