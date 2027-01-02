import { z } from 'zod'

const MAX_AGE_MS = 6 * 60 * 60 * 1000

const timingFields = { elapsedMs: z.number().int().min(0).max(MAX_AGE_MS) }
const timingSchema = z.discriminatedUnion('status', [
  z.object({ ...timingFields, status: z.literal('running'), startedAt: z.number().int().positive() }),
  z.object({ ...timingFields, status: z.literal('paused') }),
])

const runSchema = z.object({
  signature: z.string(),
  savedAt: z.number().int().positive(),
  timing: timingSchema,
  manual: z.object({ index: z.number().int().nonnegative(), at: z.number().int().nonnegative() }).nullable(),
})

export type BrewTiming = z.infer<typeof timingSchema>
export type ManualBrewStep = NonNullable<z.infer<typeof runSchema>['manual']>
export type BrewRecovery = Pick<z.infer<typeof runSchema>, 'timing' | 'manual'>

export function getBrewElapsedMs(timing: BrewTiming, now = Date.now()) {
  return timing.elapsedMs + (timing.status === 'running' ? Math.max(0, now - timing.startedAt) : 0)
}

function storageKey(recipeHref: string) {
  return 'guided_brew_v1:' + recipeHref
}

export function clearBrewRecovery(recipeHref: string) {
  try {
    window.sessionStorage.removeItem(storageKey(recipeHref))
  } catch {
    // Brewing still works when browser storage is blocked.
  }
}

export function saveBrewRecovery(recipeHref: string, signature: string, run: BrewRecovery) {
  try {
    window.sessionStorage.setItem(storageKey(recipeHref), JSON.stringify({
      ...run, signature, savedAt: Date.now(),
    }))
  } catch {
    // Recovery is optional when browser storage is blocked or full.
  }
}

export function readBrewRecovery(recipeHref: string, signature: string, stepCount: number): BrewRecovery | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey(recipeHref))
    if (!raw) return null
    const result = runSchema.safeParse(JSON.parse(raw))
    if (result.success) {
      const { savedAt, signature: storedSignature, timing, manual } = result.data
      const now = Date.now()
      const elapsedMs = getBrewElapsedMs(timing, now)
      if (storedSignature === signature && savedAt <= now && now - savedAt <= MAX_AGE_MS &&
          elapsedMs <= MAX_AGE_MS &&
          (timing.status === 'paused' || timing.startedAt <= savedAt) &&
          (!manual || (manual.index < stepCount && manual.at <= elapsedMs / 1000))) {
        return { timing, manual }
      }
    }
  } catch {
    // Invalid or inaccessible storage is treated as no pending run.
  }
  clearBrewRecovery(recipeHref)
  return null
}
