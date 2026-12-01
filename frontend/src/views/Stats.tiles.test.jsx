// @vitest-environment happy-dom
// Stats' Overview row is the shipped `StatTile` and the screen has one display figure: this mounts
// Stats on a seeded store and pins the four tiles (same glyphs, labels and values, and nothing a
// tile can gain without being asked — no context line, no lead, no tap target, no size), the
// `Weight 30d` tone, the best total on `.card .big`, its absence with no competitions, and the
// effort card's two summaries staying on `.stat-v` in their own row.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EXDB } from '../lib/exercises.js'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { bindUI } from '../components/ui.jsx'
import Stats from './Stats.jsx'

vi.mock('react-router-dom', () => ({ useNavigate: () => () => {} }))
vi.mock('../sheets.jsx', () => ({
  effortHelpSheet: vi.fn(),
  bwSheet: () => {}, goalSheet: () => {}, calendarSheet: () => {}, workoutDetailSheet: () => {},
  exerciseHistorySheet: () => {}, WorkoutRow: () => React.createElement('div'),
  // The store's palette decides the colour; the tone slot is what the tile has to carry.
  bwDeltaColor: delta => (delta == null ? 'var(--label)' : 'var(--sentinel)'),
}))
vi.mock('../components/LineChart.jsx', () => ({ default: () => React.createElement('div') }))
vi.mock('../components/Heatmap.jsx', () => ({ default: () => React.createElement('div') }))
vi.mock('../components/Icon.jsx', () => ({ default: props => React.createElement('span', props) }))
vi.mock('../components/BodyMap.jsx', () => ({
  default: () => React.createElement('div', { 'data-body-map': true }),
  BodyMapLegend: () => React.createElement('div'),
}))

bindUI(useUI)

const BENCH = EXDB.find(e => e.n === 'bench press')
// Local dates, the way `todayISO` builds them: the week, month and 30-day windows are all local.
const isoDay = off => {
  const d = new Date(Date.now() - off * 86400000)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}
const workout = (id, off, sets) => ({
  id, d: isoDay(off), start: Date.now() - off * 86400000, unit: 'kg',
  entries: [{
    id: BENCH.id, target: { mode: 'reps', reps: 5, weight: 60 },
    sets: Array.from({ length: sets }, () => ({ w: 60, r: 5, done: true, rir: 2 })),
  }],
})
const meet = (id, d, snatch, cj) => ({
  id, d, unit: 'kg',
  snatch: [{ w: snatch, made: true }],
  cj: [{ w: cj, made: true }],
})

let host, root
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  useStore.setState(s => ({
    S: {
      ...s.S, unit: 'kg', effort: 'rir', body: 'male', targetW: 80, weekStart: 1, theme: 'dark',
      // Two entries inside the 30-day window, older first, so the delta is +2.
      bodyweight: [{ d: isoDay(20), w: 80 }, { d: isoDay(5), w: 82 }],
      routines: [],
      competitions: [meet('m1', '2026-06-01', 100, 130), meet('m2', '2026-09-01', 105, 135)],
      // Both today: one workout count, one month count, one week's streak, six rated sets.
      workouts: [workout('w1', 0, 5), workout('w2', 0, 1)],
    },
    user: null,
  }))
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

const tiles = () => [...host.querySelectorAll('.tiles .m3-stat-tile')]
const figure = tile => tile.querySelector('.m3-stat-tile-v')

describe('Stats overview as stat tiles', () => {
  it('renders the four numbers as tiles, in order, and no hand-drawn tile', () => {
    act(() => root.render(React.createElement(Stats)))

    expect(tiles()).toHaveLength(4)
    expect(host.querySelectorAll('.tiles .tile')).toHaveLength(0)
    expect(tiles().map(t => t.querySelector('.m3-stat-tile-l').textContent))
      .toEqual(['Workouts', 'This month', 'Week streak', 'Weight 30d'])
    // The figures are the store's: both workouts are today, so the streak is the current week.
    expect(tiles().map(t => figure(t).textContent)).toEqual(['2', '2', '1', '+2 kg'])
  })

  it('adds nothing a tile was not asked for', () => {
    act(() => root.render(React.createElement(Stats)))

    for (const tile of tiles()) {
      expect(tile.querySelector('.m3-stat-tile-s')).toBeNull()
      expect(tile.querySelector('.m3-stat-tile-v-lead')).toBeNull()
      expect(tile.hasAttribute('role')).toBe(false)
      expect(tile.hasAttribute('tabindex')).toBe(false)
      expect(tile.classList.contains('tappable')).toBe(false)
      // the size is the stylesheet's role, never an inline one
      expect(figure(tile).style.fontSize).toBe('')
    }
  })

  it('hands the weight delta through the tone slot and colours nothing else', () => {
    act(() => root.render(React.createElement(Stats)))

    expect(figure(tiles()[3]).style.color).toBe('var(--sentinel)')
    expect(tiles().slice(0, 3).map(t => figure(t).style.color)).toEqual(['', '', ''])
  })

  it('shows the weight dash with no colour when the window holds fewer than two entries', () => {
    useStore.setState(s => ({ S: { ...s.S, bodyweight: [{ d: isoDay(3), w: 80 }] } }))
    act(() => root.render(React.createElement(Stats)))

    const weight = figure(tiles()[3])
    expect(weight.textContent).toBe('—')
    expect(weight.style.color).toBe('')
    expect(weight.style.fontSize).toBe('')
  })

  it('draws the best total as the card\'s one display figure', () => {
    act(() => root.render(React.createElement(Stats)))

    const bigs = host.querySelectorAll('.card .big')
    expect(bigs).toHaveLength(1)
    expect(bigs[0].textContent).toBe('240 kg')
    expect(bigs[0].nextElementSibling.textContent).toBe('Best total')
    // the total's place above the chart, and no headline number left beside its label
    expect(bigs[0].closest('.card').querySelectorAll('.stat-v')).toHaveLength(0)
    expect(bigs[0].closest('.card').querySelector('.chart')).not.toBeNull()
  })

  it('renders no display figure and keeps the empty line with no competitions', () => {
    useStore.setState(s => ({ S: { ...s.S, competitions: [] } }))
    act(() => root.render(React.createElement(Stats)))

    expect(host.querySelectorAll('.card .big')).toHaveLength(0)
    const card = [...host.querySelectorAll('.card')].find(c => c.textContent.includes('No competitions yet.'))
    expect(card).toBeTruthy()
    expect(card.querySelector('.big')).toBeNull()
  })

  it('keeps the effort summaries on .stat-v, the second yellow, neither sized inline', () => {
    act(() => root.render(React.createElement(Stats)))

    const figures = [...host.querySelectorAll('.card .stat-v')]
    expect(figures).toHaveLength(2)
    expect(figures[0].style.color).toBe('')
    expect(figures[1].style.color).toBe('var(--yellow)')
    for (const f of figures) expect(f.style.fontSize).toBe('')
    // they sit side by side in the one row, never as tiles
    const row = figures[0].closest('.row')
    expect(row.classList.contains('between')).toBe(true)
    expect(figures[1].closest('.row')).toBe(row)
    expect(row.querySelectorAll('.m3-stat-tile')).toHaveLength(0)
  })
})
