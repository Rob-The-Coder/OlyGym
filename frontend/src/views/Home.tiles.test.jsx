// @vitest-environment happy-dom
// Home's three numbers — streak, this week, weight — are one row of the shared stat tile
// (components/ui.jsx) instead of three hand-drawn `.tile` boxes. What the row still owes the
// screen is the reading, not the drawing: the figures and context lines it takes from the store,
// the door each tile keeps, and the weight's delta tone, which is the one style it hands over.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { useStore } from '../store/useStore.js'
import { isoOf, startOfWeek, todayISO } from '../lib/format.js'
import { bwDeltaColor, bwSheet, calendarSheet } from '../sheets.jsx'
import Home from './Home.jsx'

const nav = vi.fn()
vi.mock('react-router-dom', () => ({ useNavigate: () => nav }))
vi.mock('../sheets.jsx', () => ({
  effortHelpSheet: vi.fn(),
  starterPlanSheet: vi.fn(), bwSheet: vi.fn(), goalSheet: vi.fn(),
  calendarSheet: vi.fn(), startFlow: vi.fn(), bwDeltaColor: vi.fn(() => 'rgb(12, 34, 56)'),
}))

const TODAY = todayISO()
const TODAY_DOW = new Date(TODAY + 'T12:00:00').getDay()
const daysAgo = n => { const d = new Date(TODAY + 'T12:00:00'); d.setDate(d.getDate() - n); return isoOf(d) }

// A plan for this week with two days (so the week reads done/planned), one session this week and
// one the week before (a two-week streak), and two weigh-ins that moved.
const seeded = (over = {}) => ({
  weeks: [{
    id: 'w1', startIso: isoOf(startOfWeek(TODAY, 1)), name: '',
    days: [
      { dow: TODAY_DOW, name: 'Push', ex: [{ id: '0025' }] },
      { dow: (TODAY_DOW + 3) % 7, name: 'Pull', ex: [{ id: '0025' }] },
    ],
  }],
  workouts: [{ d: TODAY, name: 'Push' }, { d: daysAgo(7), name: 'Push' }],
  bodyweight: [{ d: daysAgo(21), w: 80.5 }, { d: daysAgo(4), w: 81.2 }],
  unit: 'kg', targetW: 85, active: null, competitions: [],
  ...over,
})

let host, root
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  nav.mockClear()
  bwSheet.mockClear(); calendarSheet.mockClear(); bwDeltaColor.mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

const setS = over => useStore.setState(s => ({ S: { ...s.S, ...seeded(over) }, user: null }))
const mount = () => act(() => root.render(<Home />))
const tiles = () => [...host.querySelectorAll('.home-tiles .m3-stat-tile')]
const label = tile => tile.querySelector('.m3-stat-tile-l').textContent
const figure = tile => tile.querySelector('.m3-stat-tile-v')
const meta = tile => tile.querySelector('.m3-stat-tile-s')?.textContent
const click = el => act(() => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })) })

describe('Home — the three numbers as one row of stat tiles', () => {
  it('draws three stat tiles and no hand-drawn `.tile`', () => {
    setS(); mount()
    expect(tiles()).toHaveLength(3)
    expect(host.querySelectorAll('.home-tiles .tile')).toHaveLength(0)
    // the primitive supplies the role, not the call site
    for (const tile of tiles()) expect(tile.getAttribute('role')).toBe('button')
    for (const tile of tiles()) expect(tile.getAttribute('tabindex')).toBe('0')
  })

  it('reads the streak, this week and the weight out of the store', () => {
    setS(); mount()
    const [streak, week, weight] = tiles()
    expect(label(streak)).toBe('Streak')
    expect(figure(streak).textContent).toBe('2')
    expect(meta(streak)).toBe('weeks')
    expect(label(week)).toBe('This week')
    expect(figure(week).textContent).toBe('1/2')
    expect(meta(week)).toBe('sessions')
    expect(label(weight)).toBe('Weight')
    expect(figure(weight).textContent).toBe('81.2')
    expect(meta(weight)).toBe('kg')
  })

  it('keeps each number its own door', () => {
    setS(); mount()
    const [streak, week, weight] = tiles()
    click(streak)
    expect(calendarSheet).toHaveBeenCalledTimes(1)
    expect(bwSheet).not.toHaveBeenCalled()
    click(week)
    expect(calendarSheet).toHaveBeenCalledTimes(2)
    expect(bwSheet).not.toHaveBeenCalled()
    click(weight)
    expect(bwSheet).toHaveBeenCalledTimes(1)
    expect(calendarSheet).toHaveBeenCalledTimes(2)
  })

  it('tints the weight with its delta, and only when the weight moved', () => {
    setS(); mount()
    expect(bwDeltaColor).toHaveBeenCalledWith(81.2 - 80.5, 81.2)
    expect(figure(tiles()[2]).style.color).toBe('rgb(12, 34, 56)')
  })

  it('leaves the weight untinted when the last two entries match', () => {
    setS({ bodyweight: [{ d: daysAgo(21), w: 81.2 }, { d: daysAgo(4), w: 81.2 }] }); mount()
    expect(bwDeltaColor).not.toHaveBeenCalled()
    expect(figure(tiles()[2]).getAttribute('style')).toBe(null)
  })

  it('reads an unlogged weight as a dash with nothing to tint', () => {
    setS({ bodyweight: [] }); mount()
    const weight = tiles()[2]
    expect(figure(weight).textContent).toBe('—')
    expect(meta(weight)).toBe('not logged')
    expect(figure(weight).getAttribute('style')).toBe(null)
    expect(bwDeltaColor).not.toHaveBeenCalled()
  })
})
