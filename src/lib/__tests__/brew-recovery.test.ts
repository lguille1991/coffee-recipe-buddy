// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearBrewRecovery, getBrewElapsedMs, readBrewRecovery, saveBrewRecovery } from '@/lib/brew-recovery'
import { recipeSessionStorage } from '@/lib/recipe-session-storage'
import { BASE_RECIPE } from './fixtures'

beforeEach(() => {
  vi.useFakeTimers()
  window.sessionStorage.clear()
  window.localStorage.clear()
})
afterEach(() => vi.useRealTimers())

it('keeps paused time exact and isolates different saved recipes', () => {
  const run = { timing: { status: 'paused' as const, elapsedMs: 5279 }, manual: { index: 1, at: 4 } }
  saveBrewRecovery('/recipes/1', 'recipe one', run)
  vi.advanceTimersByTime(40_000)
  expect(readBrewRecovery('/recipes/2', 'recipe one', 3)).toBeNull()
  expect(readBrewRecovery('/recipes/1', 'recipe one', 3)).toEqual(run)
  expect(getBrewElapsedMs(run.timing)).toBe(5279)
  expect(readBrewRecovery('/recipes/1', 'an edited recipe', 3)).toBeNull()
  expect(readBrewRecovery('/recipes/1', 'recipe one', 3)).toBeNull()
})

it('advances a running checkpoint and removes stale, malformed, and discarded data', () => {
  const timing = { status: 'running' as const, elapsedMs: 5000, startedAt: Date.now() }
  saveBrewRecovery('/recipe', 'guest', { timing, manual: null })
  vi.advanceTimersByTime(58_000)
  expect(getBrewElapsedMs(readBrewRecovery('/recipe', 'guest', 3)!.timing)).toBe(63_000)
  vi.advanceTimersByTime(7 * 60 * 60_000)
  expect(readBrewRecovery('/recipe', 'guest', 3)).toBeNull()
  window.sessionStorage.setItem('guided_brew_v1:/recipe', 'malformed')
  expect(readBrewRecovery('/recipe', 'guest', 3)).toBeNull()
  expect(window.sessionStorage.getItem('guided_brew_v1:/recipe')).toBeNull()
  saveBrewRecovery('/recipe', 'guest', { timing: { status: 'paused', elapsedMs: 30 }, manual: null })
  clearBrewRecovery('/recipe')
  expect(readBrewRecovery('/recipe', 'guest', 3)).toBeNull()
})

it('invalidates an unfinished guest run when a new recipe is written', () => {
  saveBrewRecovery('/recipe', 'guest', { timing: { status: 'paused', elapsedMs: 1000 }, manual: null })
  recipeSessionStorage.setRecipe(BASE_RECIPE)
  expect(readBrewRecovery('/recipe', 'guest', 3)).toBeNull()
})
