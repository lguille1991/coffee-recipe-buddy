// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { BASE_RECIPE } from '@/lib/__tests__/fixtures'
import GuidedBrewStep from './GuidedBrewStep'

it.each(['next', 'outside'] as const)(
  'keeps the Next target and keyboard focus stable on the final step (focused: %s)',
  focused => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const outside = document.body.appendChild(document.createElement('button'))
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    const nextStep = vi.fn()
    const finish = vi.fn()

    function render(stepIndex: number, elapsedSeconds: number) {
      act(() => root.render(
        <GuidedBrewStep
          activeStepIndex={stepIndex}
          elapsedSeconds={elapsedSeconds}
          onDiscard={() => {}}
          onFeedback={() => {}}
          onFinish={finish}
          onNextStep={nextStep}
          onOpenRecipe={() => {}}
          onToggleTimer={() => {}}
          overageSeconds={0}
          recipe={BASE_RECIPE}
          status="running"
        />,
      ))
    }

    try {
      render(1, 89)
      const next = Array.from(container.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Next step')
      const finishButton = next?.nextElementSibling
      expect(next?.textContent).toContain('Next step')
      const initialFocus = focused === 'next' ? next : outside
      initialFocus?.focus()

      render(2, 90)

      expect(next?.isConnected).toBe(true)
      expect(next?.nextElementSibling).toBe(finishButton)
      expect(next?.getAttribute('aria-disabled')).toBe('true')
      expect(document.activeElement).toBe(initialFocus)
      act(() => next?.click())
      expect(nextStep).not.toHaveBeenCalled()
      expect(finish).not.toHaveBeenCalled()
    } finally {
      act(() => root.unmount())
      container.remove()
      outside.remove()
      vi.unstubAllGlobals()
    }
  },
)

it('announces each pour phase with the cumulative target without announcing countdown ticks', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  const recipe = {
    ...BASE_RECIPE,
    steps: BASE_RECIPE.steps.map((step, index) =>
      index === 0 ? { ...step, action: 'Pour 30g over 10s to bloom evenly' } : step,
    ),
  }

  function render(elapsedSeconds: number) {
    act(() => root.render(
      <GuidedBrewStep
        activeStepIndex={0}
        elapsedSeconds={elapsedSeconds}
        onDiscard={() => {}}
        onFeedback={() => {}}
        onFinish={() => {}}
        onNextStep={() => {}}
        onOpenRecipe={() => {}}
        onToggleTimer={() => {}}
        overageSeconds={0}
        recipe={recipe}
        status="running"
      />,
    ))
  }

  try {
    render(9)
    const live = container.querySelector('[aria-live="polite"]')
    expect(live?.textContent).toContain('Pour 30g over 10s to bloom evenly 30 grams total')
    render(10)
    expect(container.querySelector('[aria-live="polite"]')).toBe(live)
    const wait = live?.textContent
    expect(wait).toContain('Wait for the bloom before the next pour. 30 grams total')
    render(11)
    expect(live?.textContent).toBe(wait)
  } finally {
    act(() => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  }
})
