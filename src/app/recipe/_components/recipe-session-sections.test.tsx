import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BASE_RECIPE } from '@/lib/__tests__/fixtures'
import GuidedBrewStep from '@/app/recipes/[id]/brew/GuidedBrewStep'
import { StaticRecipeStepsSection } from './RecipeSessionSections'

describe('recipe session step sections', () => {
  it('renders static brew steps on /recipe without timer controls', () => {
    const html = renderToStaticMarkup(
      <StaticRecipeStepsSection recipe={BASE_RECIPE} />,
    )

    expect(html).toContain('Brew Steps')
    expect(html).not.toContain('Start timer')
    expect(html).not.toContain('Stop timer')
  })

  it('shows and announces the current step without repeating earlier instructions', () => {
    const html = renderToStaticMarkup(
      <GuidedBrewStep
        activeStepIndex={1}
        elapsedSeconds={60}
        onToggleTimer={() => {}}
        recipe={BASE_RECIPE}
        targetReached={false}
        timerRunning
      />,
    )

    expect(html).toContain('Stop timer')
    expect(html).toContain('1:00')
    expect(html).toContain('Step 2 of 3')
    expect(html).toContain('First pour')
    expect(html).toContain('140 g total')
    expect(html).not.toContain('Bloom')
  })

  it('announces the target while keeping the timer available to stop', () => {
    const html = renderToStaticMarkup(
      <GuidedBrewStep
        activeStepIndex={2}
        elapsedSeconds={181}
        onToggleTimer={() => {}}
        recipe={BASE_RECIPE}
        targetReached
        timerRunning
      />,
    )

    expect(html).toContain('Target time reached')
    expect(html).toContain('3:01')
    expect(html).toContain('Stop timer')
  })
})
