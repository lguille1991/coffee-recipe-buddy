import Image from 'next/image'
import { Coffee } from 'lucide-react'
import { MethodIdSchema, type MethodId } from '@/types/recipe'

const brewerArtwork = {
  v60: '/brewers/hario-v60.webp',
  origami: '/brewers/origami-air-m.webp',
  orea_v4: '/brewers/orea-v4.webp',
  hario_switch: '/brewers/hario-switch.webp',
  kalita_wave: '/brewers/kalita-wave.webp',
  chemex: '/brewers/chemex.webp',
  ceado_hoop: '/brewers/ceado-hoop.webp',
  pulsar: '/brewers/nextlevel-pulsar.webp',
  aeropress: '/brewers/aeropress.webp',
} satisfies Record<MethodId, string>

interface MethodIconProps {
  method: string
  size?: number
  className?: string
}

export default function MethodIcon({ method, size = 28, className }: MethodIconProps) {
  const canonical = MethodIdSchema.safeParse(method)

  if (!canonical.success) {
    return (
      <Coffee aria-hidden="true" focusable="false" width={size} height={size} className={className} />
    )
  }

  return (
    <Image
      src={brewerArtwork[canonical.data]}
      alt=""
      width={size}
      height={size}
      className={className}
      unoptimized
    />
  )
}
