'use client'

import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ChevronDown } from 'lucide-react'
import { useNavGuard } from '@/components/NavGuardContext'
import {
  StaticRecipeStepsSection,
  RecipeGrindSettingsCard,
  RecipeParametersSection,
} from '@/app/recipe/_components/RecipeSessionSections'
import { useWakeLockTimer } from '@/app/recipe/_hooks/useWakeLockTimer'
import { useProfile } from '@/hooks/useProfile'
import { clearBrewRecovery, getBrewElapsedMs, readBrewRecovery, saveBrewRecovery, type BrewRecovery, type ManualBrewStep } from '@/lib/brew-recovery'
import type { RecipeWithAdjustment } from '@/types/recipe'
import GuidedBrewStep from './GuidedBrewStep'
import BrewFeedbackDrawer from './BrewFeedbackDrawer'
import { shouldGuardBrewExit } from './brew-session'

type BrewModeClientProps = {
  recipeHref: string
  beanLabel: string
  recipe: RecipeWithAdjustment
}

export default function BrewModeClient({ recipeHref, beanLabel, recipe: brewRecipe }: BrewModeClientProps) {
  const router = useRouter()
  const { preferredGrinder } = useProfile()
  const { setGuard } = useNavGuard()
  const [pendingNavHref, setPendingNavHref] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<'leave' | 'discard' | null>(null)
  const [showFeedback, setShowFeedback] = useState(false)
  const [manualStep, setManualStep] = useState<ManualBrewStep | null>(null)
  const [recovery, setRecovery] = useState<BrewRecovery | null | undefined>(undefined)
  const backButtonRef = useRef<HTMLButtonElement>(null)
  const exitTriggerRef = useRef<HTMLElement | null>(null)
  const exitDialogRef = useRef<HTMLDialogElement>(null)
  const pendingHistoryDeltaRef = useRef<number | null>(null)
  const exitBypassRef = useRef(false)
  const confirmingBrowserExitRef = useRef(false)
  const historyTrapEnabledRef = useRef(false)

  const {
    activeStepIndex,
    elapsedSeconds,
    finishTimer,
    getTiming,
    pauseTimer,
    resetTimer,
    startTimer,
    restoreTimer,
    status,
    timerOverrun,
    totalTimeSeconds,
    wakeLockIssue,
  } = useWakeLockTimer(
    brewRecipe.parameters.total_time,
    brewRecipe.steps.map(step => step.time),
  )

  const exitGuardActive = shouldGuardBrewExit(status)
  const stepCount = brewRecipe.steps.length
  const displayedStepIndex = Math.max(activeStepIndex, manualStep?.index ?? -1)
  const signature = JSON.stringify([
    beanLabel, brewRecipe.method, brewRecipe.display_name, brewRecipe.parameters, brewRecipe.steps,
  ])

  useEffect(() => {
    historyTrapEnabledRef.current = window.history.state?.brewGuard === true
    // The checkpoint belongs to this browser tab, so read it after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecovery(readBrewRecovery(recipeHref, signature, stepCount))
  }, [recipeHref, signature, stepCount])

  useEffect(() => {
    if (!exitGuardActive || exitBypassRef.current) {
      setGuard(null)
      return
    }

    setGuard(href => {
      setPendingNavHref(href)
      pendingHistoryDeltaRef.current = null
      setConfirmation('leave')
      return true
    })

    return () => setGuard(null)
  }, [exitGuardActive, setGuard])

  useEffect(() => {
    if (!exitGuardActive || exitBypassRef.current) return

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [exitGuardActive])

  useEffect(() => {
    if (!exitGuardActive || exitBypassRef.current || historyTrapEnabledRef.current) return

    window.history.pushState({ brewGuard: true }, '', window.location.href)
    historyTrapEnabledRef.current = true
  }, [exitGuardActive])

  useEffect(() => {
    const brewPath = window.location.pathname
    const handlePopState = (event: PopStateEvent) => {
      if (confirmingBrowserExitRef.current || exitBypassRef.current) return
      if (!exitGuardActive) {
        // The extra same-URL entry exists only to protect an active brew.
        if (historyTrapEnabledRef.current && window.location.pathname === brewPath && !event.state?.brewGuard) {
          historyTrapEnabledRef.current = false
          window.history.back()
        }
        return
      }

      window.history.go(1)
      pendingHistoryDeltaRef.current = -2
      setPendingNavHref(null)
      setConfirmation('leave')
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [exitGuardActive])

  useEffect(() => {
    const dialog = exitDialogRef.current
    if (!confirmation || !dialog) return

    const focused = document.activeElement
    if (!exitTriggerRef.current && focused instanceof HTMLElement && focused !== document.body) {
      exitTriggerRef.current = focused
    }

    dialog.showModal()
    return () => dialog.close()
  }, [confirmation])

  function handleCancelExit() {
    exitDialogRef.current?.close()
    const trigger = exitTriggerRef.current ?? backButtonRef.current
    trigger?.focus()
    exitTriggerRef.current = null
    setConfirmation(null)
    setPendingNavHref(null)
    pendingHistoryDeltaRef.current = null
  }

  function handleTimerToggle() {
    if (status === 'running') pauseTimer()
    else startTimer()
    saveBrewRecovery(recipeHref, signature, { timing: getTiming(), manual: manualStep })
  }

  function handleNextStep() {
    const index = displayedStepIndex + 1
    if (status !== 'running' || index >= stepCount) return
    const timing = getTiming()
    const manual = { index, at: Math.floor(getBrewElapsedMs(timing) / 1000) }
    setManualStep(manual)
    saveBrewRecovery(recipeHref, signature, { timing, manual })
  }

  function handleFinish() {
    finishTimer()
    clearBrewRecovery(recipeHref)
  }

  function handleRecover() {
    const run = readBrewRecovery(recipeHref, signature, stepCount)
    setRecovery(null)
    if (!run) return
    setManualStep(run.manual)
    restoreTimer(run.timing)
    saveBrewRecovery(recipeHref, signature, { timing: getTiming(), manual: run.manual })
  }

  function handleDiscard(event: MouseEvent<HTMLButtonElement>) {
    exitTriggerRef.current = event.currentTarget
    setConfirmation('discard')
  }

  function handleBack() {
    if (exitGuardActive) {
      exitTriggerRef.current = backButtonRef.current
      setPendingNavHref(recipeHref)
      pendingHistoryDeltaRef.current = null
      setConfirmation('leave')
      return
    }

    router.push(recipeHref)
  }

  function handleConfirmExit() {
    exitDialogRef.current?.close()
    setConfirmation(null)
    exitTriggerRef.current = null
    resetTimer()
    setManualStep(null)
    clearBrewRecovery(recipeHref)
    if (confirmation === 'discard') return

    exitBypassRef.current = true
    setGuard(null)

    if (pendingNavHref) {
      const href = pendingNavHref
      setPendingNavHref(null)
      pendingHistoryDeltaRef.current = null
      router.push(href)
      return
    }

    const historyDelta = pendingHistoryDeltaRef.current
    pendingHistoryDeltaRef.current = null

    if (historyDelta !== null) {
      confirmingBrowserExitRef.current = true
      window.history.go(historyDelta)
      return
    }

    router.back()
  }

  return (
    <>
      <GuidedBrewStep
        activeStepIndex={displayedStepIndex}
        elapsedSeconds={elapsedSeconds}
        manualStep={manualStep}
        onDiscard={handleDiscard}
        onFeedback={() => setShowFeedback(true)}
        onFinish={handleFinish}
        onNextStep={handleNextStep}
        onOpenRecipe={handleBack}
        onToggleTimer={handleTimerToggle}
        recipe={brewRecipe}
        overageSeconds={timerOverrun ? elapsedSeconds - totalTimeSeconds : 0}
        status={status}
        wakeLockIssue={wakeLockIssue}
        checkingRecovery={recovery === undefined}
        recoveryPanel={recovery && (
          <div className="space-y-2">
            <h2 className="font-semibold">Unfinished brew</h2>
            <p className="ui-body-muted">
              {recovery.timing.status === 'paused'
                ? 'Recover your paused timer and step.'
                : 'Recover using the time since the timer started, including time away.'}
            </p>
            <button type="button" className="ui-button-primary w-full" onClick={handleRecover}>Recover brew</button>
            <button type="button" className="ui-button-secondary w-full" onClick={() => {
              clearBrewRecovery(recipeHref)
              setRecovery(null)
            }}>Discard unfinished brew</button>
          </div>
        )}
        header={(
          <header className="mb-3 flex items-center gap-3 sm:mb-5">
            <button
              type="button"
              ref={backButtonRef}
              onClick={handleBack}
              className="ui-button-ghost size-11 shrink-0 !p-0"
              aria-label="Back to recipe details"
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <p className="ui-overline wrap-anywhere">Brew Mode &middot; {beanLabel}</p>
              <h1 className="text-xl font-semibold leading-tight wrap-anywhere sm:text-2xl">{brewRecipe.display_name}</h1>
            </div>
          </header>
        )}
        setup={(
          <details className="group mt-3 rounded-2xl border border-[var(--border)] sm:mt-5">
            <summary className="ui-focus-ring flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-4 font-medium [&::-webkit-details-marker]:hidden">
              Recipe setup and brew steps
              <ChevronDown size={18} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
            </summary>
            <div className="space-y-4 px-4 pb-4">
              <p className="ui-body-muted">{brewRecipe.objective}</p>
              <RecipeParametersSection preferredGrinder={preferredGrinder} recipe={brewRecipe} />
              <RecipeGrindSettingsCard preferredGrinder={preferredGrinder} recipe={brewRecipe} />
              <StaticRecipeStepsSection recipe={brewRecipe} />
            </div>
          </details>
        )}
      />

      {showFeedback && (
        <BrewFeedbackDrawer
          beanLabel={beanLabel}
          grinder={preferredGrinder}
          onDismiss={() => setShowFeedback(false)}
          recipe={brewRecipe}
        />
      )}

      <dialog
        ref={exitDialogRef}
        aria-labelledby="brew-exit-title"
        aria-describedby="brew-exit-description"
        onCancel={event => {
          event.preventDefault()
          handleCancelExit()
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-auto rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 text-[var(--foreground)] backdrop:bg-black/50"
      >
        <h2 id="brew-exit-title" className="ui-sheet-title mb-1">
          {confirmation === 'discard' ? 'Reset this brew?' : 'Leave brew mode?'}
        </h2>
        <p id="brew-exit-description" className="ui-sheet-body mb-5">
          {confirmation === 'discard'
            ? 'This clears the elapsed time and returns to the first step.'
            : 'Leaving brew mode will stop and reset the timer for this session.'}
        </p>
        <div className="flex flex-col gap-2">
          <button type="button" onClick={handleCancelExit} className="ui-button-secondary">Cancel</button>
          <button type="button" onClick={handleConfirmExit} className="ui-button-danger-solid">
            {confirmation === 'discard' ? 'Reset brew' : 'Leave Brew Mode'}
          </button>
        </div>
      </dialog>
    </>
  )
}
