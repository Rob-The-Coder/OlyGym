// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DownloadProgress } from './Settings.jsx'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

// DownloadProgress is the sheet body the native updater pushes byte counts into: installApk
// opens it, hands it a ref, and calls the setter it exposes with (received, total). Rendering
// it on its own drives exactly that path. The module imports still have to resolve, so the
// mocks are the same set Settings.update.test.jsx needs.
vi.mock('../store/useStore.js', () => {
  const snap = () => ({ S: {}, update: vi.fn(), replaceState: vi.fn() })
  const useStore = selector => selector ? selector(snap()) : snap()
  useStore.getState = snap
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../store/useUI.js', () => {
  const snap = () => ({ toast: vi.fn(), openSheet: vi.fn() })
  const useUI = selector => selector ? selector(snap()) : snap()
  useUI.getState = snap
  return { useUI }
})
vi.mock('react-router-dom', () => ({ useNavigate: () => () => {} }))
vi.mock('../lib/wakelock.js', () => ({ wakeLockSupported: () => false }))
vi.mock('../lib/mobile.js', () => ({
  MOBILE: false,
  isAndroid: () => Promise.resolve(false),
  isDevBuild: () => Promise.resolve(false),
  shareExport: vi.fn(), syncReminder: vi.fn(),
}))
vi.mock('../lib/update.js', () => ({
  checkForUpdate: vi.fn(), checkForDevUpdate: vi.fn(), downloadAndInstall: vi.fn(),
  DEV_RELEASES_PAGE: '', RELEASES_PAGE: '',
}))
vi.mock('../sheets.jsx', () => ({
  weightClassesSheet: vi.fn(), effortHelpSheet: vi.fn(), starterPlanSheet: vi.fn(),
  confirmSheet: vi.fn(), equipmentProfileSheet: vi.fn(), menuSheet: vi.fn(),
  importCoachPlan: vi.fn(), importCoachPlanFromDrive: vi.fn(),
  timePickerSheet: vi.fn(), REMINDER_TIMES: [],
}))

globalThis.__APP_VERSION__ ??= 'test'

let host, root
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

// The ref callback is how installApk keeps the setter without re-rendering Settings.
const mount = () => {
  let setter = null
  act(() => root.render(<DownloadProgress ref={fn => { setter = fn }} />))
  return (received, total) => act(() => setter(received, total))
}
const bar = () => host.querySelector('.m3-progress i')
const text = () => host.querySelector('.muted.small').textContent

describe('DownloadProgress', () => {
  it('starts empty and follows the setter, rounding the percentage like before', () => {
    const push = mount()
    expect(host.querySelector('h3').textContent).toBe('Downloading update…')
    expect(text()).toBe('Starting download…')
    expect(bar().style.width).toBe('0%')

    push(42, 100)
    expect(text()).toBe('42 %')
    expect(bar().style.width).toBe('42%')

    push(1, 3)
    expect(text()).toBe('33 %')                  // Math.round(100 / 3), unchanged
    expect(bar().style.width).toBe('33%')
  })

  it('reports megabytes and leaves the fill at 0% when the server sends no total', () => {
    const push = mount()
    push(1_500_000, 0)
    expect(text()).toBe('1.5 MB')
    expect(bar().style.width).toBe('0%')
  })
})
