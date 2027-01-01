import { describe, expect, it } from 'vitest'
import { BASE_RECIPE } from '@/lib/__tests__/fixtures'
import { getBrewSuggestion } from './brew-feedback'

describe('next-brew advice', () => {
  it('uses acidity and sweetness together to suggest an adjustment within the recipe range', () => {
    const recipe = structuredClone(BASE_RECIPE)
    const suggestion = getBrewSuggestion(recipe, 'k_ultra', { acidity: 5, sweetness: 2 }, '')
    expect(suggestion.action).toBe('Set your grinder to 81 clicks (was 82 clicks).')
    expect(recipe).toEqual(BASE_RECIPE)
  })

  it('uses light body together with low sweetness', () => {
    expect(getBrewSuggestion(BASE_RECIPE, 'k_ultra', { body: 1, sweetness: 2 }, '').action)
      .toContain('81 clicks')
  })

  it('prioritizes an explicit drain cue when ratings point the other way', () => {
    expect(getBrewSuggestion(BASE_RECIPE, 'k_ultra', { acidity: 5, sweetness: 2 }, ' Slow drain. '))
      .toEqual({ action: 'Set your grinder to 84 clicks (was 82 clicks).', reason: 'You noted a slow drain.' })
  })

  it.each(['The drain was not slow.', 'I expected a slow drain, but it was fast.', ''])(
    'does not infer a symptom from arbitrary or absent comments (%s)',
    comments => {
      expect(getBrewSuggestion(BASE_RECIPE, 'k_ultra', {}, comments).action).toContain('Repeat')
    },
  )

  it('does not prescribe a change for an isolated acidity rating', () => {
    expect(getBrewSuggestion(BASE_RECIPE, 'k_ultra', { acidity: 5 }, '').action).toContain('Repeat')
  })

  it('handles a legacy recipe without a numeric operating range', () => {
    const recipe = { ...BASE_RECIPE, range_logic: { ...BASE_RECIPE.range_logic, final_operating_range: 'Manual' } }
    expect(getBrewSuggestion(recipe, 'k_ultra', {}, 'too sour').action).toContain('Repeat')
  })
})
