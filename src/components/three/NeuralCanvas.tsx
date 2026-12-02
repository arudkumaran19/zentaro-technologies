import { useEffect, useRef } from 'react'

interface NeuralCanvasProps {
  paused?: boolean
  reducedMotion?: boolean
}

interface NetworkNode {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  alpha: number
  depth: number
  color: string
  phase: number
}

export default function NeuralCanvas({ paused = false, reducedMotion = false }: NeuralCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let frameId = 0
    let frameCount = 0
    let width = 0
    let height = 0
    let isVisible = true
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const palette = ['#3457D5', '#6E94FF', '#D8DCE5', '#C4A57B']

    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null
    let systemReduced = mq ? mq.matches : false

    const pointer = { targetX: 0, targetY: 0, x: 0, y: 0 }
    let scrollFactor = 0

    const nodes: NetworkNode[] = []
    const clusters = [
      { rx: 0.72, ry: 0.28 },
      { rx: 0.86, ry: 0.54 },
      { rx: 0.62, ry: 0.74 },
      { rx: 0.28, ry: 0.24 },
      { rx: 0.16, ry: 0.72 },
    ]

    const seedNodes = () => {
      nodes.length = 0
      const count = width < 768 ? 36 : 64
      for (let i = 0; i < count; i++) {
        const anchor = clusters[i % clusters.length]
        nodes.push({
          x: anchor.rx * width + (Math.random() - 0.5) * width * 0.62,
          y: anchor.ry * height + (Math.random() - 0.5) * height * 0.62,
          vx: (Math.random() - 0.5) * 0.22,
          vy: (Math.random() - 0.5) * 0.22,
          radius: 1 + Math.random() * 1.35,
          alpha: 0.24 + Math.random() * 0.42,
          depth: 0.45 + (i % 5) * 0.18,
          color: palette[i % palette.length],
          phase: Math.random() * Math.PI * 2,
        })
      }
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      width = Math.max(320, rect.width)
      height = Math.max(320, rect.height)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      if (nodes.length === 0) {
        seedNodes()
      }
    }

    const onPointerMove = (event: PointerEvent) => {
      if (paused || reducedMotion || systemReduced || width <= 0 || height <= 0) return
      pointer.targetX = (event.clientX / window.innerWidth - 0.5) * 2
      pointer.targetY = (event.clientY / window.innerHeight - 0.5) * 2
    }

    const onPointerLeave = () => {
      pointer.targetX = 0
      pointer.targetY = 0
    }

    const onScroll = () => {
      scrollFactor = Math.min(window.scrollY / 680, 1)
    }

    const onMediaChange = () => {
      systemReduced = mq ? mq.matches : false
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave)
    window.addEventListener('scroll', onScroll, { passive: true })
    mq?.addEventListener?.('change', onMediaChange)

    const draw = (time: number) => {
      const isStatic = paused || reducedMotion || systemReduced
      ctx.clearRect(0, 0, width, height)

      if (!isStatic) {
        pointer.x += (pointer.targetX - pointer.x) * 0.06
        pointer.y += (pointer.targetY - pointer.y) * 0.06
      } else {
        pointer.x = 0
        pointer.y = 0
      }

      const stageX = (width < 960 ? width * 0.5 : width * 0.72) + pointer.x * 16
      const stageY = (width < 960 ? height * 0.34 : height * 0.48) + pointer.y * 12 - scrollFactor * 14
      const spotlightRadius = Math.min(width, height) * 0.56

      // Restrained midnight Cobalt & warm champagne atmospheric wash (zero grey/violet haze)
      const wash = ctx.createRadialGradient(stageX, stageY, 16, stageX, stageY, spotlightRadius)
      wash.addColorStop(0, 'rgba(52, 87, 213, 0.16)')
      wash.addColorStop(0.42, 'rgba(35, 69, 184, 0.065)')
      wash.addColorStop(0.75, 'rgba(184, 155, 114, 0.032)')
      wash.addColorStop(1, 'rgba(11, 13, 27, 0)')
      ctx.fillStyle = wash
      ctx.fillRect(0, 0, width, height)

      // Subtle drifting architectural flow filaments with mouse parallax
      ctx.save()
      const curveShiftX = pointer.x * 14
      const curveShiftY = pointer.y * 10 - scrollFactor * 18
      for (let i = 0; i < 10; i++) {
        const p = i / 9
        const drift = isStatic ? 0 : Math.sin(time * 0.00035 + i * 0.8) * 18
        ctx.beginPath()
        ctx.moveTo(-40, height * (0.18 + p * 0.76) + curveShiftY * 0.5)
        ctx.bezierCurveTo(
          width * 0.35 + curveShiftX,
          height * (0.08 + p * 0.7) + drift + curveShiftY,
          width * 0.65 - curveShiftX * 0.7,
          height * (0.86 - p * 0.52) - drift + curveShiftY * 0.8,
          width + 50,
          height * (0.2 + p * 0.62) + curveShiftY * 0.4,
        )
        ctx.strokeStyle =
          i % 3 === 0
            ? 'rgba(184, 155, 114, 0.11)'
            : i % 2 === 0
              ? 'rgba(110, 148, 255, 0.14)'
              : 'rgba(216, 220, 229, 0.07)'
        ctx.lineWidth = i % 3 === 0 ? 1.05 : 0.7
        ctx.stroke()
      }
      ctx.restore()

      // Animated background particles + dynamic proximity connecting lines
      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i]
        if (!isStatic) {
          p.phase += 0.006
          p.x += p.vx + Math.cos(p.phase) * 0.1
          p.y += p.vy + Math.sin(p.phase) * 0.1
          if (p.x < -25) p.x = width + 25
          if (p.x > width + 25) p.x = -25
          if (p.y < -25) p.y = height + 25
          if (p.y > height + 25) p.y = -25
        }
      }

      const limitSq = 136 * 136
      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i]
        const px = p.x + pointer.x * 18 * p.depth
        const py = p.y + (pointer.y * 14 - scrollFactor * 22) * p.depth

        for (let j = i + 1; j < nodes.length; j++) {
          const q = nodes[j]
          const qx = q.x + pointer.x * 18 * q.depth
          const qy = q.y + (pointer.y * 14 - scrollFactor * 22) * q.depth
          const dx = px - qx
          const dy = py - qy
          const distSq = dx * dx + dy * dy
          if (distSq < limitSq) {
            const strength = 1 - Math.sqrt(distSq) / 136
            ctx.beginPath()
            ctx.moveTo(px, py)
            ctx.lineTo(qx, qy)
            ctx.strokeStyle = `rgba(180, 198, 232, ${strength * 0.14})`
            ctx.lineWidth = 0.7
            ctx.stroke()
          }
        }

        ctx.beginPath()
        ctx.arc(px, py, p.radius, 0, Math.PI * 2)
        ctx.fillStyle = p.color
        ctx.globalAlpha = p.alpha
        ctx.fill()
        ctx.globalAlpha = 1
      }

      if (!isStatic) {
        frameCount += 1
        if (frameCount % 12 === 0) {
          canvas.dataset.bgFrame = String(frameCount)
        }
      }
    }

    if (paused || reducedMotion || systemReduced) {
      draw(0)
    } else {
      let tabHidden = typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false

      const tick = (t: number) => {
        if (!isVisible || tabHidden) {
          frameId = 0
          return
        }
        draw(t)
        frameId = window.requestAnimationFrame(tick)
      }

      const startLoop = () => {
        if (!frameId && isVisible && !tabHidden && !paused && !reducedMotion && !systemReduced) {
          frameId = window.requestAnimationFrame(tick)
        }
      }

      const stopLoop = () => {
        if (frameId) {
          window.cancelAnimationFrame(frameId)
          frameId = 0
        }
      }

      const onVisibilityChange = () => {
        tabHidden = document.visibilityState === 'hidden'
        if (tabHidden) {
          stopLoop()
        } else {
          startLoop()
        }
      }

      const observer =
        typeof IntersectionObserver !== 'undefined'
          ? new IntersectionObserver(
              (entries) => {
                for (const entry of entries) {
                  isVisible = entry.isIntersecting
                  if (isVisible) startLoop()
                  else stopLoop()
                }
              },
              { rootMargin: '120px 0px', threshold: 0.01 },
            )
          : null

      document.addEventListener('visibilitychange', onVisibilityChange)
      observer?.observe(canvas)
      startLoop()

      return () => {
        observer?.disconnect()
        document.removeEventListener('visibilitychange', onVisibilityChange)
        window.removeEventListener('resize', resize)
        window.removeEventListener('pointermove', onPointerMove)
        window.removeEventListener('pointerleave', onPointerLeave)
        window.removeEventListener('scroll', onScroll)
        mq?.removeEventListener?.('change', onMediaChange)
        if (frameId) window.cancelAnimationFrame(frameId)
      }
    }

    return () => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('scroll', onScroll)
      mq?.removeEventListener?.('change', onMediaChange)
      if (frameId) window.cancelAnimationFrame(frameId)
    }
  }, [paused, reducedMotion])

  return <canvas ref={canvasRef} className="hero-neural-canvas" data-bg-frame="0" aria-hidden="true" />
}
