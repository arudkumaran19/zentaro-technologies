import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const TOOLTIP_ID = 'zentaro-global-tooltip'
const INTERACTIVE_SELECTOR = 'button, a, [role="tab"], [role="button"], [data-tooltip], summary'

interface TooltipState {
  text: string
  el: HTMLElement
  preferredPlacement: 'top' | 'bottom'
}

interface TooltipCoords {
  top: number
  left: number
  placement: 'top' | 'bottom'
  arrowLeft: number
}

function getTooltipText(el: HTMLElement): string {
  const explicit = el.getAttribute('data-tooltip')?.trim()
  if (explicit) return explicit

  const nativeTitle = el.getAttribute('title')?.trim()
  if (nativeTitle) {
    el.setAttribute('data-zentaro-title', nativeTitle)
    el.removeAttribute('title')
    return nativeTitle
  }

  const stashedTitle = el.getAttribute('data-zentaro-title')?.trim()
  if (stashedTitle) return stashedTitle

  const ariaLabel = el.getAttribute('aria-label')?.trim()
  if (ariaLabel) {
    const visibleText = (el.textContent || '').replace(/\s+/g, ' ').trim()
    // Show aria-label as tooltip for icon-only controls or when aria-label adds meaningful context
    if (!visibleText || ariaLabel.toLowerCase() !== visibleText.toLowerCase()) {
      return ariaLabel
    }
  }

  return ''
}

function attachDescribedBy(el: HTMLElement) {
  const prev = el.getAttribute('aria-describedby')
  const tokens = prev ? prev.split(/\s+/).filter(Boolean) : []
  if (!tokens.includes(TOOLTIP_ID)) {
    el.setAttribute('data-zentaro-prev-describedby', prev ?? '')
    el.setAttribute('aria-describedby', [...tokens, TOOLTIP_ID].join(' '))
  }
}

function detachDescribedBy(el: HTMLElement | null) {
  if (!el) return
  const hadPrev = el.hasAttribute('data-zentaro-prev-describedby')
  if (!hadPrev) return
  const prev = el.getAttribute('data-zentaro-prev-describedby') ?? ''
  el.removeAttribute('data-zentaro-prev-describedby')
  if (prev) {
    el.setAttribute('aria-describedby', prev)
  } else {
    el.removeAttribute('aria-describedby')
  }
}

