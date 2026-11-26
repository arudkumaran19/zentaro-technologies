import { useEffect } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const

export const SPRING_PILL = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.8,
}

export function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    })

    lenis.on('scroll', ScrollTrigger.update)

    let rafId = 0
    const raf = (time: number) => {
      lenis.raf(time)
      rafId = window.requestAnimationFrame(raf)
    }
    rafId = window.requestAnimationFrame(raf)

    return () => {
      window.cancelAnimationFrame(rafId)
      lenis.destroy()
    }
  }, [enabled])
}

export function scrollToSection(hashOrSelector: string, instant = false) {
  if (typeof window === 'undefined' || !hashOrSelector) return
  const selector = hashOrSelector.startsWith('#') ? hashOrSelector : `#${hashOrSelector}`
  const target = document.querySelector<HTMLElement>(selector)
  if (!target) return

  const headerHeight = document.querySelector<HTMLElement>('.ent-header')?.getBoundingClientRect().height ?? 64
  const subnavEl = document.querySelector<HTMLElement>('.ent-sticky-subnav')
  const subnavHeight = subnavEl ? subnavEl.getBoundingClientRect().height : 36
  const offset = Math.round(headerHeight + subnavHeight)
  const top = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY - offset))

  window.scrollTo({
    top,
    behavior: instant ? 'auto' : 'smooth',
  })

  if (window.location.hash !== selector) {
    window.history.replaceState(null, '', selector)
  }
}

export function setupScrollReveal(root: HTMLElement | null, reducedMotion: boolean) {
  if (reducedMotion || !root) return () => {}
  const ctx = gsap.context(() => {
    gsap.utils.toArray<HTMLElement>('.gsap-reveal-head').forEach((el) => {
      gsap.fromTo(
        el,
        { y: 12, opacity: 0.9 },
        {
          y: 0,
          opacity: 1,
          duration: 0.45,
          ease: 'power2.out',
          immediateRender: false,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 92%',
            once: true,
          },
        },
      )
    })

    gsap.utils.toArray<HTMLElement>('.gsap-reveal-group').forEach((group) => {
      const items = group.querySelectorAll(':scope > *')
      if (!items.length) return
      gsap.fromTo(
        items,
        { y: 14, opacity: 0.92 },
        {
          y: 0,
          opacity: 1,
          duration: 0.48,
          stagger: 0.055,
          ease: 'power2.out',
          immediateRender: false,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: group,
            start: 'top 90%',
            once: true,
          },
        },
      )
    })

    gsap.utils.toArray<HTMLElement>('.gsap-reveal-media').forEach((frame) => {
      gsap.fromTo(
        frame,
        { scale: 1.02 },
        {
          scale: 1,
          duration: 0.65,
          ease: 'power2.out',
          immediateRender: false,
          clearProps: 'transform',
          scrollTrigger: {
            trigger: frame,
            start: 'top 90%',
            once: true,
          },
        },
      )
    })
  }, root)
  return () => ctx.revert()
}

export { gsap, ScrollTrigger }
