// The wave is the app's one determinate progress treatment now, so the failure worth a test is
// the second copy coming back. Like m3.tokens.test.js, the stylesheet is the artefact under test:
// the mask, its repeat/size, the animation and the keyframes must exist once and the two surfaces
// may only keep their one per-surface declaration.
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
const decls = (css, sel) => rules(css)
  .filter(([s]) => s.split(',').map(x => x.trim()).includes(sel))
  .map(([, body]) => body).join(';')
const count = (css, needle) => css.split(needle).length - 1

const track = decls(components, '.m3-progress')
const fill = decls(components, '.m3-progress i')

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

  it('is a 6px pill with no track', () => {
    expect(track).toMatch(/height:\s*6px/)
    expect(track).toMatch(/background:\s*(?:transparent|none)/)
    expect(track).not.toMatch(/--m3-surface-container-highest/)
    expect(track).toMatch(/border-radius:\s*var\(--m3-shape-full\)/)
    expect(track).toMatch(/overflow:\s*hidden/)
    // index.css still paints the Workout header's track; the shared rule is what hides it.
    expect(decls(base, '.wprog')).toMatch(/background:\s*var\(--surface-2\)/)
  })

  it('paints the fill with the accent and the wave', () => {
    expect(fill).toMatch(/display:\s*block/)
    expect(fill).toMatch(/height:\s*100%/)
    expect(fill).toMatch(/background:\s*var\(--acc\)/)
    expect(fill).toMatch(/-webkit-mask-image:\s*url\(/)
    expect(fill).toMatch(/mask-image:\s*url\(/)
    expect(fill).toMatch(/-webkit-mask-repeat:\s*repeat-x/)
    expect(fill).toMatch(/mask-repeat:\s*repeat-x/)
    expect(fill).toMatch(/-webkit-mask-size:\s*20px 100%/)
    expect(fill).toMatch(/mask-size:\s*20px 100%/)
    expect(fill).toMatch(/animation:\s*m3flow/)
    expect(fill).toMatch(/transition:\s*width var\(--m3-dur-medium\) var\(--m3-ease-standard\)/)
  })

  it('keeps only the Workout’s spatial-curve transition on its own surface', () => {
    const workout = decls(components, '.wprog i')
    expect(workout).toMatch(/transition:\s*width var\(--m3-dur-long\) var\(--m3-ease-emphasized-decelerate\)/)
    expect(workout).not.toMatch(/mask/)
  })

  it('keeps the timer’s 6px bar and neutralises its upstream track', () => {
    const timer = decls(components, '#timer .bar')
    expect(timer).toMatch(/height:\s*6px/)
    expect(timer).toMatch(/background:\s*(?:transparent|none)/)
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
