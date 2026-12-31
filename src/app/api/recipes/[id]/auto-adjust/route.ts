import { NextResponse } from 'next/server'
import { AUTO_ADJUST_SOURCE_SELECT } from '@/lib/recipe-select'
import { applyFeedbackAdjustment } from '@/lib/adjustment-engine'
import { createClient } from '@/lib/supabase/server'
import type { Recipe, SavedRecipe, Symptom } from '@/types/recipe'
import {
  formatKUltraSetting,
  grinderValueToKUltraClicks,
  parseKUltraRange,
  kUltraRangeToFellowOpus,
  kUltraRangeToQAir,
  kUltraRangeToBaratza,
  kUltraRangeToTimemoreC2,
} from '@/lib/grinder-converter'
import { z } from 'zod'

const MAX_INTENT_WORDS = 80

const SUPPORTED_INTENT_MESSAGE =
  'Describe one brewing problem. Try "too sour", "too bitter", "tastes flat", "drains too slowly", or "drains too quickly". For size changes alone, clear the intent.'

// Match the whole description so negation, conflicting symptoms, and extra requests
// cannot silently turn into a different adjustment.
const SYMPTOM_PATTERNS: Record<Symptom, RegExp> = {
  too_acidic: /^(?:too )?(?:sour|acidic|sour and acidic|acidic and sour|underextracted|under-extracted)$/,
  too_bitter: /^(?:too )?(?:bitter|astringent|bitter and astringent|astringent and bitter|overextracted|over-extracted)$/,
  flat_lifeless: /^(?:too )?(?:flat|lifeless|flat and lifeless|dull|muted)$/,
  slow_drain: /^(?:slow drain|stalled|choked|(?:(?:the )?drawdown (?:is )?|drains? )?too slow(?:ly)?)$/,
  fast_drain: /^(?:fast drain|rushing|(?:(?:the )?drawdown (?:is )?|drains? )?too (?:fast|quickly))$/,
}

function inferSymptomFromIntent(intent: string): Symptom | undefined {
  const description = intent.toLowerCase()
    .replace(/[.!]+$/, '')
    .replace(/^(?:(?:(?:this|the|my) )?(?:cup|coffee|brew) )?(?:is |tastes? )/, '')

  return (Object.keys(SYMPTOM_PATTERNS) as Symptom[]).find(
    symptom => SYMPTOM_PATTERNS[symptom].test(description),
  )
}

const AutoAdjustRequestSchema = z.object({
  scale_factor: z.number().refine(v => [0.5, 0.75, 1.0, 1.25, 1.5, 2.0].includes(v), {
    message: 'scale_factor must be one of 0.5, 0.75, 1.0, 1.25, 1.5, 2.0',
  }),
  intent: z.string().max(500).default(''),
})

// Clicks offset to apply per scale factor: larger dose = deeper bed = coarser grind needed
const SCALE_GRIND_OFFSET: Record<number, number> = {
  0.5:  -2,
  0.75: -1,
  1.0:   0,
  1.25: +1,
  1.5:  +2,
  2.0:  +3,
}

function applyGrindOffset(recipe: Recipe, scaleFactor: number, method: string): Recipe['grind'] {
  const offset = SCALE_GRIND_OFFSET[scaleFactor] ?? 0
  if (offset === 0) return recipe.grind

  const currentClicks = grinderValueToKUltraClicks('k_ultra', recipe.grind.k_ultra.starting_point)

  const range = parseKUltraRange(recipe.range_logic.final_operating_range)
  const low = range?.low ?? currentClicks
  const high = range?.high ?? currentClicks

  const newClicks = Math.max(low, Math.min(high, currentClicks + offset))

  const fellowOpus = kUltraRangeToFellowOpus(low, high, newClicks)
  const qAir = kUltraRangeToQAir(low, high, newClicks)
  const baratza = kUltraRangeToBaratza(low, high, newClicks, method)
  const c2 = kUltraRangeToTimemoreC2(low, high, newClicks, method)

  return {
    k_ultra: { ...recipe.grind.k_ultra, starting_point: formatKUltraSetting(newClicks) },
    fellow_opus: { ...recipe.grind.fellow_opus, starting_point: fellowOpus.starting_point },
    q_air: { ...recipe.grind.q_air, starting_point: qAir.starting_point },
    baratza_encore_esp: { ...recipe.grind.baratza_encore_esp, starting_point: baratza.starting_point, note: baratza.note },
    timemore_c2: { ...recipe.grind.timemore_c2, starting_point: c2.starting_point, note: c2.note },
  }
}

function recomputeAccumulated(steps: Recipe['steps']): Recipe['steps'] {
  let acc = 0
  return steps.map(s => {
    acc = Math.round((acc + s.water_poured_g) * 10) / 10
    return { ...s, water_accumulated_g: acc }
  })
}

type Params = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: Params) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body: unknown = await request.json().catch(() => null)
  const parsed = AutoAdjustRequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request', details: parsed.error.flatten() }, { status: 400 })
  }

  const { scale_factor, intent } = parsed.data
  const normalizedIntent = intent.replace(/\s+/g, ' ').trim()
  if (normalizedIntent.split(' ').length > MAX_INTENT_WORDS) {
    return NextResponse.json(
      { error: 'Intent is too long. Use at most ' + MAX_INTENT_WORDS + ' words. ' + SUPPORTED_INTENT_MESSAGE },
      { status: 400 },
    )
  }

  if (scale_factor === 1.0 && normalizedIntent === '') {
    return NextResponse.json({ error: 'Provide a scale factor other than 1× or describe what to adjust' }, { status: 400 })
  }

  const symptom = inferSymptomFromIntent(normalizedIntent)
  if (normalizedIntent && !symptom) {
    return NextResponse.json({ error: SUPPORTED_INTENT_MESSAGE }, { status: 400 })
  }

  // Fetch source recipe (verify ownership)
  const { data: sourceRowData, error: fetchError } = await supabase
    .from('recipes')
    .select(AUTO_ADJUST_SOURCE_SELECT)
    .eq('id', id)
    .eq('user_id', user.id)
    .eq('archived', false)
    .single()

  if (fetchError || !sourceRowData) {
    return NextResponse.json({ error: 'Recipe not found' }, { status: 404 })
  }

  const sourceRow = sourceRowData as unknown as Pick<
    SavedRecipe,
    'method' | 'current_recipe_json'
  >
  const source = sourceRow.current_recipe_json as Recipe

  // Pre-scale deterministically
  const scaledBase: Recipe = {
    ...source,
    parameters: {
      ...source.parameters,
      coffee_g: Math.round(source.parameters.coffee_g * scale_factor * 10) / 10,
      water_g: Math.round(source.parameters.water_g * scale_factor * 10) / 10,
    },
    steps: recomputeAccumulated(
      source.steps.map(step => ({
        ...step,
        water_poured_g: Math.round(step.water_poured_g * scale_factor * 10) / 10,
      }))
    ),
  }

  const scaledRecipe: Recipe = {
    ...scaledBase,
    grind: applyGrindOffset(scaledBase, scale_factor, sourceRow.method),
  }

  const recipe = symptom
    ? applyFeedbackAdjustment(scaledRecipe, symptom, 1, 'k_ultra').recipe
    : scaledRecipe

  return NextResponse.json({ recipe })
}
