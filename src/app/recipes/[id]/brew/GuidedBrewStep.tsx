import { useEffect, useRef, type MouseEventHandler, type ReactNode } from 'react'
import { ArrowRight, Pause, Play } from 'lucide-react'
import { formatElapsed, type BrewTimerStatus } from '@/app/recipe/_hooks/useWakeLockTimer'
import MethodIcon from '@/components/MethodIcon'
import { METHOD_DISPLAY_NAMES, MethodIdSchema, type RecipeWithAdjustment } from '@/types/recipe'
import styles from './BrewMode.module.css'

type GuidedBrewStepProps = {
  activeStepIndex: number
  elapsedSeconds: number
  header?: ReactNode
  onDiscard: MouseEventHandler<HTMLButtonElement>
  onFeedback: () => void
  onFinish: () => void
  onNextStep: () => void
  onOpenRecipe: () => void
  onToggleTimer: () => void
  overageSeconds: number
  recipe: RecipeWithAdjustment
  setup?: ReactNode
  status: BrewTimerStatus
}

export default function GuidedBrewStep({
  activeStepIndex, elapsedSeconds, header, onDiscard, onFeedback, onFinish, onNextStep,
  onOpenRecipe, onToggleTimer, overageSeconds, recipe, setup, status,
}: GuidedBrewStepProps) {
  const completionRef = useRef<HTMLHeadingElement>(null)
  const timerButtonRef = useRef<HTMLButtonElement>(null)
  const previousStatus = useRef(status)
  const running = status === 'running'
  const active = running || status === 'paused'
  const finished = status === 'finished'
  const stepIndex = Math.max(activeStepIndex, 0)
  const step = recipe.steps[stepIndex]
  const waitingForFirstStep = running && activeStepIndex < 0 && step
  const stepLabel = waitingForFirstStep ? 'First step at ' + step.time : 'Step ' + (stepIndex + 1) + ' of ' + recipe.steps.length
  const method = MethodIdSchema.safeParse(recipe.method)
  const methodLabel = method.success ? METHOD_DISPLAY_NAMES[method.data] : recipe.method
  const canAdvance = running && stepIndex + 1 < recipe.steps.length

  useEffect(() => {
    if (finished) completionRef.current?.focus()
    if (status === 'idle' && previousStatus.current !== 'idle') timerButtonRef.current?.focus()
    previousStatus.current = status
  }, [finished, status])

  return (
    <section aria-label="Guided brew" className={styles.screen}>
      <div tabIndex={0} role="region" aria-label="Brew instructions and recipe setup" className={styles.scrollPane + ' ui-focus-ring'}>
        {header}
        <div className={styles.stepLayout}>
          <div>
            <h2 className="ui-overline">{step ? stepLabel : 'Brew timer'}</h2>
            {step && <p className={styles.instruction} aria-live="polite">{step.action}</p>}
          </div>
          <div className={styles.brewer}>
            <MethodIcon method={recipe.method} size={72} className={styles.brewerIcon + (running ? ' ' + styles.artworkStart : '')} />
            <p className={styles.brewerLabel}>{methodLabel}</p>
          </div>
        </div>
        {setup}
      </div>

      <div aria-label="Brew controls" role="group" className={styles.dock}>
        {finished && (
          <h2 ref={completionRef} tabIndex={-1} className="ui-focus-ring mb-2 font-semibold">Brew complete</h2>
        )}

        <div className={styles.readouts}>
          <div>
            <p className="ui-overline">{finished ? 'Final time' : 'Elapsed time'}</p>
            <p role="timer" aria-label={finished ? 'Final brew time' : 'Elapsed brew time'} className={styles.digits + (overageSeconds > 0 ? ' ' + styles.overdue : '')}>
              {formatElapsed(elapsedSeconds)}
            </p>
            <p className="ui-body-muted text-xs">Target {recipe.parameters.total_time}</p>
            <p role="status" className={styles.overageLabel}>
              {overageSeconds > 0 ? 'Over target · ' + formatElapsed(overageSeconds) + ' past target' : ''}
            </p>
          </div>
          {step && !finished && (
            <div>
              <p className="ui-overline">Water target</p>
              <p className={styles.digits}>{step.water_accumulated_g} <span>g total</span></p>
              <p className="ui-body-muted text-sm">
                {step.water_poured_g ? 'Add ' + step.water_poured_g + ' g' : 'No water to add'}
              </p>
            </div>
          )}
        </div>

        {finished ? (
          <div className={styles.completionActions}>
            <button type="button" className="ui-button-primary" onClick={onOpenRecipe}>Recipe details and save options</button>
            <button type="button" className="ui-button-secondary" onClick={onFeedback}>Give feedback</button>
            <button type="button" className="ui-button-ghost" onClick={onDiscard}>Reset timer</button>
          </div>
        ) : (
          <>
            {active && (
              <div className={styles.secondaryActions}>
                <button
                  type="button"
                  aria-disabled={!canAdvance}
                  className="ui-button-secondary"
                  onClick={() => { if (canAdvance) onNextStep() }}
                >
                  Next step <ArrowRight size={14} aria-hidden="true" />
                </button>
                <button type="button" className="ui-button-secondary" onClick={onFinish}>Finish brew</button>
                <button type="button" className="ui-button-ghost" onClick={onDiscard}>Discard brew</button>
              </div>
            )}
            <button
              type="button"
              ref={timerButtonRef}
              onClick={onToggleTimer}
              data-testid="toggle-brew-timer"
              className="ui-button-primary min-h-12 w-full motion-reduce:transition-none motion-reduce:active:transform-none"
            >
              {running ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
              {running ? 'Pause' : status === 'paused' ? 'Resume' : 'Start timer'}
            </button>
          </>
        )}
      </div>
    </section>
  )
}
