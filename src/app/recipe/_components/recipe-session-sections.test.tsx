import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BASE_RECIPE } from '@/lib/__tests__/fixtures'
import GuidedBrewStep from '@/app/recipes/[id]/brew/GuidedBrewStep'
import { StaticRecipeStepsSection } from './RecipeSessionSections'

const actions = {
  onDiscard: () => {},
  onFeedback: () => {},
  onFinish: () => {},
  onNextStep: () => {},
  onOpenRecipe: () => {},
  onToggleTimer: () => {},
}

describe('recipe session step sections', () => {
  it('renders static brew steps on /recipe without timer controls', () => {
    const html = renderToStaticMarkup(
      <StaticRecipeStepsSection recipe={BASE_RECIPE} />,
    )

    expect(html).toContain('Brew Steps')
    expect(html).not.toContain('Start timer')
    expect(html).not.toContain('Stop brew')
  })

  it('shows and announces the current step without repeating earlier instructions', () => {
    const html = renderToStaticMarkup(
      <GuidedBrewStep
        activeStepIndex={1}
        elapsedSeconds={60}
        {...actions}
        overageSeconds={0}
        recipe={BASE_RECIPE}
        status="running"
      />,
    )

    expect(html).toContain('Finish brew')
    expect(html).toContain('Next step')
    expect(html).toContain('1:00')
    expect(html).toContain('Step 2 of 3')
    expect(html).toContain('First pour')
    expect(html).toContain('140 <span>g total</span>')
    expect(html).toContain('Add 110 g')
    expect(html).not.toContain('Bloom')
  })

  it.each([[180, 0, '3:00'], [181, 1, '3:01']] as const)(
    'shows overage only beyond the target and keeps Finish available at %i seconds',
    (elapsedSeconds, overageSeconds, formattedTime) => {
      const html = renderToStaticMarkup(
        <GuidedBrewStep
          activeStepIndex={2}
          elapsedSeconds={elapsedSeconds}
          {...actions}
          overageSeconds={overageSeconds}
          recipe={BASE_RECIPE}
          status="running"
        />,
      )

      expect(html.includes('Over target')).toBe(overageSeconds > 0)
      expect(html.includes('0:01 past target')).toBe(overageSeconds > 0)
      expect(html).toContain(formattedTime)
      expect(html).toContain('Finish brew')
      expect(html).toContain('aria-disabled="true"')
      expect(html).toContain('Next step')
    },
  )

  it('retains final time and offers feedback and recipe saving separately', () => {
    const html = renderToStaticMarkup(
      <GuidedBrewStep
        activeStepIndex={2}
        elapsedSeconds={185}
        {...actions}
        overageSeconds={5}
        recipe={BASE_RECIPE}
        status="finished"
      />,
    )

    expect(html).toContain('Brew complete')
    expect(html).toContain('Final brew time')
    expect(html).toContain('3:05')
    expect(html).toContain('Give feedback')
    expect(html).toContain('Recipe details and save options')
  })
})
