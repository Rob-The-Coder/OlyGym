// @vitest-environment happy-dom
// History's four totals are the shipped `StatTile` now and its month headings are a type role, so
// this mounts the screen on a seeded store and pins the four tiles (same labels, the seed's own
// numbers, Volume's unit on the context line, and nothing a tile can gain without being asked —
// no glyph, no lead, no tap target, no inline size), the one heading per consecutive month on the
// locale's own month and year, and the app bar's actions as the guard that the rest of the screen
// survived the swap.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import History from './History.jsx'
import { DEF, useStore } from '../store/useStore.js'
import { EXDB } from '../lib/exercises.js'
import { dateLocale } from '../lib/i18n.js'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock('react-router-dom', () => ({ useNavigate: () => () => {} }))

const LIFT = EXDB.find(e => e.eq === 'barbell').id
const clone = value => JSON.parse(JSON.stringify(value))
const workout = (id, d, sets, prs) => ({
  id, d, start: Date.UTC(2026, Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)), 9), end: Date.UTC(2026, Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)), 10),
  name: 'Session ' + id, vol: sets.reduce((n, s) => n + s.w * s.r, 0), prs,
  entries: [{ id: LIFT, sets }],
})
// One session per month, oldest first the way the store writes them. The totals are fixed so the
// assertions can hardcode them: 3 sessions, 6 done sets, 13,252.5 kg of volume and 2 PRs.
const seededWorkouts = () => [
  workout('wk-1', '2026-04-03', [{ w: 250, r: 10, done: true }, { w: 150.5, r: 5, done: true }], [LIFT]),
  workout('wk-2', '2026-05-08', [{ w: 250, r: 10, done: true }, { w: 250, r: 10, done: true }], []),
  workout('wk-3', '2026-06-19', [{ w: 250, r: 10, done: true }, { w: 250, r: 10, done: true }], [LIFT]),
]

let host, root
beforeEach(() => {
  localStorage.clear()
  useStore.setState({ S: { ...clone(DEF), unit: 'kg', lang: 'en', workouts: seededWorkouts() } })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

const mount = () => act(() => root.render(<History />))
const tiles = () => [...host.querySelectorAll('.hist-tiles .m3-stat-tile')]
const label = tile => tile.querySelector('.m3-stat-tile-l').textContent
const figure = tile => tile.querySelector('.m3-stat-tile-v')
const monthName = key => new Date(key + '-01T00:00:00').toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric' })

describe('History totals as stat tiles', () => {
  it('renders the four numbers as the primitive, in order, and no hand-drawn tile', () => {
    mount()

    expect(tiles()).toHaveLength(4)
    expect(host.querySelectorAll('.tiles .tile')).toHaveLength(0)
    expect(tiles().map(label)).toEqual(['Workouts', 'Sets', 'Volume', 'PRs'])
    // the store's own totals: three sessions, six done sets, the volume sum, two PR badges
    expect(tiles().map(t => figure(t).textContent)).toEqual(['3', '6', '13,252.5', '2'])
  })

  it("puts Volume's unit on the context line and leaves the figure the number alone", () => {
    mount()

    expect(figure(tiles()[2]).textContent).toBe('13,252.5')
    expect(figure(tiles()[2]).textContent).not.toMatch(/kg|lb/)
    expect(tiles()[2].querySelector('.m3-stat-tile-s').textContent).toBe('kg')
    // the other three totals have no context line at all
    for (const tile of tiles().filter((_, i) => i !== 2)) {
      expect(tile.querySelector('.m3-stat-tile-s')).toBeNull()
    }
  })

  it('adds nothing a tile was not asked for', () => {
    mount()

    for (const tile of tiles()) {
      expect(tile.querySelector('.m3-stat-tile-l .icn')).toBeNull()
      expect(tile.querySelector('.m3-stat-tile-v-lead')).toBeNull()
      expect(tile.hasAttribute('role')).toBe(false)
      expect(tile.hasAttribute('tabindex')).toBe(false)
      expect(tile.classList.contains('tappable')).toBe(false)
      // the size is the stylesheet's role, never an inline one
      expect(figure(tile).style.fontSize).toBe('')
    }
  })

  it("heads each consecutive month on the locale's own month and year, newest first", () => {
    mount()

    const headings = [...host.querySelectorAll('.mlabel')]
    expect(headings).toHaveLength(3)
    expect(headings.map(h => h.textContent)).toEqual([monthName('2026-06'), monthName('2026-05'), monthName('2026-04')])
  })

  it('still renders the app bar actions the rest of the screen owns', () => {
    mount()

    expect(host.querySelector('button[aria-label="Export history as CSV"]')).not.toBeNull()
    expect(host.querySelector('button[aria-label="Log a past workout"]')).not.toBeNull()
  })
})
