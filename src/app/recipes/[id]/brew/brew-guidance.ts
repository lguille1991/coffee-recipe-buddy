import type { ManualBrewStep } from '@/lib/brew-recovery'
import { parseTimeToSeconds } from '@/app/recipe/_hooks/useWakeLockTimer'
import type { RecipeWithAdjustment } from '@/types/recipe'

export function getBrewGuidance(
  recipe: RecipeWithAdjustment, activeStepIndex: number, elapsed: number, manual: ManualBrewStep | null,
) {
  const index = Math.max(0, activeStepIndex)
  const step = recipe.steps[index]
  if (!step) return null

  if (activeStepIndex < 0) {
    const remaining = parseTimeToSeconds(step.time) - elapsed
    return {
      phase: 'ready', action: 'Get ready for the first step.', amount: 0, total: null,
      next: remaining > 0 ? { label: 'First step in', seconds: remaining } : null,
    }
  }

  const nextStep = recipe.steps[index + 1]
  const scheduled = parseTimeToSeconds(step.time)
  const start = manual?.index === index ? Math.min(manual.at, scheduled) : scheduled
  const target = parseTimeToSeconds(recipe.parameters.total_time)
  const nextAt = nextStep ? parseTimeToSeconds(nextStep.time) : target
  // Older recipes have free-form instructions. Only split an explicitly timed, single pour.
  const timedPour = step.water_poured_g > 0
    ? /^Pour\s+\d+(?:\.\d+)?\s*g\s+over\s+(\d+)\s*(?:s|sec(?:onds?)?)(?:\s*\(~[\d.]+g\/s\))?(?: to bloom evenly| for the first 40% balance control| and wet all the grounds)?\.?$/i.exec(step.action.trim())
    : null
  const pourEnds = timedPour ? start + Number(timedPour[1]) : Infinity
  const waitsAfterPour = Number.isFinite(nextAt) && pourEnds < nextAt
  const waiting = waitsAfterPour && elapsed >= pourEnds
  const bloom = index === 0 && /\bbloom\b/i.test(step.action)
  const action = waiting
    ? !nextStep ? 'Let the brew finish.' : bloom ? 'Wait for the bloom before the next pour.' : 'Wait for the next step.'
    : step.action

  let nextLabel = 'Next step in'
  if (nextStep?.water_poured_g) nextLabel = 'Next pour in'
  if (recipe.method === 'aeropress' && /^Press\b/i.test(nextStep?.action ?? '')) nextLabel = 'Press in'
  const next = waitsAfterPour && !waiting
    ? { label: bloom ? 'Bloom wait in' : 'Wait in', seconds: pourEnds - elapsed }
    : nextStep && nextAt > elapsed
      ? { label: nextLabel, seconds: nextAt - elapsed }
      : !nextStep && target > elapsed
        ? { label: 'Brew target in', seconds: target - elapsed }
        : null

  return {
    phase: index + (waiting ? ':wait' : ':step'),
    action,
    amount: waiting ? 0 : step.water_poured_g,
    total: step.water_accumulated_g,
    next,
  }
}

export type BrewGuidance = NonNullable<ReturnType<typeof getBrewGuidance>>
