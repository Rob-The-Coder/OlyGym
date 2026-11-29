// @vitest-environment happy-dom
// Stats' three window filters moved off `Segmented` onto the button group's selectable form:
// the chosen segment is a full accent pill and every option carries aria-pressed. This mounts
// Stats with a rated session and a bodyweight history, then checks the three rows, their
// defaults and that a tap moves the selection.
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
  exerciseHistorySheet: () => {}, WorkoutRow: () => React.createElement('div'), bwDeltaColor: () => 'inherit',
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
const today = new Date()
const workout = {
  id: 'w1', d: today.toISOString().slice(0, 10), start: today.getTime() - 86400000, unit: 'kg',
  entries: [{ id: BENCH.id, target: { mode: 'reps', reps: 5, weight: 60 }, sets: [{ w: 60, r: 5, done: true, rir: 2 }] }],
}

let host, root
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  useStore.setState(s => ({
    S: {
      ...s.S, unit: 'kg', effort: 'rir', body: 'male', targetW: 80, weekStart: 1, theme: 'dark',
      bodyweight: [{ d: '2026-09-01', w: 82 }, { d: '2026-11-20', w: 78 }],
      routines: [], competitions: [], workouts: [workout],
    },
    user: null,
  }))
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

const labelsOf = g => [...g.querySelectorAll('button')].map(b => b.textContent)
const pressedOf = g => [...g.querySelectorAll('button')]
  .filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent)
// Each window belongs to one card; anchoring on the card heading keeps the assertions about
// the window, not about the order the Balance, Effort and Progress sections happen to sit in.
const byCard = host => Object.fromEntries([...host.querySelectorAll('.m3-btn-group-select')]
  .map(g => [g.closest('.card').querySelector('.chead h2').textContent, g]))

describe('Stats windows as the selectable button group', () => {
  it('renders the three range rows and the Goal/Log action pair', () => {
    act(() => root.render(React.createElement(Stats)))
    const groups = [...host.querySelectorAll('.m3-btn-group-select')]
    expect(groups).toHaveLength(3)
    // Each row is the group, not a Segmented track: the same classes the old control carried.
    for (const g of groups) {
      expect(g.classList.contains('m3-btn-group')).toBe(true)
      expect(g.classList.contains('seg-range')).toBe(true)
      expect(g.classList.contains('seg')).toBe(false)
      expect(g.querySelector('.seg-sel')).toBeNull()
    }
    expect(host.querySelectorAll('.seg-range.seg')).toHaveLength(0)

    const rows = byCard(host)
    expect(Object.keys(rows).sort()).toEqual(['Body weight', 'Effort', 'Muscle balance'])
    expect(labelsOf(rows['Body weight'])).toEqual(['1M', '3M', '1Y', 'All'])
    expect(labelsOf(rows['Muscle balance'])).toEqual(['Week', '1M', '3M', '1Y', 'All'])
    expect(labelsOf(rows['Effort'])).toEqual(['1M', '3M', '1Y', 'All'])
    expect(pressedOf(rows['Body weight'])).toEqual(['3M'])
    expect(pressedOf(rows['Muscle balance'])).toEqual(['Week'])
    expect(pressedOf(rows['Effort'])).toEqual(['3M'])

    const action = [...host.querySelectorAll('.m3-btn-group')].filter(g => !g.classList.contains('m3-btn-group-select'))
    expect(action).toHaveLength(1)
    expect(labelsOf(action[0])).toEqual(['80', 'Log'])
    expect(action[0].querySelector('button[aria-pressed]')).toBeNull()
  })

  it('moves the pressed segment when another window is chosen', () => {
    act(() => root.render(React.createElement(Stats)))
    const bodyWeight = byCard(host)['Body weight']
    expect(pressedOf(bodyWeight)).toEqual(['3M'])
    const button = [...bodyWeight.querySelectorAll('button')].find(b => b.textContent === '1M')
    act(() => button.click())
    expect(pressedOf(bodyWeight)).toEqual(['1M'])
    const threeMonths = [...bodyWeight.querySelectorAll('button')].find(b => b.textContent === '3M')
    expect(threeMonths.getAttribute('aria-pressed')).toBe('false')
  })
})
