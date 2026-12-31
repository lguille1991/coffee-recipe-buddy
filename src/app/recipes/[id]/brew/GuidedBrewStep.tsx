import { Play, Square } from 'lucide-react'
import { formatElapsed } from '@/app/recipe/_hooks/useWakeLockTimer'
import BrewMethodIcon from '@/components/BrewMethodIcon'
import { METHOD_DISPLAY_NAMES, MethodIdSchema, type RecipeWithAdjustment } from '@/types/recipe'
import styles from './BrewMode.module.css'

type GuidedBrewStepProps = {
  activeStepIndex: number
  elapsedSeconds: number
  onToggleTimer: () => void
  recipe: RecipeWithAdjustment
  targetReached: boolean
  timerRunning: boolean
}

export default function GuidedBrewStep({
  activeStepIndex,
  elapsedSeconds,
  onToggleTimer,
  recipe,
  targetReached,
  timerRunning,
}: GuidedBrewStepProps) {
  const stepIndex = Math.max(activeStepIndex, 0)
  const step = recipe.steps[stepIndex]
  const waitingForFirstStep = timerRunning && activeStepIndex < 0 && step
  const stepLabel = step ? 'Step ' + (stepIndex + 1) + ' of ' + recipe.steps.length : 'Brew timer'
  const phaseLabel = targetReached ? 'Target time reached' : waitingForFirstStep ? 'First step at ' + step.time : stepLabel
  const method = MethodIdSchema.safeParse(recipe.method)
  const methodLabel = method.success ? METHOD_DISPLAY_NAMES[method.data] : recipe.method

  return (
    <section aria-label="Guided brew" className={styles.panel}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[var(--border)] pb-3">
        <div>
          <p className="ui-overline">Elapsed time</p>
          <p role="timer" aria-label="Elapsed brew time" className="font-mono text-3xl font-semibold leading-none tabular-nums sm:text-4xl">
            {formatElapsed(elapsedSeconds)}
          </p>
        </div>
        <p className="ui-body-muted">Target {recipe.parameters.total_time}</p>
      </div>

      <div className={styles.stepLayout}>
        <div className="self-center">
          <h2 className="ui-overline">{phaseLabel}</h2>
          {step && (
            <div key={stepIndex} className={styles.stepChange}>
              <p className="mt-1 text-3xl font-semibold leading-tight tracking-tight tabular-nums sm:text-5xl">
                {step.water_poured_g} g <span className="text-sm font-medium tracking-normal">to add</span>
              </p>
              <p className="ui-body-muted">{step.water_accumulated_g} g total</p>
            </div>
          )}
        </div>
        <div className={styles.brewer}>
          <BrewMethodIcon method={recipe.method} className={styles.brewerIcon + (timerRunning ? ' ' + styles.artworkStart : '')} />
          <p className={styles.brewerLabel}>{methodLabel}</p>
        </div>
        {step && <p className={styles.instruction}>{step.action}</p>}
      </div>

      <p role="status" className="sr-only">
        {timerRunning && (targetReached || !step || waitingForFirstStep
          ? phaseLabel
          : stepLabel + '. ' + step.action + ' ' + step.water_poured_g + ' grams to add, ' + step.water_accumulated_g + ' grams total.')}
      </p>

      <button type="button" onClick={onToggleTimer} data-testid="toggle-brew-timer" className="ui-button-primary mt-4 min-h-12 w-full motion-reduce:transition-none motion-reduce:active:transform-none">
        {timerRunning ? <Square size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
        {timerRunning ? 'Stop timer' : 'Start timer'}
      </button>
    </section>
  )
}
