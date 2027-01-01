import { useCallback, useRef, type MouseEventHandler } from 'react'
import { ArrowRight, Play, Square } from 'lucide-react'
import { formatElapsed } from '@/app/recipe/_hooks/useWakeLockTimer'
import BrewMethodIcon from '@/components/BrewMethodIcon'
import { METHOD_DISPLAY_NAMES, MethodIdSchema, type RecipeWithAdjustment } from '@/types/recipe'
import styles from './BrewMode.module.css'

type GuidedBrewStepProps = {
  activeStepIndex: number
  elapsedSeconds: number
  onNextStep: () => void
  onToggleTimer: MouseEventHandler<HTMLButtonElement>
  recipe: RecipeWithAdjustment
  overageSeconds: number
  timerRunning: boolean
}

export default function GuidedBrewStep({
  activeStepIndex,
  elapsedSeconds,
  onNextStep,
  onToggleTimer,
  recipe,
  overageSeconds,
  timerRunning,
}: GuidedBrewStepProps) {
  const timerButtonRef = useRef<HTMLButtonElement>(null)
  const nextButtonRef = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return
    return () => {
      // Ref cleanup runs while the outgoing button can still hold focus.
      if (button === button.ownerDocument.activeElement) timerButtonRef.current?.focus()
    }
  }, [])
  const stepIndex = Math.max(activeStepIndex, 0)
  const step = recipe.steps[stepIndex]
  const waitingForFirstStep = timerRunning && activeStepIndex < 0 && step
  const stepLabel = waitingForFirstStep ? 'First step at ' + step.time : 'Step ' + (stepIndex + 1) + ' of ' + recipe.steps.length
  const method = MethodIdSchema.safeParse(recipe.method)
  const methodLabel = method.success ? METHOD_DISPLAY_NAMES[method.data] : recipe.method
  const canAdvance = timerRunning && stepIndex + 1 < recipe.steps.length

  return (
    <section aria-label="Guided brew" className={styles.panel}>
      <div className={styles.stepLayout}>
        <div key={stepIndex} className={styles.stepChange}>
          <h2 className="ui-overline">{step ? stepLabel : 'Brew timer'}</h2>
          {step && (
            <>
              <p className={styles.waterTarget}>{step.water_accumulated_g} <span>g total</span></p>
              <p className="ui-body-muted">
                {step.water_poured_g ? 'Add ' + step.water_poured_g + ' g' : 'No water to add'}
              </p>
            </>
          )}
        </div>
        <div className={styles.brewer}>
          <BrewMethodIcon method={recipe.method} className={styles.brewerIcon + (timerRunning ? ' ' + styles.artworkStart : '')} />
          <p className={styles.brewerLabel}>{methodLabel}</p>
        </div>
        {step && <p className={styles.instruction} aria-live="polite">{step.action}</p>}
      </div>

      <div className={styles.clock}>
        <div>
          <p className="ui-overline">Elapsed time</p>
          <p role="timer" aria-label="Elapsed brew time" className={overageSeconds > 0 ? styles.overdue : undefined}>
            {formatElapsed(elapsedSeconds)}
          </p>
        </div>
        <div>
          <p className="ui-body-muted">Target {recipe.parameters.total_time}</p>
          <p role="status" className={overageSeconds > 0 ? styles.overageLabel : undefined}>
            {overageSeconds > 0 ? 'Over target' : ''}
          </p>
          {overageSeconds > 0 && <p className="ui-body-muted">{formatElapsed(overageSeconds)} past target</p>}
        </div>
      </div>

      <div className="mt-3 grid gap-2">
        {canAdvance && (
          <button
            type="button"
            ref={nextButtonRef}
            onClick={onNextStep}
            className="ui-button-primary min-h-12 w-full motion-reduce:transition-none motion-reduce:active:transform-none"
          >
            Next step <ArrowRight size={17} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          ref={timerButtonRef}
          onClick={onToggleTimer}
          data-testid="toggle-brew-timer"
          className={(timerRunning ? 'ui-button-secondary' : 'ui-button-primary') + ' min-h-12 w-full motion-reduce:transition-none motion-reduce:active:transform-none'}
        >
          {timerRunning ? <Square size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
          {timerRunning ? 'Stop brew' : 'Start timer'}
        </button>
      </div>
    </section>
  )
}
