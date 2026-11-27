import { useEffect } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const
export const EASE_UI = [0.23, 1, 0.32, 1] as const

export const DURATION_UI = 0.2
export const DURATION_PANEL = 0.24
export const DURATION_REVEAL = 0.52

export const SPRING_PILL = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.8,
}

export const SPRING_SOFT = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 30,
  mass: 0.9,
}

let activeLenis: Lenis | null = null

export function pauseSmoothScroll(paused: boolean) {
  if (!activeLenis) return
  if (paused) {
    activeLenis.stop()
  } else {
    activeLenis.start()
  }
}

export function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled) {
      activeLenis = null
      return
    }
    const lenis = new Lenis({
      duration: 1.0,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    })

    activeLenis = lenis
    lenis.on('scroll', ScrollTrigger.update)

    let rafId = 0
    const raf = (time: number) => {
      lenis.raf(time)
      rafId = window.requestAnimationFrame(raf)
    }
    rafId = window.requestAnimationFrame(raf)

    return () => {
      if (activeLenis === lenis) activeLenis = null
      window.cancelAnimationFrame(rafId)
      lenis.destroy()
    }
  }, [enabled])
}

function getHeaderOffset(includeSubnav: boolean): number {
  const headerHeight = document.querySelector<HTMLElement>('.ent-header')?.getBoundingClientRect().height ?? 64
  if (!includeSubnav) return Math.round(headerHeight + 20)
  const subnavEl = document.querySelector<HTMLElement>('.ent-sticky-subnav')
  const subnavHeight = subnavEl ? subnavEl.getBoundingClientRect().height : 36
  return Math.round(headerHeight + subnavHeight)
}

function ensureRevealCompleted(container: HTMLElement | null) {
  if (!container) return
  const hiddenTargets = container.querySelectorAll<HTMLElement>('[data-motion-pending="1"]')
  hiddenTargets.forEach((node) => {
    gsap.killTweensOf(node)
    node.style.opacity = ''
    node.style.transform = ''
    node.style.clipPath = ''
    delete node.dataset.motionPending
    node.dataset.motionRevealed = '1'
  })
}

export function scrollToElement(target: HTMLElement | null, extraOffset = 20, instant = false) {
  if (typeof window === 'undefined' || !target) return
  ensureRevealCompleted(target)
  const headerHeight = document.querySelector<HTMLElement>('.ent-header')?.getBoundingClientRect().height ?? 64
  const top = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY - headerHeight - extraOffset))

  if (activeLenis && !instant) {
    activeLenis.scrollTo(top, { duration: 0.82 })
    return
  }
  window.scrollTo({ top, behavior: instant ? 'auto' : 'smooth' })
}

export function scrollToTop(instant = false) {
  if (typeof window === 'undefined') return
  if (activeLenis && !instant) {
    activeLenis.scrollTo(0, { duration: 0.85 })
    return
  }
  window.scrollTo({ top: 0, behavior: instant ? 'auto' : 'smooth' })
}

export function scrollToSection(hashOrSelector: string, instant = false) {
  if (typeof window === 'undefined' || !hashOrSelector) return
  const selector = hashOrSelector.startsWith('#') ? hashOrSelector : `#${hashOrSelector}`
  const target = document.querySelector<HTMLElement>(selector)
  if (!target) return

  ensureRevealCompleted(target)
  const offset = getHeaderOffset(true)
  const top = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY - offset))

  if (activeLenis && !instant) {
    activeLenis.scrollTo(top, { duration: 0.85 })
  } else {
    window.scrollTo({
      top,
      behavior: instant ? 'auto' : 'smooth',
    })
  }

  if (window.location.hash !== selector) {
    window.history.replaceState(null, '', selector)
  }
}

type RevealKind = 'head' | 'text' | 'list' | 'group' | 'media'

