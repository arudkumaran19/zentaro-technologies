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
 * Aligns the section cleanly below the fixed navbar inside the usable viewport
 * before stepping through items (scrolling down or up), prevents trackpad
 * inertia leaks, and responds immediately when reversing scroll direction.
 */
export function useViewportWheelStepper({
  sectionRef,
  total,
  activeIndex,
  onChangeIndex,
  disabled = false,
  reducedMotion = false,
  navTop = 76,
  cooldownMs = 360,
}: ViewportWheelStepperOptions): void {
  const activeRef = useRef(activeIndex)
  const onChangeRef = useRef(onChangeIndex)
  const lockUntilRef = useRef(0)
  const settlingUntilRef = useRef(0)
  const lastDirRef = useRef<1 | -1 | 0>(0)
  const deltaAccRef = useRef(0)

  activeRef.current = activeIndex
  onChangeRef.current = onChangeIndex

  useEffect(() => {
    const el = sectionRef.current
    if (!el || disabled || total <= 1 || typeof window === 'undefined') return

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.deltaY === 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return

      const vh = window.innerHeight
      const deltaPx = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * vh : e.deltaY
      const rect = el.getBoundingClientRect()
      const availableH = Math.max(320, vh - navTop)
      const cur = activeRef.current
      const dir: 1 | -1 = deltaPx > 0 ? 1 : -1
      const canAdvance = (dir === 1 && cur < total - 1) || (dir === -1 && cur > 0)

      if (!canAdvance) {
        deltaAccRef.current = 0
        return
      }

      const now = Date.now()
      const fitsInViewport = rect.height <= availableH + 16
      const isFramed = fitsInViewport
        ? rect.top >= navTop - 24 && rect.bottom <= vh + 24
        : rect.top <= navTop + 32 && rect.bottom >= vh - 32

      if (!isFramed) {
        const reversedDuringSnap = lastDirRef.current !== 0 && lastDirRef.current !== dir
        if (reversedDuringSnap) {
          settlingUntilRef.current = 0
          lockUntilRef.current = 0
          deltaAccRef.current = 0
          lastDirRef.current = dir
          return
        }
        // Still settling from an entry snap — absorb momentum so we don't overshoot
        if (now < settlingUntilRef.current) {
          e.preventDefault()
          e.stopPropagation()
          return
        }

        const enteringDown = dir === 1 && rect.top > navTop - 24 && rect.top < vh * 0.72
        const enteringUp = dir === -1 && rect.bottom < vh + 24 && rect.bottom > vh * 0.28

        if (enteringDown || enteringUp) {
          e.preventDefault()
          e.stopPropagation()
          const idealTop = fitsInViewport
            ? navTop + (availableH - rect.height) / 2
            : Math.max(40, navTop - (rect.height - availableH) / 2)
          const targetScrollY = Math.max(0, window.scrollY + rect.top - idealTop)
          lastDirRef.current = dir
          settlingUntilRef.current = now + 460
          lockUntilRef.current = now + 460
          deltaAccRef.current = 0
          window.scrollTo({
            top: targetScrollY,
            behavior: reducedMotion ? 'auto' : 'smooth',
          })
        }
        return
      }

      // Section is cleanly framed in viewport: capture vertical wheel events while stepping
      e.preventDefault()
      e.stopPropagation()

      const reversed = lastDirRef.current !== 0 && lastDirRef.current !== dir
      if (reversed) {
        lockUntilRef.current = 0
        deltaAccRef.current = 0
      }

      if (now < lockUntilRef.current) return

      deltaAccRef.current += deltaPx
      if (Math.abs(deltaAccRef.current) < 20) return

      deltaAccRef.current = 0
      lastDirRef.current = dir
      lockUntilRef.current = now + cooldownMs
      onChangeRef.current(dir === 1 ? cur + 1 : cur - 1)
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [sectionRef, total, disabled, reducedMotion, navTop, cooldownMs])
}
