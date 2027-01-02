import { describe, expect, it } from 'vitest'
import { shouldGuardBrewExit } from './brew-session'

describe('shouldGuardBrewExit', () => {
  it('does not guard before brewing starts', () => {
    expect(shouldGuardBrewExit('idle')).toBe(false)
  })

  it('guards while the timer is actively running', () => {
    expect(shouldGuardBrewExit('running')).toBe(true)
  })

  it('guards a paused brew even if elapsed time still reads zero', () => {
    expect(shouldGuardBrewExit('paused')).toBe(true)
  })

  it('lets a finished brew open recipe details', () => {
    expect(shouldGuardBrewExit('finished')).toBe(false)
  })
})
