import { expect, it } from 'vitest'
import { generateDeterministicRecipe } from '@/lib/deterministic-recipe-engine'
import { getBrewGuidance } from './brew-guidance'

const recipe = generateDeterministicRecipe({
  method: 'v60', bean: { process: 'washed', roast_level: 'medium' },
  goal: 'balanced', targetWaterG: 250, evaluationDate: '2027-01-02',
})

it('switches between pouring, waiting, and the scheduled next pour', () => {
  expect(getBrewGuidance(recipe, 0, 14, null)).toMatchObject({
    amount: 50, total: 50, next: { label: 'Bloom wait in', seconds: 1 },
  })
  expect(getBrewGuidance(recipe, 0, 15, null)).toMatchObject({
    action: 'Wait for the bloom before the next pour.', amount: 0, total: 50,
    next: { label: 'Next pour in', seconds: 43 },
  })
  expect(getBrewGuidance(recipe, 1, 58, null)).toMatchObject({ amount: 100, total: 150 })
})

it('starts a manual pour from the early tap and keeps later scheduled boundaries', () => {
  const manual = { index: 1, at: 30 }
  expect(getBrewGuidance(recipe, 1, 60, manual)).toMatchObject({ amount: 100, next: { seconds: 1 } })
  expect(getBrewGuidance(recipe, 1, 61, manual)).toMatchObject({ amount: 0, total: 150, next: { seconds: 55 } })
  expect(getBrewGuidance(recipe, 2, 116, manual)).toMatchObject({ amount: 100, total: 250 })
})

it('keeps old and multi-action instructions intact when a pour duration is uncertain', () => {
  const edited = { ...recipe, steps: recipe.steps.map((step, i) => i === 0
    ? { ...step, action: 'Pour 50g over 15s, then swirl the brewer.' } : step) }
  expect(getBrewGuidance(edited, 0, 17, null)).toMatchObject({
    action: 'Pour 50g over 15s, then swirl the brewer.', next: { seconds: 41 },
  })
  const malformed = { ...recipe, steps: [{ ...recipe.steps[0], time: 'unknown' }] }
  expect(getBrewGuidance(malformed, -1, 18, null)?.next).toBeNull()
})
