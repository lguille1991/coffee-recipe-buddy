// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { useWakeLockTimer } from './useWakeLockTimer'

it('catches up after a delayed callback and on resume, then resets and starts fresh', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  const release = vi.fn().mockResolvedValue(undefined)
  const request = vi.fn().mockResolvedValue({
    released: false, release, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  })
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
  const root = createRoot(document.createElement('div'))
  let timer!: ReturnType<typeof useWakeLockTimer>
  function Probe() {
    timer = useWakeLockTimer('0:20', ['0:00', '0:10', '0:20'])
    return null
  }

  try {
    act(() => root.render(<Probe />))
    await act(async () => timer.startTimer())
    expect(timer.activeStepIndex).toBe(0)
    expect(request).toHaveBeenCalledTimes(1)

    vi.setSystemTime(Date.now() + 10_500)
    act(() => vi.advanceTimersByTime(1_000))
    expect(timer.elapsedSeconds).toBe(11)
    expect(timer.activeStepIndex).toBe(1)
    expect(timer.getStepProgress(1)).toBeCloseTo(0.1)

    visibility.mockReturnValue('hidden')
    await act(async () => document.dispatchEvent(new Event('visibilitychange')))
    expect(release).toHaveBeenCalledTimes(1)
    vi.setSystemTime(Date.now() + 10_000)
    visibility.mockReturnValue('visible')
    await act(async () => document.dispatchEvent(new Event('visibilitychange')))
    expect(timer.elapsedSeconds).toBe(21)
    expect(timer.activeStepIndex).toBe(2)
    expect(timer.timerOverrun).toBe(true)
    expect(request).toHaveBeenCalledTimes(2)

    await act(async () => timer.resetTimer())
    expect(timer.elapsedSeconds).toBe(0)
    expect(timer.activeStepIndex).toBe(-1)
    expect(release).toHaveBeenCalledTimes(2)
    await act(async () => timer.startTimer())
    act(() => vi.advanceTimersByTime(1_000))
    expect(timer.elapsedSeconds).toBe(1)
    act(() => timer.resetTimer())
    expect(timer.status).toBe('idle')
    expect(timer.elapsedSeconds).toBe(0)
  } finally {
    act(() => root.unmount())
    Reflect.deleteProperty(navigator, 'wakeLock')
    visibility.mockRestore()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})

it('freezes elapsed time and the active step on pause and finish', () => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const root = createRoot(document.createElement('div'))
  let timer!: ReturnType<typeof useWakeLockTimer>

  function Probe() {
    timer = useWakeLockTimer('0:20', ['0:00', '0:10', '0:20'])
    return null
  }

  try {
    act(() => root.render(<Probe />))
    act(() => timer.startTimer())
    act(() => vi.advanceTimersByTime(10_750))
    act(() => timer.pauseTimer())
    act(() => vi.advanceTimersByTime(30_000))
    expect(timer.status).toBe('paused')
    expect(timer.elapsedSeconds).toBe(10)
    expect(timer.activeStepIndex).toBe(1)

    act(() => timer.startTimer())
    act(() => vi.advanceTimersByTime(250))
    act(() => timer.finishTimer())
    act(() => vi.advanceTimersByTime(30_000))
    expect(timer.status).toBe('finished')
    expect(timer.elapsedSeconds).toBe(11)
    expect(timer.activeStepIndex).toBe(1)
  } finally {
    act(() => root.unmount())
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})

it('reports unavailable and denied wake locks, retries on return, and reports release', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const visible = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  const sentinel = Object.assign(new EventTarget(), { released: false, release: vi.fn().mockResolvedValue(undefined) })
  const request = vi.fn().mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError')).mockResolvedValue(sentinel)
  const root = createRoot(document.createElement('div'))
  let timer!: ReturnType<typeof useWakeLockTimer>

  function Probe() {
    timer = useWakeLockTimer('0:20', ['0:00', '0:10', '0:20'])
    return null
  }

  try {
    act(() => root.render(<Probe />))
    await act(async () => timer.restoreTimer({ status: 'running', elapsedMs: 0, startedAt: Date.now() - 25_000 }))
    expect(timer.wakeLockIssue).toBe('unavailable')
    expect(timer.status).toBe('running')
    expect(timer.activeStepIndex).toBe(2)
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
    await act(async () => window.dispatchEvent(new Event('pageshow')))
    expect(timer.wakeLockIssue).toBe('denied')

    visible.mockReturnValue('hidden')
    await act(async () => document.dispatchEvent(new Event('visibilitychange')))
    act(() => vi.advanceTimersByTime(30_000))
    expect(timer.elapsedSeconds).toBe(25)
    visible.mockReturnValue('visible')
    await act(async () => document.dispatchEvent(new Event('visibilitychange')))
    expect(timer.elapsedSeconds).toBe(55)
    expect(timer.wakeLockIssue).toBeNull()
    expect(timer.status).toBe('running')

    sentinel.released = true
    act(() => sentinel.dispatchEvent(new Event('release')))
    expect(timer.wakeLockIssue).toBe('released')
  } finally {
    act(() => root.unmount())
    Reflect.deleteProperty(navigator, 'wakeLock')
    visible.mockRestore()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})
