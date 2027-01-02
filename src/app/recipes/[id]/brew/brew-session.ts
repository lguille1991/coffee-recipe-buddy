import type { BrewTimerStatus } from '@/app/recipe/_hooks/useWakeLockTimer'

export function shouldGuardBrewExit(status: BrewTimerStatus) {
  return status === 'running' || status === 'paused'
}
