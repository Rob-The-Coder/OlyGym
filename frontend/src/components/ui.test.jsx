// @vitest-environment happy-dom
import React, { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Slider, Stepper, NumberField, numWidthCh, SLIDER_GRAB_PX, Progress, Button, ButtonGroup, ListItem, StatTile } from './ui.jsx'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let host, root
beforeEach(() => {
  vi.useFakeTimers()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

function pointer(target, type, { x = 0, y = 0, button = 0 } = {}) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  for (const [k, v] of Object.entries({ pointerId: 1, pointerType: 'touch', isPrimary: true, button, clientX: x, clientY: y })) {
    Object.defineProperty(event, k, { configurable: true, value: v })
  }
  act(() => target.dispatchEvent(event))
  return event
}

describe('Slider', () => {
  // 300px track from x=100 to x=400 over 0..300 so 1px == 1 unit
  const mountSlider = (value, onChange) => {
    act(() => root.render(<Slider value={value} min={0} max={300} step={1} onChange={onChange} />))
    const el = host.querySelector('.sld')
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: 100, right: 400, width: 300, top: 0, bottom: 20, height: 20, x: 100, y: 0 })
    return el
  }

  it('drags relative to the grab point when the touch lands on the knob', () => {
    const onChange = vi.fn()
    const el = mountSlider(80, onChange)               // knob at x=180
    pointer(el, 'pointerdown', { x: 180 + SLIDER_GRAB_PX - 2 })
    expect(onChange).not.toHaveBeenCalled()             // grabbing must not jump
    pointer(window, 'pointermove', { x: 180 + SLIDER_GRAB_PX - 2 + 60 })
    expect(onChange).toHaveBeenLastCalledWith(140)      // moved by 60, not to the finger
    pointer(window, 'pointerup')
  })

  it('still jumps to the touched position away from the knob', () => {
    const onChange = vi.fn()
    const el = mountSlider(80, onChange)
    pointer(el, 'pointerdown', { x: 350 })
    expect(onChange).toHaveBeenLastCalledWith(250)
    pointer(window, 'pointermove', { x: 360 })
    expect(onChange).toHaveBeenLastCalledWith(260)
    pointer(window, 'pointerup')
  })
})

describe('Stepper', () => {
  // controlled like every real caller: the parent re-renders with the new value
  function Host({ initial, onChange, step }) {
    const [v, setV] = React.useState(initial)
    return <Stepper value={v} step={step} onChange={n => { setV(n); onChange(n) }} />
  }
  const mountStepper = (value, onChange, step = 1) => {
    act(() => root.render(<Host initial={value} step={step} onChange={onChange} />))
    return host.querySelector('button[aria-label="Increase"]')
  }

  it('steps once for a short tap (pointerdown, pointerup, click)', () => {
    const onChange = vi.fn()
    const plus = mountStepper(10, onChange)
    pointer(plus, 'pointerdown'); pointer(plus, 'pointerup')
    act(() => plus.click())
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(11)
  })

  it('repeats while held and swallows the trailing click', () => {
    let value = 10
    const onChange = vi.fn(v => { value = v })
    const plus = mountStepper(value, onChange)
    pointer(plus, 'pointerdown')
    act(() => vi.advanceTimersByTime(399))
    expect(onChange).not.toHaveBeenCalled()
    // one act per tick: in the browser every interval callback is its own task
    act(() => vi.advanceTimersByTime(1 + 80))
    act(() => vi.advanceTimersByTime(80))
    act(() => vi.advanceTimersByTime(80))
    expect(onChange).toHaveBeenCalledTimes(3)
    // each repeat builds on the latest value, not the one the hold started with
    expect(onChange).toHaveBeenLastCalledWith(13)
    pointer(plus, 'pointerup')
    act(() => plus.click())
    expect(onChange).toHaveBeenCalledTimes(3)
    act(() => vi.advanceTimersByTime(1000))
    expect(onChange).toHaveBeenCalledTimes(3)           // nothing keeps ticking after release
  })

  it('keeps working from the keyboard (click without a pointer)', () => {
    const onChange = vi.fn()
    const plus = mountStepper(10, onChange)
    act(() => plus.click())
    expect(onChange).toHaveBeenCalledWith(11)
  })
})

