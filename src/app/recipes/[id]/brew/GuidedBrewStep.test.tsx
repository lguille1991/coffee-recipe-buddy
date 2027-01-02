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
      const next = container.querySelector('button')
      const finishButton = next?.nextElementSibling
      expect(next?.textContent).toContain('Next step')
      const initialFocus = focused === 'next' ? next : outside
      initialFocus?.focus()

      render(2, 90)

      expect(container.querySelector('button')).toBe(next)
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
