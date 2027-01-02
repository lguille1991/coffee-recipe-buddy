import { useEffect, useRef, type MouseEventHandler, type ReactNode } from 'react'
import { ArrowRight, Pause, Play } from 'lucide-react'
import { formatElapsed, type BrewTimerStatus, type WakeLockIssue } from '@/app/recipe/_hooks/useWakeLockTimer'
import MethodIcon from '@/components/MethodIcon'
import type { ManualBrewStep } from '@/lib/brew-recovery'
import { METHOD_DISPLAY_NAMES, MethodIdSchema, type RecipeWithAdjustment } from '@/types/recipe'
import { getBrewGuidance } from './brew-guidance'
import { useBrewCues } from './useBrewCues'
import styles from './BrewMode.module.css'

type GuidedBrewStepProps = {
  activeStepIndex: number
  checkingRecovery?: boolean
  elapsedSeconds: number
  header?: ReactNode
  manualStep?: ManualBrewStep | null
  onDiscard: MouseEventHandler<HTMLButtonElement>
  onFeedback: () => void
  onFinish: () => void
  onNextStep: () => void
  onOpenRecipe: () => void
  onToggleTimer: () => void
  overageSeconds: number
  recipe: RecipeWithAdjustment
  recoveryPanel?: ReactNode
  setup?: ReactNode
  status: BrewTimerStatus
  wakeLockIssue?: WakeLockIssue | null
}

const wakeLockMessages = {
  unavailable: 'Keep-screen-awake is unavailable. Your screen may dim.',
  denied: 'Keep-screen-awake was denied. Your screen may dim.',
  released: 'Keep-screen-awake was released. Your screen may dim.',
}

export default function GuidedBrewStep({
  activeStepIndex, checkingRecovery, elapsedSeconds, header, manualStep = null,
  onDiscard, onFeedback, onFinish, onNextStep, onOpenRecipe, onToggleTimer, overageSeconds,
  recipe, recoveryPanel, setup, status, wakeLockIssue,
}: GuidedBrewStepProps) {
  const completionRef = useRef<HTMLHeadingElement>(null)
  const timerButtonRef = useRef<HTMLButtonElement>(null)
  const previousStatus = useRef(status)
  const recovering = Boolean(recoveryPanel)
  const previouslyRecovering = useRef(recovering)
  const running = status === 'running'
  const active = running || status === 'paused'
  const finished = status === 'finished'
  const stepIndex = Math.max(activeStepIndex, 0)
  const step = recipe.steps[stepIndex]
  const waitingForFirstStep = active && activeStepIndex < 0 && step
  const stepLabel = waitingForFirstStep ? 'First step at ' + step.time : 'Step ' + (stepIndex + 1) + ' of ' + recipe.steps.length
  const method = MethodIdSchema.safeParse(recipe.method)
  const methodLabel = method.success ? METHOD_DISPLAY_NAMES[method.data] : recipe.method
  const canAdvance = running && activeStepIndex + 1 < recipe.steps.length
  const guidance = getBrewGuidance(recipe, status === 'idle' ? 0 : activeStepIndex, elapsedSeconds, manualStep)
  const phase = active ? guidance?.phase ?? null : finished ? 'finished' : null
  const cues = useBrewCues(phase)

  useEffect(() => {
    if (finished) completionRef.current?.focus()
    if ((status === 'idle' && previousStatus.current !== 'idle') ||
        (!recovering && previouslyRecovering.current)) timerButtonRef.current?.focus()
    previousStatus.current = status
    previouslyRecovering.current = recovering
  }, [finished, recovering, status])

  return (
    <section aria-label="Guided brew" className={styles.screen}>
      <div tabIndex={0} role="region" aria-label="Brew instructions and recipe setup" className={styles.scrollPane + ' ui-focus-ring'}>
        {header}
        <div className={styles.stepLayout}>
          <div>
            <h2 className="ui-overline">{step ? stepLabel : 'Brew timer'}</h2>
            <button type="button" className="ui-button-secondary mt-2 text-sm" aria-pressed={cues.enabled} onClick={cues.toggle}>
              Sound and vibration cues
            </button>
            <p className="ui-body-muted mt-1 text-xs">Uses sound or vibration when supported.</p>
            <p id="brew-next-help" className="ui-body-muted mt-2 text-xs">
              Steps advance automatically. Next step starts the next instruction early and keeps the rest of the schedule.
            </p>
          </div>
          <div className={styles.brewer}>
            <MethodIcon method={recipe.method} size={72} className={styles.brewerIcon + (running ? ' ' + styles.artworkStart : '')} />
            <p className={styles.brewerLabel}>{methodLabel}</p>
          </div>
        </div>
        {setup}
      </div>

      <div aria-label="Brew controls" role="group" className={styles.dock}>
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {active && guidance && stepLabel + '. ' + guidance.action + (guidance.total === null ? '' : ' ' + guidance.total + ' grams total.')}
        </p>
        {recoveryPanel || (
          <>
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
                <p className={styles.overageLabel}>
                  {overageSeconds > 0 ? 'Over target · ' + formatElapsed(overageSeconds) + ' past target' : ''}
                </p>
              </div>
              {guidance?.total != null && !finished && (
                <div>
                  <p className="ui-overline">Water target</p>
                  <p className={styles.digits}>{guidance.total} <span>g total</span></p>
                  <p className="ui-body-muted text-sm">
                    {guidance.amount ? 'Add ' + guidance.amount + ' g' : 'No water to add'}
                  </p>
                </div>
              )}
            </div>

            {!finished && guidance && (
              <div className={styles.guidance}>
                <p className={styles.instruction}>{guidance.action}</p>
                {active && guidance.next && (
                  <p className="ui-body-muted text-xs">
                    {guidance.next.label} <span className="font-semibold tabular-nums">{formatElapsed(guidance.next.seconds)}</span>
                  </p>
                )}
              </div>
            )}
            <p role="status" className={styles.wakeLockStatus}>
              {running && wakeLockIssue && wakeLockMessages[wakeLockIssue]}
            </p>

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
                      aria-describedby="brew-next-help"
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
                  disabled={checkingRecovery}
                  data-testid="toggle-brew-timer"
                  className="ui-button-primary min-h-12 w-full motion-reduce:transition-none motion-reduce:active:transform-none"
                >
                  {running ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                  {running ? 'Pause' : status === 'paused' ? 'Resume' : 'Start timer'}
                </button>
              </>
            )}
          </>
        )}
      </div>
    </section>
  )
}