describe('NumberField fit', () => {
  // A field that hugs its digits, for the big weight read-out where the unit sits right beside
  // the number. Digits are one ch each under tabular numerals; a decimal point is narrower.
  it('measures digits as one ch and a decimal point as half', () => {
    expect(numWidthCh('82')).toBe(2)
    expect(numWidthCh('82.5')).toBe(3.5)
    expect(numWidthCh('')).toBe(1)
  })

  // The width follows what is on screen while typing (the draft), not the last committed
  // number — otherwise clearing the field would leave a 2ch-wide box around a lone caret and
  // the digits typed next would be clipped until the parent caught up.
  it('tracks the draft on screen while typing, and stays unsized without fit', () => {
    const type = (el, value) => {
      Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set.call(el, value)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }
    function Harness({ fit }) {
      const [v, setV] = useState(70)
      return <NumberField fit={fit} value={v} onChange={setV} />
    }
    act(() => root.render(<Harness fit />))
    const input = host.querySelector('input')
    expect(input.style.width).toBe('2ch')

    act(() => type(input, ''))
    expect(input.value).toBe('')
    expect(input.style.width).toBe('1ch')

    act(() => type(input, '82,5'))
    expect(input.value).toBe('82.5')
    expect(input.style.width).toBe('3.5ch')

    act(() => root.render(<Harness fit={false} />))
    expect(host.querySelector('input').style.width).toBe('')
  })
})

describe('Progress', () => {
  it('is one .m3-progress wrapper and one fill, with the value passed through verbatim', () => {
    for (const value of [0, 42, 12.5]) {
      act(() => root.render(<Progress value={value} />))
      const bar = host.querySelector('.m3-progress')
      expect(bar).toBeTruthy()
      expect(bar.querySelectorAll('i')).toHaveLength(1)
      expect(bar.querySelector('i').style.width).toBe(value + '%')
    }
  })

  it('keeps the caller’s class beside its own', () => {
    act(() => root.render(<Progress value={10} className="wprog" />))
    const bar = host.querySelector('.wprog')
    expect(bar.classList.contains('m3-progress')).toBe(true)
  })

  it('marks the fill’s end with one knob and publishes the value on the wrapper', () => {
    for (const value of [0, 42, 12.5]) {
      act(() => root.render(<Progress value={value} />))
      const bar = host.querySelector('.m3-progress')
      expect(bar.querySelectorAll('.m3-progress-knob')).toHaveLength(1)
      expect(bar.style.getPropertyValue('--p')).toBe(value + '%')
    }
  })

  it('drops the remainder track and its end dot over the last 5% of the row', () => {
    for (const value of [0, 94]) {
      act(() => root.render(<Progress value={value} />))
      const track = host.querySelector('.m3-progress-track')
      expect(track).toBeTruthy()
      expect(track.querySelectorAll('.m3-progress-end')).toHaveLength(1)
    }
    for (const value of [95, 100]) {
      act(() => root.render(<Progress value={value} />))
      expect(host.querySelector('.m3-progress-track')).toBeNull()
      expect(host.querySelector('.m3-progress-end')).toBeNull()
    }
    act(() => root.render(<Progress value={100} />))
    expect(host.querySelector('.m3-progress i').style.width).toBe('100%')
  })
})

