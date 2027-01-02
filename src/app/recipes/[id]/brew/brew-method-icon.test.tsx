import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BASE_RECIPE } from '@/lib/__tests__/fixtures'
import { METHOD_DISPLAY_NAMES, MethodIdSchema, type MethodId } from '@/types/recipe'
import GuidedBrewStep from './GuidedBrewStep'

function renderMethod(method: string) {
  return renderToStaticMarkup(
    <GuidedBrewStep
      activeStepIndex={0}
      elapsedSeconds={0}
      onDiscard={() => {}}
      onFeedback={() => {}}
      onFinish={() => {}}
      onNextStep={() => {}}
      onOpenRecipe={() => {}}
      onToggleTimer={() => {}}
      recipe={{ ...BASE_RECIPE, method }}
      overageSeconds={0}
      status="idle"
    />,
  )
}

const expectedArtwork: Record<MethodId, string> = {
  v60: 'hario-v60',
  origami: 'origami-air-m',
  orea_v4: 'orea-v4',
  hario_switch: 'hario-switch',
  kalita_wave: 'kalita-wave',
  chemex: 'chemex',
  ceado_hoop: 'ceado-hoop',
  pulsar: 'nextlevel-pulsar',
  aeropress: 'aeropress',
}

describe('Brew Mode method icons', () => {
  it.each(MethodIdSchema.options)('renders %s artwork and its visible label', (method) => {
    const html = renderMethod(method)
    const src = `/brewers/${expectedArtwork[method]}.webp`

    expect(html).toContain('>' + METHOD_DISPLAY_NAMES[method] + '</p>')
    expect(html).toContain(`<img alt=""`)
    expect(html).toContain(`src="${src}"`)
    expect(existsSync(join(process.cwd(), 'public', src))).toBe(true)
  })

  it('retains an unknown legacy method label and uses a generic coffee icon', () => {
    const html = renderMethod('legacy_dripper')

    expect(html).toContain('>legacy_dripper</p>')
    expect(html).toContain('lucide-coffee')
    expect(html).not.toContain('/brewers/')
  })
})
