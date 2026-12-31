import Link from 'next/link'
import { Camera, PenLine, LogIn } from 'lucide-react'
import RecipeListCard from '@/components/RecipeListCard'
import { getOrCreateUserProfile } from '@/lib/profile'
import { listRecipesForUser } from '@/lib/recipe-list'
import { createClient } from '@/lib/supabase/server'
import type { RecipeListItem } from '@/types/recipe'

export default async function HomePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let recipes: RecipeListItem[] = []
  let displayName: string | null = null

  if (user) {
    const [profile, recipeResult] = await Promise.all([
      getOrCreateUserProfile(supabase, user),
      listRecipesForUser(supabase, { userId: user.id, limit: 12, sort: 'recent' }),
    ])
    displayName = profile.display_name?.trim() ?? null
    recipes = recipeResult.recipes
  }

  const greeting = displayName
    ? `Hey there ${displayName}, what coffee beans do you need a recipe for today?`
    : 'Hey there, what coffee beans do you need a recipe for today?'

  return (
    <div className="ui-page-shell">
      <div className="ui-top-spacer" />

      <div className="px-4 sm:px-6 pb-4">
        <h1 className="ui-page-title-hero">Coffee Recipe Buddy</h1>
        <p className="ui-body-muted mt-1">
          {greeting}
          {!user && ' Generate a recipe and brew with a timer. Sign in to save it.'}
        </p>
      </div>

      <div className="px-4 sm:px-6 mt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 ui-animate-enter-soft">
        <Link
          href="/scan"
          className="ui-button-primary flex-1"
        >
          <Camera className="ui-icon-action" />
          Scan Your Coffee Bag
        </Link>
        <Link
          href="/manual"
          className="ui-button-secondary flex-1"
        >
          <PenLine className="ui-icon-inline" />
          Enter Manually
        </Link>
        {!user && (
          <Link
            href="/auth"
            className="ui-button-secondary flex-1"
          >
            <LogIn className="ui-icon-inline" />
            Sign In
          </Link>
        )}
      </div>

      {user && (
        <div className="px-4 sm:px-6 mt-8 ui-animate-enter-soft">
          <div className="flex items-center justify-between mb-3">
            <h2 className="ui-card-title">Recent Recipes</h2>
            <Link href="/recipes" className="ui-focus-ring rounded-md ui-meta underline underline-offset-4 transition-colors duration-150 hover:text-[var(--foreground)]">See all</Link>
          </div>

          {recipes.length === 0 ? (
            <div className="ui-card-interactive bg-[var(--card)] rounded-2xl p-6 text-center">
              <p className="ui-body-muted leading-relaxed">
                No saved recipes yet.
              </p>
              <p className="ui-body-muted mt-1">Scan your first bag to get started!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2 md:gap-3">
              {recipes.map(r => (
                <RecipeListCard key={r.id} recipe={r} />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="ui-bottom-spacer" />
    </div>
  )
}
