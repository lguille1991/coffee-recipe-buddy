import { Coffee } from 'lucide-react'
import { MethodIdSchema, type MethodId } from '@/types/recipe'

const outlines = {
  v60: 'M4 7h22l-7 13h-8L4 7Zm21 2h3a2 2 0 0 1 0 4h-5M8 23h14M11 10l3 7m3-7-1 7',
  origami: 'm4 8 3-2 3 2 3-2 3 2 3-2 3 2 3-2 3 2-9 13h-6L4 8Zm6 0 5 13m7-13-5 13M10 24h12',
  orea_v4: 'M6 8h20l-4 11H10L6 8Zm4 11-2 4h16l-2-4M9 12h14m-11 7v4m8-4v4',
  hario_switch: 'M5 5h21l-7 12h-7L5 5Zm7 12-3 7h14l-4-7m2 3h4l3-3M12 8l3 6m4-6-2 6',
  kalita_wave: 'M5 8q2-3 4 0 2-3 4 0 2-3 4 0 2-3 4 0 2-3 4 0l-3 12H8L5 8Zm20 2h3a2 2 0 0 1 0 4h-4M12 11l1 6m6-6-1 6M7 23h16',
  chemex: 'M9 4h14l-4 7 6 12q1 4-4 4H11q-5 0-4-4l6-12-4-7Zm4 7h6m-8 4h10M8 22q4-2 8 0t8 0',
  ceado_hoop: 'M5 12v9c0 5 22 5 22 0v-9M5 12c0-2 3-3 7-4m8 0c4 1 7 2 7 4 0 5-22 5-22 0Zm7 0V7a4 2 0 0 1 8 0v5a4 2 0 0 1-8 0Zm0-5a4 2 0 0 0 8 0',
  pulsar: 'M8 6h16m-14 0v15h12V6M9 10h14m-10 4h6m-6 3h6m-10 4-2 4h18l-2-4m-2 3h5',
  aeropress: 'M10 4h12m-9 0v6m6-6v6m-10 0h14v13H9V10Zm3 3h8m-6 4h4m-6 6v3m8-3v3M6 26h20',
} satisfies Record<MethodId, string>

export default function BrewMethodIcon({ method, className }: { method: string; className?: string }) {
  const parsed = MethodIdSchema.safeParse(method)

  if (!parsed.success) {
    return <Coffee aria-hidden="true" focusable="false" className={className} />
  }

  return (
    <svg aria-hidden="true" focusable="false" className={className} viewBox="0 0 32 32" fill="none"
      stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={outlines[parsed.data]} />
    </svg>
  )
}