function animateRevealTarget(el: HTMLElement, kind: RevealKind) {
  if (el.dataset.motionRevealed === '1') return
  el.dataset.motionRevealed = '1'
  delete el.dataset.motionPending

  if (kind === 'head') {
    const children = Array.from(el.children) as HTMLElement[]
    if (children.length > 1 && children.length <= 5) {
      children.forEach((child) => {
        delete child.dataset.motionPending
      })
      gsap.fromTo(
        children,
        { y: 15, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.5,
          stagger: 0.055,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      )
      return
    }
    gsap.fromTo(
      el,
      { y: 16, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.52, ease: 'power3.out', clearProps: 'transform,opacity' },
    )
    return
  }

  if (kind === 'text') {
    gsap.fromTo(
      el,
      { y: 12, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.48, ease: 'power3.out', clearProps: 'transform,opacity' },
    )
    return
  }

  if (kind === 'list') {
    const items = Array.from(el.querySelectorAll<HTMLElement>(':scope > li'))
    if (!items.length) return
    items.forEach((item) => {
      delete item.dataset.motionPending
    })
    gsap.fromTo(
      items,
      { y: 11, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.44,
        stagger: { amount: Math.min(0.22, items.length * 0.042), ease: 'power2.out' },
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      },
    )
    return
  }

  if (kind === 'group') {
    const items = Array.from(el.querySelectorAll<HTMLElement>(':scope > *'))
    if (!items.length) return
    items.forEach((item) => {
      delete item.dataset.motionPending
    })
    gsap.fromTo(
      items,
      { y: 18, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.5,
        stagger: { amount: Math.min(0.24, items.length * 0.055), ease: 'power2.out' },
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      },
    )
    return
  }

  if (kind === 'media') {
    gsap.fromTo(
      el,
      { scale: 1.03, opacity: 0.72, clipPath: 'inset(5% 0% 0% 0% round 12px)' },
      {
        scale: 1,
        opacity: 1,
        clipPath: 'inset(0% 0% 0% 0% round 12px)',
        duration: 0.68,
        ease: 'power3.out',
        clearProps: 'transform,opacity,clipPath',
      },
    )
  }
}

export function setupScrollReveal(root: HTMLElement | null, reducedMotion: boolean) {
  if (!root || reducedMotion || typeof window === 'undefined') {
    if (root) ensureRevealCompleted(root)
    return () => {}
  }

  const selectorKindMap: Array<[string, RevealKind]> = [
    ['.gsap-reveal-head', 'head'],
    ['.gsap-reveal-text', 'text'],
    ['.gsap-reveal-list', 'list'],
    ['.gsap-reveal-group', 'group'],
    ['.gsap-reveal-media', 'media'],
  ]

  const targets = new Map<HTMLElement, RevealKind>()

  for (const [selector, kind] of selectorKindMap) {
    root.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      if (el.dataset.motionRevealed === '1') return
      targets.set(el, kind)
    })
  }

  const observer =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue
              const el = entry.target as HTMLElement
              const kind = targets.get(el)
              if (kind) animateRevealTarget(el, kind)
              observer?.unobserve(el)
            }
          },
          { rootMargin: '0px 0px -6% 0px', threshold: 0.04 },
        )
      : null

  const viewportThreshold = window.innerHeight * 0.94

  const sweepVisible = () => {
    const triggerY = window.innerHeight * 0.96
    targets.forEach((kind, el) => {
      if (el.dataset.motionRevealed === '1') return
      const rect = el.getBoundingClientRect()
      if (rect.top <= triggerY) {
        animateRevealTarget(el, kind)
        observer?.unobserve(el)
      }
    })
  }

  targets.forEach((kind, el) => {
    const rect = el.getBoundingClientRect()
    if (rect.top <= viewportThreshold || !observer) {
      animateRevealTarget(el, kind)
      return
    }

    // Prime offscreen items subtly without risking stuck hidden content
    if (kind === 'head') {
      const children = Array.from(el.children) as HTMLElement[]
      if (children.length > 1 && children.length <= 5) {
        children.forEach((child) => {
          child.dataset.motionPending = '1'
          gsap.set(child, { y: 15, opacity: 0 })
        })
      } else {
        el.dataset.motionPending = '1'
        gsap.set(el, { y: 16, opacity: 0 })
      }
    } else if (kind === 'text') {
      el.dataset.motionPending = '1'
      gsap.set(el, { y: 12, opacity: 0 })
    } else if (kind === 'list') {
      el.querySelectorAll<HTMLElement>(':scope > li').forEach((item) => {
        item.dataset.motionPending = '1'
        gsap.set(item, { y: 11, opacity: 0 })
      })
    } else if (kind === 'group') {
      el.querySelectorAll<HTMLElement>(':scope > *').forEach((item) => {
        item.dataset.motionPending = '1'
        gsap.set(item, { y: 18, opacity: 0 })
      })
    } else if (kind === 'media') {
      el.dataset.motionPending = '1'
      gsap.set(el, { scale: 1.03, opacity: 0.72, clipPath: 'inset(5% 0% 0% 0% round 12px)' })
    }

    observer.observe(el)
  })

  window.addEventListener('scroll', sweepVisible, { passive: true })

  // Selective subtle scroll parallax for editorial photography on desktop screens
  const ctx =
    window.innerWidth >= 1024
      ? gsap.context(() => {
          gsap.utils.toArray<HTMLElement>('.gsap-parallax-media img').forEach((img) => {
            gsap.fromTo(
              img,
              { yPercent: -2.5 },
              {
                yPercent: 2.5,
                ease: 'none',
                scrollTrigger: {
                  trigger: img.closest('.gsap-parallax-media') ?? img,
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: 0.55,
                },
              },
            )
          })
        }, root)
      : null

  return () => {
    window.removeEventListener('scroll', sweepVisible)
    observer?.disconnect()
    ctx?.revert()
    ensureRevealCompleted(root)
  }
}

export { gsap, ScrollTrigger }
