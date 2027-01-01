import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BASE_RECIPE } from '@/lib/__tests__/fixtures'
import { METHOD_DISPLAY_NAMES, MethodIdSchema } from '@/types/recipe'
import GuidedBrewStep from './GuidedBrewStep'

function renderMethod(method: string) {
  return renderToStaticMarkup(
    <GuidedBrewStep
      activeStepIndex={0}
      elapsedSeconds={0}
      onNextStep={() => {}}
      onToggleTimer={() => {}}
      recipe={{ ...BASE_RECIPE, method }}
      overageSeconds={0}
      timerRunning={false}
    />,
  )
}

describe('Brew Mode method icons', () => {
  it('renders a unique, decorative brewer icon and visible label for every canonical method', () => {
    const shapes = MethodIdSchema.options.map((method) => {
      const html = renderMethod(method)

      expect(html).toContain('>' + METHOD_DISPLAY_NAMES[method] + '</p>')
      const icon = html.match(/<svg aria-hidden="true" focusable="false"[^>]*viewBox="0 0 32 32"[^>]*><path d="([^"]+)"/)
      expect(icon).not.toBeNull()
      return icon?.[1]
    })

    expect(new Set(shapes).size).toBe(MethodIdSchema.options.length)
  })

  it('retains an unknown legacy method label and uses a generic coffee icon', () => {
    const html = renderMethod('legacy_dripper')

    expect(html).toContain('>legacy_dripper</p>')
    expect(html).toContain('lucide-coffee')
    expect(html).not.toContain('viewBox="0 0 32 32"')
  })
})
