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
import type { RecipeWithAdjustment } from '@/types/recipe'
import GuidedBrewStep from './GuidedBrewStep'
import BrewFeedbackDrawer from './BrewFeedbackDrawer'
import styles from './BrewMode.module.css'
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
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  const [showFeedback, setShowFeedback] = useState(false)
  const [manualStepIndex, setManualStepIndex] = useState(-1)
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
    resetTimer,
    startTimer,
    stopTimer,
    timerRunning,
    timerOverrun,
    totalTimeSeconds,
  } = useWakeLockTimer(
    brewRecipe.parameters.total_time,
    brewRecipe.steps.map(step => step.time),
  )

  const exitGuardActive = shouldGuardBrewExit(timerRunning, elapsedSeconds)

  useEffect(() => {
    if (!exitGuardActive || exitBypassRef.current) {
      setGuard(null)
      return
    }

    setGuard(href => {
      setPendingNavHref(href)
      pendingHistoryDeltaRef.current = null
      setShowExitConfirm(true)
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
    if (!exitGuardActive || exitBypassRef.current) return

    const handlePopState = () => {
      if (confirmingBrowserExitRef.current || exitBypassRef.current) return
      window.history.go(1)
      pendingHistoryDeltaRef.current = -2
      setPendingNavHref(null)
      setShowExitConfirm(true)
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [exitGuardActive])

  useEffect(() => {
    const dialog = exitDialogRef.current
    if (!showExitConfirm || !dialog) return

    const focused = document.activeElement
    if (!exitTriggerRef.current && focused instanceof HTMLElement && focused !== document.body) {
      exitTriggerRef.current = focused
    }

    dialog.showModal()
    return () => dialog.close()
  }, [showExitConfirm])

  function handleCancelExit() {
    exitDialogRef.current?.close()
    const trigger = exitTriggerRef.current ?? backButtonRef.current
    trigger?.focus()
    exitTriggerRef.current = null
    setShowExitConfirm(false)
    setPendingNavHref(null)
    pendingHistoryDeltaRef.current = null
  }

  function handleTimerToggle(event: MouseEvent<HTMLButtonElement>) {
    setManualStepIndex(-1)
    if (timerRunning) {
      event.currentTarget.focus()
      stopTimer()
      setShowFeedback(true)
      return
    }

    startTimer()
  }

  function handleBack() {
    if (exitGuardActive) {
      exitTriggerRef.current = backButtonRef.current
      setPendingNavHref(recipeHref)
      pendingHistoryDeltaRef.current = null
      setShowExitConfirm(true)
      return
    }

    router.push(recipeHref)
  }

  function handleConfirmExit() {
    exitBypassRef.current = true
    setGuard(null)
    setShowExitConfirm(false)
    resetTimer()
    setManualStepIndex(-1)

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
    <div className={styles.screen}>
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

      <GuidedBrewStep
        activeStepIndex={Math.max(activeStepIndex, manualStepIndex)}
        elapsedSeconds={elapsedSeconds}
        onNextStep={() => setManualStepIndex(current => Math.max(0, current, activeStepIndex) + 1)}
        onToggleTimer={handleTimerToggle}
        recipe={brewRecipe}
        overageSeconds={timerOverrun ? elapsedSeconds - totalTimeSeconds : 0}
        timerRunning={timerRunning}
      />

      {showFeedback && (
        <BrewFeedbackDrawer
          beanLabel={beanLabel}
          grinder={preferredGrinder}
          onDismiss={() => setShowFeedback(false)}
          recipe={brewRecipe}
        />
      )}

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
        <h2 id="brew-exit-title" className="ui-sheet-title mb-1">Leave brew mode?</h2>
        <p id="brew-exit-description" className="ui-sheet-body mb-5">
          Leaving brew mode will stop and reset the timer for this session.
        </p>
        <div className="flex flex-col gap-2">
          <button type="button" onClick={handleCancelExit} className="ui-button-secondary">Cancel</button>
          <button type="button" onClick={handleConfirmExit} className="ui-button-danger-solid">Leave Brew Mode</button>
        </div>
      </dialog>
    </div>
  )
}
