import { useEffect, useRef, type RefObject } from 'react'

interface ViewportWheelStepperOptions {
  sectionRef: RefObject<HTMLElement | null>
  total: number
  activeIndex: number
  onChangeIndex: (nextIndex: number) => void
  disabled?: boolean
  reducedMotion?: boolean
  navTop?: number
  cooldownMs?: number
}

/**
 * Bidirectional viewport-gated wheel stepper.
 * Ensures the entire section is framed in the viewport (scrolling down or up)
 * before stepping through items, prevents trackpad inertia leaks, and responds
 * immediately when the user reverses scroll direction.
 */
export function useViewportWheelStepper({
  sectionRef,
  total,
  activeIndex,
  onChangeIndex,
  disabled = false,
  reducedMotion = false,
  navTop = 76,
  cooldownMs = 380,
}: ViewportWheelStepperOptions): void {
  const activeRef = useRef(activeIndex)
  const onChangeRef = useRef(onChangeIndex)
  const lockUntilRef = useRef(0)
  const lastDirRef = useRef<1 | -1 | 0>(0)
  const deltaAccRef = useRef(0)

  activeRef.current = activeIndex
  onChangeRef.current = onChangeIndex

  useEffect(() => {
    const el = sectionRef.current
    if (!el || disabled || total <= 1 || typeof window === 'undefined') return

    const onWheel = (e: WheelEvent) => {
      if (e.deltaY === 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return

      const rect = el.getBoundingClientRect()
      const vh = window.innerHeight
      const availableH = vh - navTop
      const cur = activeRef.current
      const dir: 1 | -1 = e.deltaY > 0 ? 1 : -1
      const canAdvance = (dir === 1 && cur < total - 1) || (dir === -1 && cur > 0)
      if (!canAdvance) {
        deltaAccRef.current = 0
        return
      }

      const fitsInViewport = rect.height <= availableH + 12
      const isFullyInViewport = fitsInViewport
        ? rect.top >= navTop - 16 && rect.bottom <= vh + 16
        : rect.top <= navTop + 24 && rect.bottom >= vh - 24

      if (!isFullyInViewport) {
        const enteringDown = dir === 1 && rect.top > navTop - 16 && rect.top < vh * 0.72
        const enteringUp = dir === -1 && rect.bottom < vh + 16 && rect.bottom > vh * 0.28
        if (enteringDown || enteringUp) {
          e.preventDefault()
          e.stopPropagation()
          const now = Date.now()
          if (now < lockUntilRef.current) return
          lockUntilRef.current = now + 420
          deltaAccRef.current = 0
          el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' })
        }
        return
      }

      // Section is fully framed: capture all vertical wheel events while stepping
      e.preventDefault()
      e.stopPropagation()

      const now = Date.now()
      const reversed = lastDirRef.current !== 0 && lastDirRef.current !== dir
      if (reversed) {
        // Reversing direction responds immediately instead of waiting out the forward cooldown
        lockUntilRef.current = 0
        deltaAccRef.current = 0
      }

      if (now < lockUntilRef.current) return

      deltaAccRef.current += e.deltaY
      if (Math.abs(deltaAccRef.current) < 22) return

      deltaAccRef.current = 0
      lastDirRef.current = dir
      lockUntilRef.current = now + cooldownMs
      onChangeRef.current(dir === 1 ? cur + 1 : cur - 1)
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [sectionRef, total, disabled, reducedMotion, navTop, cooldownMs])
}
