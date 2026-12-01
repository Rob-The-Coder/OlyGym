import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { parseHTML } from 'linkedom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Workout from './Workout.jsx'
import { fmtNum } from '../lib/format.js'

// The session screen prints its one display figure — the set in front of you — on the current
// unit's card, in Cards and List. This file is the screen-level half of that rule: workout-model's
// own test covers which weight it picks, this one covers that the screen draws it (and only there).
// Its DOM and mocks are the ones Workout.test.jsx uses, kept minimal for this one concern.

const mocks = vi.hoisted(() => {
  const state = {
    S: null,
    timer: null,
    work: null,
    startRest: vi.fn(),
    stopRest: null,
    stopWork: null,
    confirmSheet: vi.fn(),
    workoutCompleteSheet: vi.fn(),
    exercisePicker: vi.fn(),
    exConfigSheet: vi.fn(),
    toast: vi.fn(),
    swapActiveWorkoutExercise: vi.fn(),
    menuSheet: vi.fn(),
    effortPickerSheet: vi.fn(),
    exerciseHistorySheet: vi.fn(),
  }
  state.stopRest = vi.fn(() => { state.timer = null })
  state.stopWork = vi.fn(() => { state.work = null })
  state.storeSnapshot = () => ({
    S: state.S,
    user: null,
    update: mut => {
      const next = structuredClone(state.S)
      mut(next)
      state.S = next
    },
  })
  state.uiSnapshot = () => ({
    timer: state.timer,
    work: state.work,
    startRest: state.startRest,
    stopRest: state.stopRest,
    stopWork: state.stopWork,
    shiftRestOwner: vi.fn(),
    startWork: vi.fn(),
    toast: state.toast,
  })
  return state
})

vi.mock('../store/useStore.js', () => {
  const useStore = selector => selector(mocks.storeSnapshot())
  useStore.getState = mocks.storeSnapshot
  return { useStore }
})
vi.mock('../store/useUI.js', () => {
  const useUI = selector => selector ? selector(mocks.uiSnapshot()) : mocks.uiSnapshot()
  useUI.getState = mocks.uiSnapshot
  return { useUI }
})
vi.mock('react-router-dom', () => ({ useNavigate: () => () => {} }))
vi.mock('../sheets.jsx', () => ({
  startFlow: vi.fn(),
  exercisePicker: mocks.exercisePicker,
  exConfigSheet: mocks.exConfigSheet,
  exerciseDetailSheet: vi.fn(),
  finishWorkout: vi.fn(),
  workoutCompleteSheet: mocks.workoutCompleteSheet,
  confirmSheet: mocks.confirmSheet,
  swapActiveWorkoutExercise: mocks.swapActiveWorkoutExercise,
  menuSheet: mocks.menuSheet,
  barWeightSheet: vi.fn(),
  exerciseNoteSheet: vi.fn(),
  sessionNoteSheet: vi.fn(),
  renameWorkoutSheet: vi.fn(),
  effortPickerSheet: mocks.effortPickerSheet,
  exerciseHistorySheet: mocks.exerciseHistorySheet,
}))
vi.mock('../components/Media.jsx', () => ({ default: () => null }))
// api.js reads navigator.userAgent at module scope. This file installs its own DOM inside the
// tests rather than declaring a vitest environment, so it must not depend on an ambient one.
vi.mock('../lib/api.js', () => ({
  api: vi.fn(() => Promise.resolve({})),
  IS_APPLE: false, IS_ANDROID: false, BIO: 'biometrics',
}))

let dom
let root
let container

// The 100/105/110 ladder the figure has to walk, one row per weight.
function ladder(id, weights) {
  return {
    id,
    target: { mode: 'reps', reps: 5, weight: weights[0], bodyweight: false },
    sets: weights.map(w => ({ w, r: 5, done: false })),
  }
}

function bodyweight(id) {
  return {
    id,
    target: { mode: 'reps', reps: 5, weight: 0, bodyweight: true },
    sets: [{ w: 0, r: 5, done: false }],
  }
}

