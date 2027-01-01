// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { BASE_RECIPE } from '@/lib/__tests__/fixtures'
import GuidedBrewStep from './GuidedBrewStep'

it.each(['next', 'outside'] as const)(
  'keeps keyboard focus usable on the final timed step (focused: %s)',
  focused => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const outside = document.body.appendChild(document.createElement('button'))
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)

    function render(stepIndex: number, elapsedSeconds: number) {
      act(() => root.render(
        <GuidedBrewStep
          activeStepIndex={stepIndex}
          elapsedSeconds={elapsedSeconds}
          onNextStep={() => {}}
          onToggleTimer={() => {}}
          overageSeconds={0}
          recipe={BASE_RECIPE}
          timerRunning
        />,
      ))
    }

    try {
      render(1, 89)
      const next = container.querySelector('button')
      const stop = container.querySelector('[data-testid="toggle-brew-timer"]')
      expect(next?.textContent).toContain('Next step')
      const initialFocus = focused === 'next' ? next : outside
      initialFocus?.focus()

      render(2, 90)

      expect(container.contains(next)).toBe(false)
      expect(document.activeElement).toBe(focused === 'next' ? stop : outside)
    } finally {
      act(() => root.unmount())
      container.remove()
      outside.remove()
      vi.unstubAllGlobals()
    }
  },
)
