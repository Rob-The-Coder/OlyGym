// WeekEdit and the sheets are a shape contract as much as a screen: happy-dom lays nothing out, so
// the stylesheets are what a test can read. What is worth pinning is the pictures' corners landing on
// the role §15.3 gives a bitmap thumbnail instead of a literal, and the containers they sit in
// keeping the roles they already had — a complex card that grew a radius of its own, a list picture
// back on a raw `12px`, or the M3 layer leaking into `index.css` is the regression.
// `index.css` and `sheets.jsx` are read, not edited: the sheet's corners stay on `--r-xl` and the calm
// row's rail takes `--m3-shape-s`. The rail's colour is another job's and is deliberately not pinned.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = f => readFileSync(resolve(process.cwd(), 'src/' + f), 'utf8')
const base = read('index.css')
const components = read('m3.components.css')
const tokens = read('m3.tokens.css')
const sheets = read('sheets.jsx')

const bare = css => css.replace(/\/\*[\s\S]*?\*\//g, '')
const rules = css => [...bare(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]])
const unique = (css, sel) => rules(css).filter(([s]) => s === sel).map(([, body]) => body)
const decls = (css, sel) => unique(css, sel).join(';')

describe('WeekEdit and the sheets keep their shape roles', () => {
  // The complex member's picture is the same bitmap as a standalone row's, so it takes the same role.
  it('puts the complex member picture on the bitmap-thumbnail role', () => {
    const thumb = unique(components, '.cx-card .thumb')
    expect(thumb).toHaveLength(1)
    expect(thumb[0]).toMatch(/width:\s*40px/)
    expect(thumb[0]).toMatch(/height:\s*40px/)
    expect(thumb[0]).toMatch(/border-radius:\s*var\(--m3-shape-m\)/)
    // 10px was a seventh radius, which §15.3 forbids outright
    expect(thumb[0]).not.toMatch(/10px/)
  })

  it('keeps the list picture on that same role, at its own size', () => {
    const thumb = unique(components, '.list .thumb')
    expect(thumb).toHaveLength(1)
    expect(thumb[0]).toMatch(/width:\s*56px/)
    expect(thumb[0]).toMatch(/height:\s*56px/)
    expect(thumb[0]).toMatch(/border-radius:\s*var\(--m3-shape-m\)/)
    expect(thumb[0]).not.toMatch(/12px/)
  })

  // The containers these files draw were already on a role; this job moves pictures, not containers.
  it('leaves the containers on the roles they already had', () => {
    const card = unique(components, '.cx-card')
    expect(card).toHaveLength(1)
    expect(card[0]).toMatch(/border-radius:\s*var\(--r-card\)/)

    expect(decls(components, '.center')).toMatch(/border-radius:\s*var\(--m3-shape-xl\)/)
  })

  // The sheet's own top corners are on a role through the legacy alias, so `index.css` stays clean.
  it('keeps the sheet corners on a role through the alias', () => {
    expect(decls(base, '.sheet')).toMatch(/border-radius:\s*var\(--r-xl\) var\(--r-xl\) 0 0/)
    expect(tokens).toMatch(/--r-xl:\s*var\(--m3-shape-xl\)/)
  })

  it('moves the calm row rail onto the small role without changing its size', () => {
    expect(sheets).toMatch(/width: 34, height: 34, borderRadius: 'var\(--m3-shape-s\)', fontSize: 19/)
    expect(sheets).not.toMatch(/borderRadius: 8\b/)
  })

  // The M3 layer lives in m3.components.css; `index.css` is upstream and spends no `--m3-*` token.
  it('keeps the M3 layer out of index.css', () => {
    expect(bare(base)).not.toMatch(/--m3-/)
  })
})
