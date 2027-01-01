import { getAuthContinuation, getAuthContinuationParams } from '@/lib/auth-continuation'
import { syncProfileDisplayNameFromAuth } from '@/lib/auth-profile'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const { returnTo, pendingRecipe } = getAuthContinuation(searchParams)
  const continuation = getAuthContinuationParams(returnTo, pendingRecipe)

  if (code && !searchParams.has('error')) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      const { data: { user } } = await supabase.auth.getUser()
      await syncProfileDisplayNameFromAuth(supabase, user)

      return redirectTo(pendingRecipe ? `/auth?${continuation}` : returnTo)
    }
  }

  continuation.set('error', searchParams.get('error') === 'access_denied' ? 'oauth_cancelled' : 'oauth_failed')
  return redirectTo(`/auth?${continuation}`)
}

function redirectTo(path: string) {
  // A relative Location keeps the browser on its original host and session storage.
  return new Response(null, { status: 307, headers: { Location: path } })
}
