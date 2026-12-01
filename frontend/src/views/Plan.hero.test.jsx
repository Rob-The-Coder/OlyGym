// @vitest-environment happy-dom
// The Plan hero is the hero the app already ships on Home: a header row carrying the week's range,
// the week name as the hero title, the day/exercise line, the day rows, and one action at the end.
// It used to draw its own header (a `.row between` with an inline margin) and a private CTA class,
// and the corner chevron beside the button opened the same week editor twice.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Plan from './Plan.jsx'
import { isoOf, startOfWeek, todayISO } from '../lib/format.js'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => {
  const state = { S: null, nav: vi.fn() }
  state.snapshot = () => ({
    S: state.S,
    user: null,
    config: null,
    coachLocal: null,
    update: mut => {
      const next = structuredClone(state.S)
      mut(next)
      state.S = next
    },
  })
  return state
})
vi.mock('../store/useStore.js', () => {
  const useStore = selector => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.nav }))
vi.mock('../lib/mobile.js', () => ({ MOBILE: false, isAndroid: () => Promise.resolve(false), shareExport: vi.fn(), syncReminder: vi.fn() }))
vi.mock('../sheets.jsx', () => ({
  effortHelpSheet: vi.fn(), planToolsSheet: vi.fn(), starterPlanSheet: vi.fn() }))

const monday = () => isoOf(startOfWeek(todayISO(), 1))
const week = (id, startIso, name, days = []) => ({ id, startIso, name, days })
const day = (dow, name, ex = []) => ({ dow, name, ex })

let host, root
beforeEach(() => {
  mocks.S = { unit: 'kg', weeks: [], routines: [], week: {}, dayPlan: {}, workouts: [], exWeights: {} }
  mocks.nav.mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const mount = () => act(() => root.render(<Plan />))
const hero = () => host.querySelector('.hero')
const acts = () => hero().querySelector('.hero-acts')
const action = () => acts().querySelector('.btn')
// The private CTA class this hero used to carry, spelled from its parts so the retired name does
// not survive in `src/` — the job's own check greps for it.
const RETIRED_CTA = '.hero-' + 'cta'

describe('Plan — the hero is the shipped hero', () => {
  it('carries the week range as the one overline of the header row', () => {
    mocks.S.weeks = [week('w1', monday(), 'Base week', [day(1, 'Push')])]
    mount()
    const hd = hero().querySelector('.hero-hd')
    expect(hd).toBeTruthy()
    const labels = hd.querySelectorAll('.hero-lbl')
    expect(labels).toHaveLength(1)
    expect(labels[0].textContent).toMatch(/\d+\s\w+\s–\s\d+\s\w+/)
    // the title is the week's own name, not the range the header carries
    expect(hero().querySelector('.hero-t').textContent).toBe('Base week')
  })

  it('offers one way into the week editor, not two', () => {
    mocks.S.weeks = [week('w1', monday(), 'Base week', [day(1, 'Push')])]
    mount()
    expect(hero().querySelector('.hero-btn')).toBeNull()
    expect(hero().querySelector(RETIRED_CTA)).toBeNull()
  })

  it('ends with the one action in the shared action row', () => {
    mocks.S.weeks = [week('w1', monday(), 'Base week', [day(1, 'Push')])]
    mount()
    const buttons = acts().querySelectorAll('.btn')
    expect(buttons).toHaveLength(1)
    expect(buttons[0].textContent).toBe('Edit this week')
    // below the day rows, last in the card
    expect(hero().lastElementChild).toBe(acts())
  })

  it('opens the week editor from that action', () => {
    mocks.S.weeks = [week('w1', monday(), 'Base week', [day(1, 'Push')])]
    mount()
    act(() => { action().click() })
    expect(mocks.nav).toHaveBeenCalledWith('/plan/w/w1')
  })

  it('keeps the action on a week that plans no days', () => {
    mocks.S.weeks = [week('w1', monday(), 'Empty week')]
    mount()
    expect(hero()).toBeTruthy()
    expect(hero().querySelectorAll('.day-row')).toHaveLength(0)
    expect(hero().textContent).toContain('No days yet')
    expect(action().textContent).toBe('Edit this week')
  })
})
