'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type WakeLockSentinelLike = {
  released: boolean
  release: () => Promise<void>
  addEventListener: (type: 'release', listener: () => void) => void
  removeEventListener: (type: 'release', listener: () => void) => void
}

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>
  }
}

export function parseTimeToSeconds(value: string): number {
  const lower = value.split('–')[0].trim()
  const [minutes, seconds] = lower.split(':').map(Number)
  return minutes * 60 + seconds
}

export function formatElapsed(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
}

export type BrewTimerStatus = 'idle' | 'running' | 'paused' | 'finished'

export function useWakeLockTimer(totalTime: string, stepTimes: string[]) {
  const [status, setStatus] = useState<BrewTimerStatus>('idle')
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const startedAtRef = useRef<number | null>(null)
  const accumulatedMsRef = useRef(0)
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null)
  const wakeLockReleaseHandlerRef = useRef<(() => void) | null>(null)

  const releaseWakeLock = useCallback(async () => {
    const wakeLock = wakeLockRef.current
    const releaseHandler = wakeLockReleaseHandlerRef.current

    wakeLockRef.current = null
    wakeLockReleaseHandlerRef.current = null

    if (!wakeLock) return

    if (releaseHandler) {
      wakeLock.removeEventListener('release', releaseHandler)
    }

    if (!wakeLock.released) {
      try {
        await wakeLock.release()
      } catch {
        // Ignore release errors from browsers that already dropped the lock.
      }
    }
  }, [])

  const requestWakeLock = useCallback(async () => {
    if (typeof document === 'undefined' || document.visibilityState !== 'visible') return

    const wakeLockApi = (navigator as NavigatorWithWakeLock).wakeLock
    const interval = intervalRef.current
    if (!wakeLockApi || wakeLockRef.current || interval === null) return

    try {
      const wakeLock = await wakeLockApi.request('screen')
      if (intervalRef.current !== interval || document.visibilityState !== 'visible' || wakeLockRef.current) {
        if (!wakeLock.released) await wakeLock.release()
        return
      }
      if (wakeLock.released) return
      const handleRelease = () => {
        wakeLockRef.current = null
        wakeLockReleaseHandlerRef.current = null
      }

      wakeLock.addEventListener('release', handleRelease)
      wakeLockRef.current = wakeLock
      wakeLockReleaseHandlerRef.current = handleRelease
    } catch {
      // Some mobile browsers may reject the request based on battery, policy, or support.
    }
  }, [])

  const updateElapsed = useCallback(() => {
    const startedAt = startedAtRef.current
    if (startedAt !== null) {
      const elapsedMs = accumulatedMsRef.current + Math.max(0, Date.now() - startedAt)
      setElapsedSeconds(Math.floor(elapsedMs / 1000))
    }
  }, [])

  useEffect(() => {
    return () => {
      if (intervalRef.current !== null) clearInterval(intervalRef.current)
      intervalRef.current = null
      startedAtRef.current = null
      void releaseWakeLock()
    }
  }, [releaseWakeLock])

  useEffect(() => {
    async function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        updateElapsed()
        await requestWakeLock()
        return
      }

      await releaseWakeLock()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pageshow', updateElapsed)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pageshow', updateElapsed)
    }
  }, [releaseWakeLock, requestWakeLock, updateElapsed])

  const startTimer = useCallback(() => {
    if (status !== 'idle' && status !== 'paused') return
    if (intervalRef.current !== null) return
    startedAtRef.current = Date.now()
    setStatus('running')
    intervalRef.current = setInterval(updateElapsed, 1000)
    void requestWakeLock()
  }, [requestWakeLock, status, updateElapsed])

  const freezeTimer = useCallback(() => {
    if (intervalRef.current !== null) clearInterval(intervalRef.current)
    intervalRef.current = null
    const startedAt = startedAtRef.current
    if (startedAt !== null) accumulatedMsRef.current += Math.max(0, Date.now() - startedAt)
    startedAtRef.current = null
    void releaseWakeLock()
  }, [releaseWakeLock])

  const pauseTimer = useCallback(() => {
    if (status !== 'running') return
    freezeTimer()
    setElapsedSeconds(Math.floor(accumulatedMsRef.current / 1000))
    setStatus('paused')
  }, [freezeTimer, status])

  const finishTimer = useCallback(() => {
    if (status !== 'running' && status !== 'paused') return
    freezeTimer()
    setElapsedSeconds(Math.floor(accumulatedMsRef.current / 1000))
    setStatus('finished')
  }, [freezeTimer, status])

  const resetTimer = useCallback(() => {
    freezeTimer()
    accumulatedMsRef.current = 0
    setElapsedSeconds(0)
    setStatus('idle')
  }, [freezeTimer])

  const totalTimeSeconds = parseTimeToSeconds(totalTime)
  const timerOverrun = elapsedSeconds > totalTimeSeconds && totalTimeSeconds > 0
  const activeStepIndex = status !== 'idle'
    ? stepTimes.reduce((active, time, index) => {
        return parseTimeToSeconds(time) <= elapsedSeconds ? index : active
      }, -1)
    : -1

  const getStepProgress = useCallback((index: number) => {
    if (activeStepIndex !== index) return 0

    const stepStart = parseTimeToSeconds(stepTimes[index])
    const nextStart = index + 1 < stepTimes.length
      ? parseTimeToSeconds(stepTimes[index + 1])
      : totalTimeSeconds

    if (nextStart <= stepStart) return 1
    return Math.min(1, (elapsedSeconds - stepStart) / (nextStart - stepStart))
  }, [activeStepIndex, elapsedSeconds, stepTimes, totalTimeSeconds])

  return {
    activeStepIndex,
    elapsedSeconds,
    getStepProgress,
    finishTimer,
    pauseTimer,
    resetTimer,
    startTimer,
    timerOverrun,
    status,
    totalTimeSeconds,
  }
}
