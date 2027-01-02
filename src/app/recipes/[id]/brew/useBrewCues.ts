'use client'

import { useEffect, useRef, useState } from 'react'

export function useBrewCues(phase: string | null) {
  const [enabled, setEnabled] = useState(false)
  const audioRef = useRef<AudioContext | null>(null)
  const previousPhase = useRef(phase)

  function toggle() {
    if (enabled) {
      setEnabled(false)
      return
    }
    try {
      if ('AudioContext' in window) {
        audioRef.current ??= new AudioContext()
        void audioRef.current.resume().catch(() => {})
      }
    } catch {
      // Vibration and the visible guidance remain available.
    }
    setEnabled(true)
  }

  useEffect(() => {
    const previous = previousPhase.current
    previousPhase.current = phase
    if (!enabled || !phase || phase === previous || document.visibilityState !== 'visible') return

    const finished = phase === 'finished'
    try {
      navigator.vibrate?.(finished ? [110, 70, 110] : 90)
      const audio = audioRef.current
      if (audio?.state !== 'running') return
      const oscillator = audio.createOscillator()
      const volume = audio.createGain()
      const now = audio.currentTime
      oscillator.frequency.value = finished ? 880 : 660
      volume.gain.setValueAtTime(0.08, now)
      volume.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
      oscillator.connect(volume)
      volume.connect(audio.destination)
      oscillator.start(now)
      oscillator.stop(now + 0.23)
    } catch {
      // Hardware cues are best effort.
    }
  }, [enabled, phase])

  useEffect(() => () => {
    const audio = audioRef.current
    audioRef.current = null
    if (audio) void audio.close().catch(() => {})
  }, [])

  return { enabled, toggle }
}
