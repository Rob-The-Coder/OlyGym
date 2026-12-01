// @vitest-environment happy-dom
// The competitions screen (views/Competitions.jsx). The point of it is the split that a meet
// list has and a workout list does not: what is still ahead, what is already done, and the
// totals that only exist for the done ones. The sheets are mocked — this asserts the list, the
// door into a meet, and the door to add one.
//
// The rows are the shared expressive list item and the bests are the shared stat tile, so what
// is pinned here is the call site: the 48px neutral lead under the row's own glyph rule, the
// `date · place` meta line, the figure in the trailing slot ahead of the chevron, and three
// stat tiles where the hand-drawn `.tile` blocks were.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { useStore } from '../store/useStore.js'
import { fmtDate, isoOf, todayISO } from '../lib/format.js'
import { meetSheet, meetDetailSheet } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'
import Competitions from './Competitions.jsx'

const nav = vi.fn()
vi.mock('react-router-dom', () => ({ useNavigate: () => nav }))
vi.mock('../sheets.jsx', () => ({ meetSheet: vi.fn(), meetDetailSheet: vi.fn() }))

const shift = n => { const d = new Date(todayISO() + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d) }
const meet = (id, d, name, s, c, place) => ({
  id, d, name, place,
  snatch: [{ w: s, made: true }], cj: [{ w: c, made: true }],
})
// A meet nobody has lifted at yet, so the tile row has to say so and the row has to say
// "No result". The `meet()` helper above cannot build it: it always logs one made attempt each.
const blank = (id, d, name, place) => ({ id, d, name, place: place || null, snatch: [], cj: [] })

// What `Icon` renders for a name, read back the way the row renders it, so the lead's glyph is
// pinned without teaching `Icon` a `data-icon` every screen's markup would carry.
const iconSvg = name => {
  const el = document.createElement('div')
  const iconRoot = createRoot(el)
  act(() => iconRoot.render(<Icon name={name} />))
  const svg = el.querySelector('svg').innerHTML
  act(() => iconRoot.unmount())
  return svg
}

let host, root
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  nav.mockClear(); meetSheet.mockClear(); meetDetailSheet.mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

const setS = (competitions = []) => useStore.setState(s => ({ S: { ...s.S, competitions } }))
const mount = () => act(() => root.render(<Competitions />))

