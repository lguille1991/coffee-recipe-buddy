import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { GrinderId, RecipeWithAdjustment } from '@/types/recipe'
import { getBrewSuggestion, type BrewRatings } from './brew-feedback'
import styles from './BrewMode.module.css'

const scales = [
  { key: 'acidity', label: 'Acidity', low: 'Soft', high: 'Bright' },
  { key: 'sweetness', label: 'Sweetness', low: 'Low', high: 'High' },
  { key: 'body', label: 'Body', low: 'Light', high: 'Full' },
] as const

type Props = {
  beanLabel: string
  grinder: GrinderId
  onDismiss: () => void
  recipe: RecipeWithAdjustment
}

export default function BrewFeedbackDrawer({ beanLabel, grinder, onDismiss, recipe }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [ratings, setRatings] = useState<BrewRatings>({})
  const [comments, setComments] = useState('')
  const [showSuggestion, setShowSuggestion] = useState(false)
  const suggestion = showSuggestion ? getBrewSuggestion(recipe, grinder, ratings, comments) : null

  useEffect(() => {
    const dialog = dialogRef.current
    const trigger = document.activeElement
    dialog?.showModal()
    return () => {
      dialog?.close()
      if (trigger instanceof HTMLElement) trigger.focus()
    }
  }, [])

  useEffect(() => {
    titleRef.current?.focus()
  }, [showSuggestion])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="brew-feedback-title"
      onCancel={event => {
        event.preventDefault()
        onDismiss()
      }}
      className={styles.feedbackDrawer}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="brew-feedback-title" ref={titleRef} tabIndex={-1} className="ui-sheet-title">
          {suggestion ? 'For your next brew' : 'How did it taste?'}
        </h2>
        <button type="button" aria-label="Close feedback" className="ui-icon-button" onClick={onDismiss}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <p className="ui-body-muted mb-3 wrap-anywhere">{suggestion ? 'Same beans' : 'Optional feedback'} · {beanLabel}</p>
      {suggestion ? (
        <>
          <div className="rounded-2xl bg-[var(--background)] p-4">
            <p className="font-semibold">{suggestion.action}</p>
            <p className="ui-body-muted mt-1">{suggestion.reason}</p>
          </div>
          <button type="button" className="ui-button-primary mt-4 w-full" onClick={onDismiss}>Done</button>
        </>
      ) : (
        <form onSubmit={event => {
          event.preventDefault()
          setShowSuggestion(true)
        }}>
          {scales.map(({ key, label, low, high }) => (
            <fieldset key={key} className="mb-2 min-w-0">
              <legend className="mb-1 text-sm font-semibold">{label}</legend>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map(value => (
                  <label key={value} className="relative">
                    <input
                      type="radio"
                      name={key}
                      className="peer sr-only"
                      value={value}
                      aria-label={value === 1 ? `1 of 5, ${low}` : value === 5 ? `5 of 5, ${high}` : `${value} of 5`}
                      checked={ratings[key] === value}
                      onChange={() => setRatings(current => ({ ...current, [key]: value }))}
                    />
                    <span className={styles.rating}>{value}</span>
                  </label>
                ))}
              </div>
              <div aria-hidden="true" className="ui-body-muted mt-0.5 flex justify-between text-xs">
                <span>{low}</span><span>{high}</span>
              </div>
            </fieldset>
          ))}
          <label htmlFor="brew-comments" className="block text-sm font-semibold">Comments (optional)</label>
          <p id="brew-comment-cues" className="ui-body-muted my-1 text-xs">
            For a specific suggestion, enter one cue: “too sour,” “too bitter,” “slow drain,” or “fast drain.”
          </p>
          <textarea
            id="brew-comments"
            aria-describedby="brew-comment-cues"
            className="ui-focus-ring min-h-14 w-full rounded-xl border border-[var(--muted)] px-3 py-2"
            value={comments}
            onChange={event => setComments(event.target.value)}
          />
          <button type="submit" className="ui-button-primary mt-2 w-full">Get next-brew suggestion</button>
        </form>
      )}
    </dialog>
  )
}
