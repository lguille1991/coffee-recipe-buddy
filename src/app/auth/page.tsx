'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { recipeSessionStorage } from '@/lib/recipe-session-storage'
import { getAuthContinuation, getAuthContinuationParams } from '@/lib/auth-continuation'

const oauthFailed = 'Google sign-in could not be completed. Try Google again or sign in with your email and password.'
const oauthCancelled = 'Google sign-in was canceled. Try Google again or sign in with your email and password.'

function AuthForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { returnTo, pendingRecipe } = getAuthContinuation(searchParams)
  const oauthStatus = searchParams.get('error')
  const oauthError = oauthStatus === 'oauth_cancelled' ? oauthCancelled
    : oauthStatus === 'oauth_failed' ? oauthFailed : null

  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(oauthError)
  const [message, setMessage] = useState<string | null>(null)
  const saveInFlight = useRef<Promise<string> | null>(null)

  const supabase = createClient()

  async function savePendingRecipe(payload: NonNullable<ReturnType<typeof recipeSessionStorage.getPendingSaveRecipe>>) {
    const res = await fetch('/api/recipes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      const data = await res.json().catch(() => null)
      throw new Error(data?.error ?? 'Save failed')
    }

    const saved = await res.json()
    recipeSessionStorage.clearPendingSaveRecipe()
    return saved.id as string
  }

  async function savePendingRecipeIfNeeded() {
    if (!pendingRecipe) return null
    if (saveInFlight.current) return saveInFlight.current

    const payload = recipeSessionStorage.getPendingSaveRecipe()
    if (!payload) return null

    saveInFlight.current = savePendingRecipe(payload).finally(() => {
      saveInFlight.current = null
    })
    return saveInFlight.current
  }

  useEffect(() => {
    if (oauthError) return
    let active = true

    supabase.auth.getUser().then(async ({ data }) => {
      if (!active || !data.user) return

      try {
        const savedId = await savePendingRecipeIfNeeded()
        if (!active) return
        router.replace(savedId ? `/recipes/${savedId}` : returnTo)
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Save failed')
      }
    })

    return () => {
      active = false
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setError(error.message)
        setLoading(false)
        return
      }
    } else {
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) {
        setError(error.message)
        setLoading(false)
        return
      }
      setMessage('Check your email to confirm your account, then sign in.')
      setLoading(false)
      setMode('signin')
      return
    }

    try {
      const savedId = await savePendingRecipeIfNeeded()
      router.replace(savedId ? `/recipes/${savedId}` : returnTo)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
      setLoading(false)
      return
    }
  }

  async function handleGoogleOAuth() {
    setLoading(true)
    setError(null)
    const continuation = getAuthContinuationParams(returnTo, pendingRecipe)
    const callbackUrl = `${window.location.origin}/auth/callback?${continuation}`
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: callbackUrl },
      })
      if (!error && data.url) return
    } catch {
      // Network errors use the same recovery choices as a failed OAuth response.
    }
    setError(oauthFailed)
    setLoading(false)
  }

  return (
    <div className="flex flex-col min-h-screen px-6">
      <div className="h-16" />

      <div className="mb-8">
        <h1 className="ui-page-title-hero">
          {mode === 'signin' ? 'Welcome back' : 'Create account'}
        </h1>
        <p className="ui-body-muted mt-1">
          {mode === 'signin' ? 'Sign in to access your saved recipes.' : 'Save and revisit your brew recipes.'}
        </p>
      </div>

      {message && (
        <div className="ui-alert-success text-sm mb-4">
          {message}
        </div>
      )}

      {error && (
        <div role="alert" className="ui-alert-danger text-sm mb-4">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div>
          <label htmlFor="account-email" className="ui-overline block mb-1.5">
            Email
          </label>
          <input
            id="account-email"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            data-testid="account-email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            className="ui-input"
          />
        </div>

        <div>
          <label htmlFor="account-password" className="ui-overline block mb-1.5">
            Password
          </label>
          <input
            id="account-password"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            data-testid="account-password"
            required
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            placeholder="••••••••"
            className="ui-input"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          data-testid={mode === 'signin' ? 'sign-in-submit' : 'create-account-submit'}
          className="w-full ui-button-primary mt-1 font-semibold"
        >
          {loading ? (
            <div className="w-4 h-4 border-2 border-[var(--background)] border-t-transparent rounded-full animate-spin" />
          ) : mode === 'signin' ? 'Sign In' : 'Create Account'}
        </button>
      </form>

      <div className="flex items-center gap-3 my-5">
        <div className="flex-1 h-px bg-[var(--border)]" />
        <span className="ui-meta">or</span>
        <div className="flex-1 h-px bg-[var(--border)]" />
      </div>

      <button
        onClick={handleGoogleOAuth}
        disabled={loading}
        data-testid="google-auth-submit"
        className="w-full ui-button-secondary gap-2.5"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
          <path d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
          <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
          <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
          <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
        </svg>
        Continue with Google
      </button>

      <button
        onClick={() => { setMode(m => m === 'signin' ? 'signup' : 'signin'); setError(null) }}
        className="mt-6 ui-body-muted text-center"
      >
        {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
        <span className="text-[var(--foreground)] font-medium underline">
          {mode === 'signin' ? 'Sign up' : 'Sign in'}
        </span>
      </button>
    </div>
  )
}

export default function AuthPage() {
  return (
    <Suspense>
      <AuthForm />
    </Suspense>
  )
}
