import { describe, it, expect } from 'vitest'
import { phaseForSet, isWarmupRow, modeForSet, modeForEntry, weightInFront } from './workout-model.js'

describe('phaseForSet / isWarmupRow', () => {
  it('reads both the explicit phase and the legacy boolean', () => {
    expect(isWarmupRow({ phase: 'warmup' })).toBe(true)
    expect(isWarmupRow({ warmup: true })).toBe(true)
    expect(isWarmupRow({ phase: 'work' })).toBe(false)
    expect(isWarmupRow({})).toBe(false)
  })
})

// A stored row may still carry the retired drop-set/rest-pause type; mode resolution has to keep
// reading it as ordinary reps work rather than failing on it.
describe('modeForSet / modeForEntry read legacy drop-set/rest-pause rows as reps', () => {
  it('infers reps mode from the row\'s own r field regardless of type', () => {
    expect(modeForSet({ type: 'dropset', w: 100, r: 5 })).toBe('reps')
    expect(modeForSet({ type: 'restpause', w: 60, r: 8 })).toBe('reps')
  })

  it('an entry mixing straight and legacy rows still reads as one reps-mode entry', () => {
    const entry = { sets: [{ w: 100, r: 5 }, { type: 'dropset', w: 100, r: 5, drops: [{ w: 80, r: 5 }] }] }
    expect(modeForEntry(entry)).toBe('reps')
  })
})

// The session screen prints this number once (its display figure) and the bar/plate chip splits
// it, so the rule lives here: the set in front of you is the next unfinished row, and the heaviest
// row once every row is ticked.
describe('weightInFront', () => {
  it('is the next unfinished row\'s weight', () => {
    expect(weightInFront([{ w: 100, done: false }, { w: 105, done: false }, { w: 110, done: false }])).toBe(100)
  })

  it('skips the rows already ticked', () => {
    expect(weightInFront([{ w: 100, done: true }, { w: 105, done: false }, { w: 110, done: false }])).toBe(105)
    expect(weightInFront([{ w: 100, done: true }, { w: 105, done: true }, { w: 110, done: false }])).toBe(110)
  })

  it('is the heaviest row once every row is ticked', () => {
    expect(weightInFront([{ w: 100, done: true }, { w: 110, done: true }, { w: 105, done: true }])).toBe(110)
  })

  it('falls back to the heaviest row when the next row carries no weight', () => {
    expect(weightInFront([{ w: 0, done: false }, { w: 105, done: false }])).toBe(105)
    expect(weightInFront([{ r: 5, done: false }, { w: 105, done: false }])).toBe(105)
  })

  it('is null when there is nothing to load', () => {
    expect(weightInFront([{ w: 0, done: false }])).toBeNull()
    expect(weightInFront([])).toBeNull()
    expect(weightInFront([{ r: 5, done: false }])).toBeNull()
    expect(weightInFront(null)).toBeNull()
    expect(weightInFront(undefined)).toBeNull()
    expect(weightInFront({ w: 100 })).toBeNull()
  })

  it('reads only its argument', () => {
    const sets = [{ w: 100, done: false }, { w: 105, done: true }]
    const before = JSON.stringify(sets)
    expect(weightInFront(sets)).toBe(100)
    expect(JSON.stringify(sets)).toBe(before)
  })
})
