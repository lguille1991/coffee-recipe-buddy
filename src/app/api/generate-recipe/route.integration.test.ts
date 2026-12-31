import { beforeEach, describe, expect, it, vi } from 'vitest'

const createClientMock = vi.hoisted(() => vi.fn())

vi.mock('@/lib/supabase/server', () => ({
  createClient: createClientMock,
}))

import { POST } from './route'

function createSupabaseClient() {
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: '22222222-2222-2222-2222-222222222222' } },
      }),
    },
  }
}

describe('POST /api/generate-recipe (deterministic integration)', () => {
  beforeEach(() => {
    createClientMock.mockReset()
    createClientMock.mockResolvedValue(createSupabaseClient())
  })

  it('returns 200 with the deterministic recipe', async () => {
    const request = new Request('http://localhost/api/generate-recipe', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        method: 'v60',
        bean: {
          process: 'washed',
          roast_level: 'medium-light',
          altitude_masl: 1400,
          variety: 'Pacas',
          origin: 'El Salvador, Finca Potrerito',
          tasting_notes: ['floral', 'orange', 'honey'],
        },
      }),
    })

    const response = await POST(request as never)
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.grind.k_ultra.starting_point).toBe('0.7.3')
    expect(body.grind.k_ultra.range).toBe('69–76 clicks')
    expect(body.range_logic.final_operating_range).toBe('69–76 clicks')
    expect(body.parameters.temperature_c).toBe(95)
  })

  it('returns a deterministic four_six recipe', async () => {
    const request = new Request('http://localhost/api/generate-recipe', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        method: 'v60',
        recipe_mode: 'four_six',
        bean: {
          process: 'washed',
          roast_level: 'light',
          altitude_masl: 1600,
          variety: 'Gesha',
          origin: 'Panama',
          tasting_notes: ['floral', 'tea-like'],
        },
      }),
    })

    const response = await POST(request as never)
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.recipe_mode).toBe('four_six')
    expect(body.parameters.coffee_g).toBe(16)
    expect(body.parameters.water_g).toBe(250)
    expect(body.parameters.ratio).toBe('1:15.6')
    expect(body.parameters.temperature_c).toBe(96)
    expect(body.steps).toHaveLength(6)
  })
})
