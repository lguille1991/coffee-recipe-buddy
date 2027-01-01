import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from './route'

const { exchangeCodeForSession, getUser, syncProfile } = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
  getUser: vi.fn(),
  syncProfile: vi.fn(),
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: () => ({ auth: { exchangeCodeForSession, getUser } }),
}))
vi.mock('@/lib/auth-profile', () => ({ syncProfileDisplayNameFromAuth: syncProfile }))

async function callback(params: Record<string, string>) {
  const response = await GET(new Request(`http://localhost/auth/callback?${new URLSearchParams(params)}`))
  expect(response.status).toBe(307)
  const location = response.headers.get('location')!
  expect(location).toMatch(/^\/(?!\/)/)
  return new URL(location, 'http://localhost')
}

describe('OAuth callback', () => {
  beforeEach(() => vi.resetAllMocks())

  it('keeps the guest continuation after cancellation and drops provider text', async () => {
    const result = await callback({
      returnTo: '/recipe', pendingRecipe: 'true', error: 'access_denied', error_description: 'provider text',
    })
    expect(result.pathname).toBe('/auth')
    expect(Object.fromEntries(result.searchParams)).toEqual({
      returnTo: '/recipe', pendingRecipe: 'true', error: 'oauth_cancelled',
    })
    expect(exchangeCodeForSession).not.toHaveBeenCalled()
  })

  it('keeps the guest continuation after a failed code exchange', async () => {
    exchangeCodeForSession.mockResolvedValue({ error: new Error('provider text') })
    const result = await callback({ code: 'bad', returnTo: '/recipe', pendingRecipe: 'true' })
    expect(Object.fromEntries(result.searchParams)).toEqual({
      returnTo: '/recipe', pendingRecipe: 'true', error: 'oauth_failed',
    })
  })

  it.each(['/recipe', '/settings?tab=profile#name'])('resumes successful sign-in for %s', async returnTo => {
    const user = { id: 'fixture-user' }
    exchangeCodeForSession.mockResolvedValue({ error: null })
    getUser.mockResolvedValue({ data: { user } })
    const result = await callback({ code: 'good', returnTo, pendingRecipe: 'true' })
    expect(syncProfile).toHaveBeenCalledWith(expect.anything(), user)
    if (returnTo === '/recipe') {
      expect(result.pathname).toBe('/auth')
      expect(Object.fromEntries(result.searchParams)).toEqual({ returnTo, pendingRecipe: 'true' })
    } else {
      expect(result.pathname + result.search + result.hash).toBe(returnTo)
    }
  })

  it.each(['//example.test', '/\\example.test', '/foo/..//example.test', 'javascript:alert(1)'])(
    'rejects the unsafe return destination %s',
    async returnTo => {
      const result = await callback({ returnTo, pendingRecipe: 'true', error: 'other' })
      expect(Object.fromEntries(result.searchParams)).toEqual({ returnTo: '/', error: 'oauth_failed' })
    },
  )
})