function workout(entries, cur = 0, overrides = {}) {
  return {
    unit: 'kg', restSec: 90, sound: false, effort: 'none', gifSize: 'full',
    workouts: [], exWeights: {}, routines: [],
    active: { id: 'active', name: 'Test workout', start: Date.now(), cur, entries },
    ...overrides,
  }
}

function installDom() {
  const parsed = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  dom = parsed.window
  globalThis.window = dom
  globalThis.document = dom.document
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.navigator })
  for (const key of ['HTMLElement', 'Node', 'Element', 'Event', 'Blob']) globalThis[key] = dom[key]
  dom.Element.prototype.scrollIntoView = vi.fn()
  dom.requestAnimationFrame = () => 0
  dom.cancelAnimationFrame = () => {}
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  container = document.getElementById('root')
  root = createRoot(container)
}

async function mount(entries, cur = 0, overrides = {}) {
  mocks.S = workout(entries, cur, overrides)
  installDom()
  await act(async () => { root.render(React.createElement(Workout)) })
}

async function unmount() {
  if (!root) return
  await act(async () => { root.unmount() })
  root = null
  container = null
  dom = null
}

async function rerender() {
  await act(async () => { root.render(React.createElement(Workout)) })
}

async function toggleSet(index) {
  const checkbox = container.querySelectorAll('[role="checkbox"]')[index]
  expect(checkbox).toBeTruthy()
  await act(async () => { checkbox.dispatchEvent(new dom.Event('click', { bubbles: true })) })
  await rerender()
}

// The figure the screen draws: the display-s number inside the current unit's lead card.
const figure = () => container.querySelector('.card.card-lead .big')
const leadCards = () => container.querySelectorAll('.card.card-lead')

beforeEach(() => {
  vi.clearAllMocks()
  mocks.timer = null
  mocks.work = null
})

afterEach(async () => {
  await unmount()
})

describe('Workout current-load figure', () => {
  it('prints the weight of the first set, with the unit, on the lead card', async () => {
    await mount([ladder('back-squat', [100, 105, 110])])

    expect(figure()).toBeTruthy()
    expect(figure().textContent).toBe(fmtNum(100) + ' kg')
    expect(leadCards()).toHaveLength(1)
  })

  it('moves to the next unfinished set as sets are ticked', async () => {
    await mount([ladder('back-squat', [100, 105, 110])])

    await toggleSet(0)
    expect(figure().textContent).toBe(fmtNum(105) + ' kg')

    await toggleSet(1)
    expect(figure().textContent).toBe(fmtNum(110) + ' kg')
  })

  it('falls back to the heaviest set once every set is ticked', async () => {
    await mount([ladder('back-squat', [100, 105, 110])])

    await toggleSet(0)
    await toggleSet(1)
    await toggleSet(2)

    expect(figure().textContent).toBe(fmtNum(110) + ' kg')
  })

  it('draws no figure for a bodyweight unit with no added weight, but keeps the lead card', async () => {
    await mount([bodyweight('pull-up')])

    expect(leadCards()).toHaveLength(1)
    expect(figure()).toBeNull()
    // no "0 kg" anywhere on the session screen
    expect(container.querySelector('.big')).toBeNull()
  })

  it('draws no figure and no lead card in Compact', async () => {
    await mount([ladder('back-squat', [100, 105, 110])], 0, { workoutView: 'compact' })

    expect(leadCards()).toHaveLength(0)
    expect(container.querySelectorAll('.card .big')).toHaveLength(0)
  })

  it('draws exactly one figure in List, on the unit wearing the Current tag', async () => {
    await mount([ladder('back-squat', [100, 105, 110]), ladder('plain-bench', [200, 205, 210])], 1, { workoutView: 'list' })

    expect(leadCards()).toHaveLength(1)
    const currentUnit = container.querySelector('.wl-unit.cur')
    expect(currentUnit).toBeTruthy()
    expect(currentUnit.contains(leadCards()[0])).toBe(true)
    expect(leadCards()[0].querySelector('.big').textContent).toBe(fmtNum(200) + ' kg')
    // the other unit's card keeps the plain fill
    expect(container.querySelectorAll('.wl-unit .card.card-lead')).toHaveLength(1)
  })
})
