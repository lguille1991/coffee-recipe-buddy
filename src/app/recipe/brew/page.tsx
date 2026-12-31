'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import BrewModeClient from '@/app/recipes/[id]/brew/BrewModeClient'
import { recipeSessionStorage } from '@/lib/recipe-session-storage'
import { RecipeWithAdjustmentSchema, type RecipeWithAdjustment } from '@/types/recipe'

type BrewSession = { recipe: RecipeWithAdjustment; beanLabel: string }

function readBrewSession(): BrewSession | null {
  try {
    const result = RecipeWithAdjustmentSchema.safeParse(recipeSessionStorage.getRecipe())
    if (!result.success) return null

    const bean = recipeSessionStorage.getConfirmedBean()
    return {
      recipe: result.data,
      beanLabel: bean?.bean_name ?? bean?.origin ?? 'Session recipe',
    }
  } catch {
    return null
  }
}

export default function SessionBrewPage() {
  const [session, setSession] = useState<BrewSession | null | undefined>(undefined)

  useEffect(() => {
    // Browser storage is only available after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSession(readBrewSession())
  }, [])

  if (session === undefined) return <p role="status" className="ui-body-muted p-6">Loading recipe…</p>

  if (!session) {
    return (
      <div className="ui-page-shell px-4 py-12 sm:px-6">
        <h1 className="ui-section-title">Brew recipe unavailable</h1>
        <p className="ui-body-muted my-3">Generate a recipe to start guided brewing.</p>
        <Link href="/" className="ui-button-primary">Back to Home</Link>
      </div>
    )
  }

  return <BrewModeClient recipeHref="/recipe" beanLabel={session.beanLabel} recipe={session.recipe} />
}
