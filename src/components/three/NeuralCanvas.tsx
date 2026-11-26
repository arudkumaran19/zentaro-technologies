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
    let width = 0
    let height = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const palette = ['#3457D5', '#7B9BFF', '#D8DCE5', '#B89B72']

    const nodes: NetworkNode[] = []
    const clusters = [
      { rx: 0.72, ry: 0.28 },
      { rx: 0.86, ry: 0.54 },
      { rx: 0.62, ry: 0.72 },
      { rx: 0.28, ry: 0.22 },
      { rx: 0.16, ry: 0.76 },
    ]

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      width = Math.max(320, rect.width)
      height = Math.max(320, rect.height)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      if (nodes.length === 0) {
        const count = width < 768 ? 36 : 64
        for (let i = 0; i < count; i++) {
          const anchor = clusters[i % clusters.length]
          nodes.push({
            x: anchor.rx * width + (Math.random() - 0.5) * width * 0.6,
            y: anchor.ry * height + (Math.random() - 0.5) * height * 0.6,
            vx: (Math.random() - 0.5) * 0.22,
            vy: (Math.random() - 0.5) * 0.22,
            radius: 1 + Math.random() * 1.4,
            alpha: 0.25 + Math.random() * 0.45,
            color: palette[i % palette.length],
            phase: Math.random() * Math.PI * 2,
          })
        }
      }
    }

    resize()
    window.addEventListener('resize', resize)

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height)

      // Subtle Cobalt & Champagne architectural depth wash
      const wash = ctx.createRadialGradient(width * 0.72, height * 0.46, 30, width * 0.6, height * 0.5, width * 0.8)
      wash.addColorStop(0, 'rgba(52, 87, 213, 0.17)')
      wash.addColorStop(0.5, 'rgba(184, 155, 114, 0.05)')
      wash.addColorStop(1, 'rgba(25, 27, 32, 0)')
      ctx.fillStyle = wash
      ctx.fillRect(0, 0, width, height)

      ctx.save()
      for (let i = 0; i < 10; i++) {
        const p = i / 9
        const drift = reducedMotion ? 0 : Math.sin(time * 0.00035 + i * 0.8) * 18
        ctx.beginPath()
        ctx.moveTo(-40, height * (0.18 + p * 0.76))
        ctx.bezierCurveTo(
          width * 0.35,
          height * (0.08 + p * 0.7) + drift,
          width * 0.65,
          height * (0.86 - p * 0.52) - drift,
          width + 50,
          height * (0.2 + p * 0.62),
        )
        ctx.strokeStyle =
          i % 3 === 0
            ? 'rgba(184, 155, 114, 0.13)'
            : i % 2 === 0
              ? 'rgba(123, 155, 255, 0.16)'
              : 'rgba(216, 220, 229, 0.08)'
        ctx.lineWidth = i % 3 === 0 ? 1.15 : 0.75
        ctx.stroke()
      }
      ctx.restore()

      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i]
        if (!paused && !reducedMotion) {
          p.phase += 0.006
          p.x += p.vx + Math.cos(p.phase) * 0.1
          p.y += p.vy + Math.sin(p.phase) * 0.1
          if (p.x < -25) p.x = width + 25
          if (p.x > width + 25) p.x = -25
          if (p.y < -25) p.y = height + 25
          if (p.y > height + 25) p.y = -25
        }

        for (let j = i + 1; j < nodes.length; j++) {
          const q = nodes[j]
          const dx = p.x - q.x
          const dy = p.y - q.y
          const distSq = dx * dx + dy * dy
          const limit = 136
          if (distSq < limit * limit) {
            const strength = 1 - Math.sqrt(distSq) / limit
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(q.x, q.y)
            ctx.strokeStyle = `rgba(216, 220, 229, ${strength * 0.15})`
            ctx.lineWidth = 0.75
            ctx.stroke()
          }
        }

        ctx.beginPath()
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2)
        ctx.fillStyle = p.color
        ctx.globalAlpha = p.alpha
        ctx.fill()
        ctx.globalAlpha = 1
      }
    }

    if (paused || reducedMotion) {
      draw(0)
    } else {
      const tick = (t: number) => {
        draw(t)
        frameId = window.requestAnimationFrame(tick)
      }
      frameId = window.requestAnimationFrame(tick)
    }

    return () => {
      window.removeEventListener('resize', resize)
      if (frameId) window.cancelAnimationFrame(frameId)
    }
  }, [paused, reducedMotion])

  return <canvas ref={canvasRef} className="hero-neural-canvas" aria-hidden="true" />
}