describe('ButtonGroup', () => {
  it('connects two or three Button children in one role="group" container, in order', () => {
    for (const labels of [['Goal', 'Log'], ['Prev', 'Move', 'Next']]) {
      act(() => root.render(
        <ButtonGroup>{labels.map(l => <Button key={l}>{l}</Button>)}</ButtonGroup>
      ))
      const groups = host.querySelectorAll('.m3-btn-group')
      expect(groups).toHaveLength(1)
      expect(groups[0].getAttribute('role')).toBe('group')
      const buttons = [...groups[0].querySelectorAll('.btn')]
      expect(buttons).toHaveLength(labels.length)
      expect(buttons.map(b => b.textContent)).toEqual(labels)
    }
  })

  it('takes the accessible name and the caller class only when given', () => {
    act(() => root.render(<ButtonGroup><Button>One</Button></ButtonGroup>))
    const unnamed = host.querySelector('.m3-btn-group')
    expect(unnamed.getAttribute('aria-label')).toBeNull()
    expect(unnamed.className).toBe('m3-btn-group')

    act(() => root.render(
      <ButtonGroup label="Body weight" className="bw-pair"><Button>One</Button></ButtonGroup>
    ))
    const named = host.querySelector('.m3-btn-group')
    expect(named.getAttribute('aria-label')).toBe('Body weight')
    expect(named.classList.contains('m3-btn-group')).toBe(true)
    expect(named.classList.contains('bw-pair')).toBe(true)
  })

  it('passes each child’s icons, name, disabled state and handler straight through', () => {
    const goal = vi.fn()
    const log = vi.fn()
    act(() => root.render(
      <ButtonGroup>
        <Button icon="target" aria-label="Goal" onClick={goal}>75</Button>
        <Button trailingIcon="plus" aria-label="Log" disabled onClick={log}>Log</Button>
      </ButtonGroup>
    ))
    const [first, second] = host.querySelectorAll('.m3-btn-group .btn')
    expect(first.querySelectorAll('.icn')).toHaveLength(1)
    expect(second.querySelectorAll('.icn')).toHaveLength(1)
    expect(first.getAttribute('aria-label')).toBe('Goal')
    expect(second.getAttribute('aria-label')).toBe('Log')
    expect(first.disabled).toBe(false)
    expect(second.disabled).toBe(true)

    act(() => first.click())
    expect(goal).toHaveBeenCalledTimes(1)
    expect(log).not.toHaveBeenCalled()
  })

  it('keeps at most one filled child and never a variant on the container', () => {
    act(() => root.render(
      <ButtonGroup>
        <Button variant="primary">Save</Button>
        <Button>Cancel</Button>
      </ButtonGroup>
    ))
    expect(host.querySelectorAll('.m3-btn-group .btn.primary')).toHaveLength(1)
    expect(host.querySelector('.m3-btn-group').className).toBe('m3-btn-group')

    act(() => root.render(
      <ButtonGroup>
        <Button>Goal</Button>
        <Button>Log</Button>
      </ButtonGroup>
    ))
    expect(host.querySelectorAll('.m3-btn-group .btn.primary')).toHaveLength(0)
    expect(host.querySelector('.m3-btn-group').className).toBe('m3-btn-group')
  })

  it('renders the Goal/Log pair with both labels and both handlers live', () => {
    const goal = vi.fn()
    const log = vi.fn()
    act(() => root.render(
      <ButtonGroup>
        <Button size="sm" icon="target" style={{ color: 'var(--yellow)' }} onClick={goal}>75</Button>
        <Button size="sm" icon="plus" onClick={log}>Log</Button>
      </ButtonGroup>
    ))
    const buttons = [...host.querySelectorAll('.m3-btn-group .btn')]
    expect(buttons.map(b => b.textContent)).toEqual(['75', 'Log'])
    expect(buttons[0].style.color).toBe('var(--yellow)')
    act(() => buttons[0].click())
    act(() => buttons[1].click())
    expect(goal).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledTimes(1)
  })

  it('renders an options group as controlled xs segments with aria-pressed on the value', () => {
    const onSelect = vi.fn()
    const options = [
      { value: 30, label: '1M' },
      { value: 90, label: '3M' },
      { value: 0, label: 'All', ariaLabel: 'All time' },
    ]
    act(() => root.render(
      <ButtonGroup label="Range" className="seg-range" value={90} onSelect={onSelect} options={options} />
    ))
    const group = host.querySelector('.m3-btn-group')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('aria-label')).toBe('Range')
    expect(group.classList.contains('m3-btn-group-select')).toBe(true)
    expect(group.classList.contains('seg-range')).toBe(true)

    const buttons = [...group.querySelectorAll('button')]
    expect(buttons).toHaveLength(3)
    expect(buttons.map(b => b.textContent)).toEqual(['1M', '3M', 'All'])
    for (const button of buttons) {
      expect(button.classList.contains('btn')).toBe(true)
      expect(button.classList.contains('plain')).toBe(true)
      expect(button.classList.contains('xs')).toBe(true)
    }
    expect(buttons.map(b => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false'])
    expect(buttons[2].getAttribute('aria-label')).toBe('All time')

    // Controlled only, and the already-selected segment still reports its value: the caller
    // owns the state, exactly like Segmented.
    act(() => buttons[0].click())
    act(() => buttons[1].click())
    act(() => buttons[2].click())
    expect(onSelect.mock.calls.map(call => call[0])).toEqual([30, 90, 0])
  })

  it('marks the connected action form and leaves the default group with no pressed state', () => {
    act(() => root.render(
      <ButtonGroup connected label="Move">
        <Button>Up</Button>
        <Button>Down</Button>
      </ButtonGroup>
    ))
    const connected = host.querySelector('.m3-btn-group')
    expect(connected.classList.contains('m3-btn-group-connected')).toBe(true)
    expect(connected.classList.contains('m3-btn-group-select')).toBe(false)
    expect(connected.querySelectorAll('button[aria-pressed]')).toHaveLength(0)

    act(() => root.render(
      <ButtonGroup label="Pair">
        <Button>Goal</Button>
        <Button>Log</Button>
      </ButtonGroup>
    ))
    const plain = host.querySelector('.m3-btn-group')
    expect(plain.classList.contains('m3-btn-group-connected')).toBe(false)
    expect(plain.classList.contains('m3-btn-group-select')).toBe(false)
    expect(plain.querySelectorAll('button[aria-pressed]')).toHaveLength(0)
  })
  // The selectable form animates on a tap only, and the states the stylesheet needs are the
  // primitive's: which segment was pressed before this change, which edge its fill keeps, and
  // whether the group has animated at all. The pressed segment stays the `value` prop.
  const RANGE = [{ value: 30, label: '1M' }, { value: 90, label: '3M' }, { value: 0, label: 'All' }]
  function Range({ start = 90, onSelect }) {
    const [v, setV] = useState(start)
    return (
      <ButtonGroup label="Range" value={v} options={RANGE}
        onSelect={next => { setV(next); onSelect && onSelect(next) }} />
    )
  }

  it('marks the segment that just left and the edge it keeps, then clears it', () => {
    const onSelect = vi.fn()
    act(() => root.render(<Range onSelect={onSelect} />))
    const group = () => host.querySelector('.m3-btn-group')
    const buttons = () => [...group().querySelectorAll('button')]

    // First paint: nothing has moved, so nothing is marked and nothing animates.
    expect(group().hasAttribute('data-animated')).toBe(false)
    expect(group().querySelector('[data-leaving]')).toBeNull()

    // Tapping to the right leaves the old fill's left edge where it was.
    act(() => buttons()[2].click())
    expect(onSelect).toHaveBeenLastCalledWith(0)
    expect(group().hasAttribute('data-animated')).toBe(true)
    expect(buttons().map(b => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true'])
    expect(buttons()[1].hasAttribute('data-leaving')).toBe(true)
    expect(buttons()[1].getAttribute('data-origin')).toBe('left')
    expect(buttons()[2].hasAttribute('data-leaving')).toBe(false)

    // The marker belongs to the animation, not the selection: the short duration clears it.
    act(() => vi.advanceTimersByTime(200))
    expect(group().querySelector('[data-leaving]')).toBeNull()

    // Tapping to the left anchors the other edge.
    act(() => buttons()[0].click())
    expect(buttons()[0].getAttribute('aria-pressed')).toBe('true')
    expect(buttons()[2].hasAttribute('data-leaving')).toBe(true)
    expect(buttons()[2].getAttribute('data-origin')).toBe('right')
    act(() => vi.advanceTimersByTime(200))
    expect(group().querySelector('[data-leaving]')).toBeNull()
  })

  it('keeps the previous marker cancelled when taps come faster than the fade', () => {
    act(() => root.render(<Range />))
    const group = () => host.querySelector('.m3-btn-group')
    const buttons = () => [...group().querySelectorAll('button')]

    act(() => buttons()[2].click())
    expect(buttons()[1].hasAttribute('data-leaving')).toBe(true)
    act(() => buttons()[0].click())
    // Only the segment pressed before the latest change is marked.
    expect(group().querySelectorAll('[data-leaving]')).toHaveLength(1)
    expect(buttons()[2].hasAttribute('data-leaving')).toBe(true)
    expect(buttons()[1].hasAttribute('data-leaving')).toBe(false)
    expect(buttons()[0].getAttribute('aria-pressed')).toBe('true')
    // ... and it still clears once, on the same timer.
    act(() => vi.advanceTimersByTime(200))
    expect(group().querySelector('[data-leaving]')).toBeNull()
    expect(group().querySelectorAll('[aria-pressed="true"]')).toHaveLength(1)
  })

  it('leaves the markup alone when the pressed segment is tapped again', () => {
    const onSelect = vi.fn()
    act(() => root.render(<Range onSelect={onSelect} />))
    const group = () => host.querySelector('.m3-btn-group')
    // Move the selection once, so `data-animated` is already on the group.
    act(() => group().querySelectorAll('button')[2].click())
    act(() => vi.advanceTimersByTime(200))
    const before = group().outerHTML

    // The already-selected segment still reports its value, and nothing else changes.
    act(() => group().querySelector('[aria-pressed="true"]').click())
    expect(onSelect).toHaveBeenLastCalledWith(0)
    expect(group().outerHTML).toBe(before)
    expect(group().querySelector('[data-leaving]')).toBeNull()
  })

  it('clears a pending leaving timer on unmount without throwing', () => {
    act(() => root.render(<Range />))
    act(() => host.querySelectorAll('.m3-btn-group button')[2].click())
    expect(host.querySelector('[data-leaving]')).not.toBeNull()
    act(() => root.unmount())
    expect(() => vi.advanceTimersByTime(500)).not.toThrow()
  })
})

describe('ListItem', () => {
  // The row is four parts in one order, and a content row is not a picker row. The keyboard and
  // the click come from `tappable`, so these fail the moment the primitive writes its own.
  const render = el => { act(() => root.render(el)); return host.querySelector('.m3-list-item') }

  it('is one row: optional leading slot, one title, one meta line, then the children', () => {
    const row = render(<ListItem icon="calendar" title="This week" meta="28 Sept – 4 Oct · 3 days"
      trailing={<span data-trail />} onClick={() => {}}>
      <span data-kid />
    </ListItem>)
    // the leading slot comes first and holds the glyph
    const lead = row.firstElementChild
    expect(lead.classList.contains('m3-list-item-lead')).toBe(true)
    expect(lead.querySelector('svg')).toBeTruthy()
    // one title, one meta line, in that order, inside the text column
    expect(row.querySelectorAll('.m3-list-item-t')).toHaveLength(1)
    expect(row.querySelector('.m3-list-item-t').textContent).toBe('This week')
    const column = row.querySelector('.m3-list-item-m')
    expect(column.firstElementChild.classList.contains('m3-list-item-t')).toBe(true)
    expect(row.querySelectorAll('.m3-list-item-s')).toHaveLength(1)
    expect(row.querySelector('.m3-list-item-s').textContent).toBe('28 Sept – 4 Oct · 3 days')
    // the caller's badge strip sits under the meta line, inside the column
    const kid = row.querySelector('[data-kid]')
    expect(kid.parentElement).toBe(column)
    expect(row.querySelector('.m3-list-item-s').nextElementSibling).toBe(kid)
    // the trailing node is the row's last child
    expect(row.lastElementChild.hasAttribute('data-trail')).toBe(true)
  })

  it('drops the slots it was not given, so nothing renders after the column', () => {
    const row = render(<ListItem title="Empty week" />)
    expect(row.querySelector('.m3-list-item-lead')).toBeNull()
    expect(row.querySelector('.m3-list-item-s')).toBeNull()
    expect(row.lastElementChild).toBe(row.querySelector('.m3-list-item-m'))
    // no onClick, no button contract: a row to read, not one to act on
    expect(row.hasAttribute('role')).toBe(false)
    expect(row.hasAttribute('tabindex')).toBe(false)
  })

  it('keeps the caller class and passes its own attributes through', () => {
    const row = render(<ListItem title="Week" className="mine" data-week="w2" />)
    expect(row.classList.contains('mine')).toBe(true)
    expect(row.dataset.week).toBe('w2')
  })

  // A picture lead is additive: `lead` is the row's first child, unwrapped so the list sizes it,
  // and it wins over `icon` when a caller passes both. `icon` alone keeps the neutral tile.
  it('lets a caller lead with a picture instead of the glyph tile', () => {
    let row = render(<ListItem icon="calendar" title="Bench press" />)
    expect(row.firstElementChild.classList.contains('m3-list-item-lead')).toBe(true)

    row = render(<ListItem lead={<img className="thumb" data-poster />} icon="calendar" title="Bench press" />)
    const first = row.firstElementChild
    expect(first.hasAttribute('data-poster')).toBe(true)
    expect(row.querySelector('.m3-list-item-lead')).toBeNull()
  })

  it('is tappable the way every row in the app is', () => {
    const onClick = vi.fn()
    const row = render(<ListItem title="Week" onClick={onClick} />)
    // a div, so `tappable` is the only reason a keyboard can reach it
    expect(row.tagName).toBe('DIV')
    expect(row.getAttribute('role')).toBe('button')
    expect(row.getAttribute('tabindex')).toBe('0')

    act(() => row.click())
    expect(onClick).toHaveBeenCalledTimes(1)

    const key = k => {
      const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
      act(() => row.dispatchEvent(e))
      return e
    }
    expect(key('Enter').defaultPrevented).toBe(true)
    expect(onClick).toHaveBeenCalledTimes(2)
    const space = key(' ')
    expect(space.defaultPrevented).toBe(true)
    expect(onClick).toHaveBeenCalledTimes(3)
  })
})

describe('StatTile', () => {
  // The tile is three parts in one order, and a static tile is not tappable. The click and the
  // keyboard come from `tappable`, so these fail the moment the primitive writes its own.
  const render = el => { act(() => root.render(el)); return host.querySelector('.m3-stat-tile') }

  it('is one tile: the label line, the figure, then the context line', () => {
    const tile = render(<StatTile icon="calendar" label="Sessions" value="42" meta="this cycle" />)
    expect(tile.children).toHaveLength(3)
    // the label line comes first and holds the glyph before the label text
    const label = tile.firstElementChild
    expect(label.classList.contains('m3-stat-tile-l')).toBe(true)
    expect(label.firstElementChild.tagName.toLowerCase()).toBe('svg')
    expect(label.textContent).toBe('Sessions')
    // the figure is the second part and holds only the number
    const figure = label.nextElementSibling
    expect(figure.classList.contains('m3-stat-tile-v')).toBe(true)
    expect(figure.textContent).toBe('42')
    // the context line is the last part
    const meta = figure.nextElementSibling
    expect(meta.classList.contains('m3-stat-tile-s')).toBe(true)
    expect(meta.textContent).toBe('this cycle')
    expect(figure.nextElementSibling).toBe(tile.lastElementChild)
  })

  it('drops the slots it was not given, so nothing renders after the figure', () => {
    const tile = render(<StatTile label="Sessions" value="42" />)
    expect(tile.querySelector('.m3-stat-tile-l .icn')).toBeNull()
    expect(tile.querySelector('.m3-stat-tile-s')).toBeNull()
    expect(tile.lastElementChild).toBe(tile.querySelector('.m3-stat-tile-v'))
    // no onClick, no button contract: a tile to read, not one to act on
    expect(tile.classList.contains('tappable')).toBe(false)
    expect(tile.hasAttribute('role')).toBe(false)
    expect(tile.hasAttribute('tabindex')).toBe(false)
  })

  it('marks the lead figure in a class and leaves its size to the stylesheet', () => {
    const tile = render(<StatTile label="Body weight" value="81.4" lead />)
    const figure = tile.querySelector('.m3-stat-tile-v')
    expect(figure.classList.contains('m3-stat-tile-v-lead')).toBe(true)
    expect(figure.style.fontSize).toBe('')
  })

  it('paints the figure, and only the figure, with the tone', () => {
    const tile = render(<StatTile label="Weight 30d" value="+2.5" meta="vs. 30d ago" tone="red" lead />)
    const figure = tile.querySelector('.m3-stat-tile-v')
    expect(figure.style.color).toBe('red')
    // the tone is a colour and never a size, even on the lead
    expect(figure.style.fontSize).toBe('')
    for (const el of [tile, tile.querySelector('.m3-stat-tile-l'), tile.querySelector('.m3-stat-tile-s')]) {
      expect(el.style.color).toBe('')
    }
  })

  it('leaves the figure unpainted when it has no tone', () => {
    const tile = render(<StatTile label="Weight 30d" value="+2.5" />)
    expect(tile.querySelector('.m3-stat-tile-v').style.color).toBe('')
  })

  it('keeps the caller class and passes its own attributes through', () => {
    const tile = render(<StatTile label="Weeks" value="6" className="mine" data-kind="weeks" />)
    expect(tile.classList.contains('mine')).toBe(true)
    expect(tile.dataset.kind).toBe('weeks')
  })

  it('is tappable the way every tile in the app is', () => {
    const onClick = vi.fn()
    const tile = render(<StatTile label="Weeks" value="6" onClick={onClick} />)
    // a div, so `tappable` is the only reason a keyboard can reach it
    expect(tile.tagName).toBe('DIV')
    expect(tile.classList.contains('tappable')).toBe(true)
    expect(tile.getAttribute('role')).toBe('button')
    expect(tile.getAttribute('tabindex')).toBe('0')

    act(() => tile.click())
    expect(onClick).toHaveBeenCalledTimes(1)

    const key = k => {
      const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
      act(() => tile.dispatchEvent(e))
      return e
    }
    expect(key('Enter').defaultPrevented).toBe(true)
    expect(onClick).toHaveBeenCalledTimes(2)
    const space = key(' ')
    expect(space.defaultPrevented).toBe(true)
    expect(onClick).toHaveBeenCalledTimes(3)
  })
})