export default function GlobalTooltipLayer() {
  const [state, setState] = useState<TooltipState | null>(null)
  const [coords, setCoords] = useState<TooltipCoords | null>(null)
  const tipRef = useRef<HTMLDivElement | null>(null)
  const activeElRef = useRef<HTMLElement | null>(null)
  const openTimerRef = useRef<number | null>(null)
  const lastClosedAtRef = useRef<number>(0)
  const lastPointerTypeRef = useRef<string>('mouse')

  const clearOpenTimer = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current)
      openTimerRef.current = null
    }
  }

  const hideTooltip = () => {
    clearOpenTimer()
    if (activeElRef.current) {
      detachDescribedBy(activeElRef.current)
      activeElRef.current = null
    }
    setState((prev) => {
      if (prev) lastClosedAtRef.current = Date.now()
      return null
    })
    setCoords(null)
  }

  useEffect(() => {
    const scheduleShow = (el: HTMLElement, immediate: boolean) => {
      if (el.hasAttribute('data-no-tooltip') || el.closest('[data-no-tooltip="true"]')) {
        return
      }
      const text = getTooltipText(el)
      if (!text) return

      clearOpenTimer()
      if (activeElRef.current && activeElRef.current !== el) {
        detachDescribedBy(activeElRef.current)
      }
      activeElRef.current = el

      const preferredPlacement =
        el.getAttribute('data-tooltip-placement') === 'bottom' ? 'bottom' : 'top'

      const recentlyClosed = Date.now() - lastClosedAtRef.current < 320
      const delay = immediate || recentlyClosed ? 30 : 180

      openTimerRef.current = window.setTimeout(() => {
        if (!document.body.contains(el)) return
        attachDescribedBy(el)
        setState({ text, el, preferredPlacement })
      }, delay)
    }

    const onPointerDown = (e: PointerEvent) => {
      lastPointerTypeRef.current = e.pointerType || 'mouse'
      hideTooltip()
    }

    const onPointerMove = (e: PointerEvent) => {
      lastPointerTypeRef.current = e.pointerType || 'mouse'
    }

    const onMouseOver = (e: MouseEvent) => {
      if (lastPointerTypeRef.current === 'touch') return
      const target = e.target as HTMLElement | null
      if (!target || typeof target.closest !== 'function') return
      const el = target.closest(INTERACTIVE_SELECTOR) as HTMLElement | null
      if (!el) return
      if (activeElRef.current === el) return
      scheduleShow(el, false)
    }

    const onMouseOut = (e: MouseEvent) => {
      const active = activeElRef.current
      if (!active) return
      const related = e.relatedTarget as Node | null
      if (related && active.contains(related)) return
      const target = e.target as HTMLElement | null
      if (target && active.contains(target)) {
        hideTooltip()
      }
    }

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null
      if (!target || typeof target.closest !== 'function') return
      const el = target.closest(INTERACTIVE_SELECTOR) as HTMLElement | null
      if (!el) return
      // Only show on keyboard focus (or focus-visible) to avoid lingering tooltips after mouse clicks
      try {
        if (!el.matches(':focus-visible')) return
      } catch {
        // Fallback if :focus-visible is unsupported
      }
      scheduleShow(el, true)
    }

    const onFocusOut = () => {
      hideTooltip()
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        hideTooltip()
      }
    }

    const onScroll = () => {
      if (activeElRef.current) {
        hideTooltip()
      }
    }

    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('mouseover', onMouseOver, true)
    document.addEventListener('mouseout', onMouseOut, true)
    document.addEventListener('focusin', onFocusIn, true)
    document.addEventListener('focusout', onFocusOut, true)
    document.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onScroll, { passive: true })

    return () => {
      clearOpenTimer()
      detachDescribedBy(activeElRef.current)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('mouseover', onMouseOver, true)
      document.removeEventListener('mouseout', onMouseOut, true)
      document.removeEventListener('focusin', onFocusIn, true)
      document.removeEventListener('focusout', onFocusOut, true)
      document.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  useLayoutEffect(() => {
    if (!state || !tipRef.current) return
    const triggerRect = state.el.getBoundingClientRect()
    const tipRect = tipRef.current.getBoundingClientRect()
    const gap = 9
    const viewportMargin = 12

    let placement = state.preferredPlacement
    if (placement === 'top' && triggerRect.top - tipRect.height - gap < 8) {
      placement = 'bottom'
    } else if (
      placement === 'bottom' &&
      triggerRect.bottom + tipRect.height + gap > window.innerHeight - 8
    ) {
      placement = 'top'
    }

    const top =
      placement === 'top'
        ? Math.max(8, triggerRect.top - tipRect.height - gap)
        : Math.min(window.innerHeight - tipRect.height - 8, triggerRect.bottom + gap)

    const triggerCenterX = triggerRect.left + triggerRect.width / 2
    const idealLeft = triggerCenterX - tipRect.width / 2
    const maxLeft = Math.max(viewportMargin, window.innerWidth - tipRect.width - viewportMargin)
    const left = Math.min(Math.max(viewportMargin, idealLeft), maxLeft)
    const arrowLeft = Math.min(Math.max(12, triggerCenterX - left), Math.max(12, tipRect.width - 12))

    setCoords({ top, left, placement, arrowLeft })
  }, [state])

  if (!state || typeof document === 'undefined') return null

  return createPortal(
    <div
      ref={tipRef}
      id={TOOLTIP_ID}
      role="tooltip"
      data-placement={coords?.placement ?? state.preferredPlacement}
      className="zentaro-tooltip"
      style={{
        top: coords ? `${coords.top}px` : '-9999px',
        left: coords ? `${coords.left}px` : '-9999px',
        opacity: coords ? 1 : 0,
      }}
    >
      <span className="zentaro-tooltip-text">{state.text}</span>
      <span
        aria-hidden="true"
        className="zentaro-tooltip-arrow"
        style={{
          left: coords ? `${coords.arrowLeft}px` : '50%',
        }}
      />
    </div>,
    document.body,
  )
}