describe('Competitions', () => {
  it('points at the one action when there are no meets yet', () => {
    setS([]); mount()
    expect(host.textContent).toContain('No competitions yet.')
    act(() => { host.querySelector('.ab-acts .iconbtn').dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(meetSheet).toHaveBeenCalledTimes(1)
  })

  it('separates what is ahead from what is done, with the done totals', () => {
    setS([meet('m1', shift(20), 'Regionale', 100, 130), meet('m2', shift(-30), 'Nazionale', 110, 140)])
    mount()
    expect(host.textContent).toContain('Upcoming')
    expect(host.textContent).toContain('Past')
    expect(host.textContent).toContain('Regionale')
    expect(host.textContent).toContain('Nazionale')
    // An upcoming row counts down; a past row reports its total. The tile row carries the
    // all-time bests across every meet.
    expect(host.textContent).toContain('in 20 days')
    expect(host.textContent).toContain('110')   // best snatch
    expect(host.textContent).toContain('140')   // best clean & jerk
    expect(host.textContent).toContain('250')   // best total, and the past meet's own
    expect(host.textContent).toContain('Best total')
  })

  it('is a mode of the Plan tab, switchable from the segmented control', () => {
    setS([]); mount()
    const seg = host.querySelectorAll('.plan-tabs .seg button')
    expect(seg).toHaveLength(2)
    act(() => seg[0].dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(nav).toHaveBeenCalledWith('/plan')
  })

  it('opens a meet from its row', () => {
    const m = meet('m1', shift(10), 'Regionale', 100, 130)
    setS([m]); mount()
    act(() => { host.querySelector('.m3-list-item').dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(meetDetailSheet).toHaveBeenCalledTimes(1)
    expect(meetDetailSheet.mock.calls[0][0]).toMatchObject({ id: 'm1', name: 'Regionale' })
  })

  it('draws every meet as the expressive list item, with its own glyph and meta line', () => {
    const ahead = blank('m1', shift(20), 'Regionale', 'Roma')
    const done = meet('m2', shift(-30), 'Nazionale', 110, 140, 'Milano')
    setS([ahead, done]); mount()

    // No calm `.item` row is left on this screen.
    expect(host.querySelectorAll('.item')).toHaveLength(0)
    const rows = [...host.querySelectorAll('.m3-list-item')]
    expect(rows).toHaveLength(2)
    const [up, past] = rows
    expect(up.textContent).toContain('Regionale')
    expect(past.textContent).toContain('Nazionale')

    // The row's lead is the shared 48px rail, with no inline box of its own any more.
    for (const row of rows) {
      const lead = row.querySelector('.m3-list-item-lead')
      expect(lead).toBeTruthy()
      expect(lead.getAttribute('style')).toBeNull()
    }
    // The glyph rule is untouched: trophy while nothing is logged, medal once there is a total.
    expect(up.querySelector('.m3-list-item-lead svg').innerHTML).toBe(iconSvg('trophy'))
    expect(past.querySelector('.m3-list-item-lead svg').innerHTML).toBe(iconSvg('medal'))

    // One meta line, still exactly the date and the place the `.ss` line carried.
    expect(up.querySelector('.m3-list-item-s').textContent).toBe(fmtDate(ahead.d, true, true) + ' · Roma')
    expect(past.querySelector('.m3-list-item-s').textContent).toBe(fmtDate(done.d, true, true) + ' · Milano')
  })

  it('keeps the figure in the trailing slot, in front of the chevron', () => {
    setS([
      meet('today', shift(0), 'Oggi', 90, 120, 'Roma'),
      meet('tomorrow', shift(1), 'Domani', 90, 120, 'Roma'),
      meet('ahead', shift(20), 'Regionale', 100, 130, 'Roma'),
      meet('done', shift(-30), 'Nazionale', 110, 140, 'Milano'),
      blank('nothing', shift(-40), 'Trofeo Città'),
    ]); mount()

    const figure = name => {
      const row = [...host.querySelectorAll('.m3-list-item')].find(r => r.textContent.includes(name))
      const value = row.querySelector('.lrow-v')
      return { text: value.textContent, chevron: value.nextElementSibling }
    }
    // The five value cases, still the row's own expression.
    expect(figure('Oggi').text).toBe('Today')
    expect(figure('Domani').text).toBe('Tomorrow')
    expect(figure('Regionale').text).toBe('in 20 days')
    expect(figure('Nazionale').text).toBe('250 kg')
    expect(figure('Trofeo Città').text).toBe('No result')
    // And the figure still sits before the chevron that opens the meet.
    for (const name of ['Oggi', 'Regionale', 'Nazionale', 'Trofeo Città'])
      expect(figure(name).chevron.classList.contains('chev')).toBe(true)
  })

  it('draws the three bests as stat tiles on the row', () => {
    setS([blank('m1', shift(10), 'Regionale')]); mount()
    const row = host.querySelector('.meet-tiles')
    expect(row.querySelectorAll('.m3-stat-tile')).toHaveLength(3)
    expect(host.querySelectorAll('.meet-tiles .tile')).toHaveLength(0)

    const labels = [...row.querySelectorAll('.m3-stat-tile-l')]
    expect(labels.map(l => l.textContent)).toEqual(['Snatch', 'Clean & jerk', 'Best total'])
    expect(labels.map(l => l.querySelector('.icn').innerHTML))
      .toEqual([iconSvg('dumbbell'), iconSvg('dumbbell'), iconSvg('trophy')])
    // Nothing logged yet: the figure is the em dash and the context line says so.
    expect([...row.querySelectorAll('.m3-stat-tile-v')].map(v => v.textContent)).toEqual(['—', '—', '—'])
    expect([...row.querySelectorAll('.m3-stat-tile-s')].map(s => s.textContent)).toEqual(['not done', 'not done', 'not done'])

    // With attempts logged they are the all-time bests, and the context line is the unit.
    act(() => setS([meet('m2', shift(-10), 'Nazionale', 110, 140)])); mount()
    const filled = host.querySelector('.meet-tiles')
    expect([...filled.querySelectorAll('.m3-stat-tile-v')].map(v => v.textContent)).toEqual(['110', '140', '250'])
    expect([...filled.querySelectorAll('.m3-stat-tile-s')].map(s => s.textContent)).toEqual(['kg', 'kg', 'kg'])
    // A row of numbers is read, not acted on: no door, no lead variant.
    expect(filled.querySelectorAll('.m3-stat-tile.tappable')).toHaveLength(0)
    expect(filled.querySelectorAll('.m3-stat-tile-v-lead')).toHaveLength(0)
  })
})
