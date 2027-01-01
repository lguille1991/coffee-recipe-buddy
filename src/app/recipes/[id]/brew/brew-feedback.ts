import { applyFeedbackAdjustment } from '@/lib/adjustment-engine'
import type { GrinderId, RecipeWithAdjustment, Symptom } from '@/types/recipe'

export type BrewRatings = Partial<Record<'acidity' | 'sweetness' | 'body', number>>

const commentCues = new Map<string, { symptom: Symptom; reason: string }>([
  ['too sour', { symptom: 'too_acidic', reason: 'You noted that the brew was too sour.' }],
  ['too bitter', { symptom: 'too_bitter', reason: 'You noted that the brew was too bitter.' }],
  ['slow drain', { symptom: 'slow_drain', reason: 'You noted a slow drain.' }],
  ['fast drain', { symptom: 'fast_drain', reason: 'You noted a fast drain.' }],
])

const repeatBrew = 'Repeat the same recipe and compare the cup once it has cooled a little.'

export function getBrewSuggestion(
  recipe: RecipeWithAdjustment,
  grinder: GrinderId,
  ratings: BrewRatings,
  comments: string,
): { action: string; reason: string } {
  const cue = commentCues.get(comments.trim().toLowerCase().replace(/[.!?]+$/, ''))
  const bright = (ratings.acidity ?? 0) >= 4
  const lowSweetness = (ratings.sweetness ?? 5) <= 2
  const lightBody = (ratings.body ?? 5) <= 2
  const symptom = cue?.symptom ?? (
    bright && lowSweetness ? 'too_acidic' :
      lowSweetness && lightBody ? 'flat_lifeless' : null
  )
  const reason = cue?.reason ?? (symptom === 'too_acidic'
    ? 'You rated the cup high in acidity and low in sweetness.'
    : 'You rated the cup low in sweetness and light in body.')

  if (!symptom) {
    return { action: repeatBrew, reason: 'Your ratings don’t point to one clear recipe change.' }
  }

  // Manual and legacy recipes can lack the numeric grind settings the shared rules need.
  try {
    const { adjustment, recipe: candidate } = applyFeedbackAdjustment(recipe, symptom, 1, grinder)
    const { variable_changed: variable, previous_value: previous, new_value: next } = adjustment
    if (variable === 'technique') {
      const action = symptom === 'slow_drain' ? 'Pour more gently.' : 'Wet all the grounds evenly during the bloom.'
      return { action, reason }
    }
    if (previous !== next) {
      const action = variable === 'grind' ? `Set your grinder to ${next} (was ${previous}).`
        : variable === 'temperature' ? `Set the water to ${next} (was ${previous}).`
          : `Keep the same dose and use ${candidate.parameters.water_g} g water (was ${recipe.parameters.water_g} g).`
      return { action, reason }
    }
  } catch {
    return { action: repeatBrew, reason: 'This recipe has no usable grind range for a specific adjustment.' }
  }

  return { action: repeatBrew, reason: 'This recipe is already at the adjustment limit for that change.' }
}
