'use client'
import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'

const LiquidGlassCluster = dynamic(() => import('./originkit/LiquidGlassCluster'), { ssr: false })
const ClayRobot = dynamic(() => import('./originkit/ClayRobot'), { ssr: false })
const MomoAvalanche = dynamic(() => import('./originkit/MomoAvalanche'), { ssr: false })

/** A momo silhouette whose ALPHA becomes the glass body. Pleats are carved as grooves. */
function momoSilhouette(): string {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const x = c.getContext('2d')!
  x.translate(256, 290)
  const r = 210
  x.fillStyle = '#000'
  x.beginPath()
  x.moveTo(-r * 0.95, r * 0.45)
  x.bezierCurveTo(-r * 1.05, -r * 0.35, -r * 0.45, -r * 0.92, 0, -r * 0.95)
  x.bezierCurveTo(r * 0.45, -r * 0.92, r * 1.05, -r * 0.35, r * 0.95, r * 0.45)
  x.bezierCurveTo(r * 0.6, r * 0.82, -r * 0.6, r * 0.82, -r * 0.95, r * 0.45)
  x.fill()
  x.beginPath()
  x.arc(0, -r * 0.92, r * 0.17, 0, Math.PI * 2)
  x.fill()
  x.globalCompositeOperation = 'destination-out'
  x.lineWidth = 9
  x.lineCap = 'round'
  for (const t of [-0.62, -0.3, 0.3, 0.62]) {
    x.beginPath()
    x.moveTo(t * 30, -r * 0.7)
    x.quadraticCurveTo(t * r * 0.5, -r * 0.15, t * r * 1.0, r * 0.3)
    x.stroke()
  }
  return c.toDataURL('image/png')
}

/** Login hero: a slowly turning glass momo refracting "GOOD MOMO CO." */
export function GlassMomoHero({ className = '' }: { className?: string }) {
  const [logo, setLogo] = useState<string>()
  useEffect(() => setLogo(momoSilhouette()), [])
  return (
    <div className={className}>
      {logo && (
        <LiquidGlassCluster
          background="#0d2a1c"
          shape="Logo"
          logo={logo}
          depth={60}
          size={46}
          speed={22}
          direction="Clockwise"
          backdrop={{ type: 'Text', text: 'GOOD\nMOMO CO.', textColor: '#ffb07a', font: { fontFamily: 'Fraunces, Georgia, serif', fontSize: 132, fontWeight: 800, lineHeight: 0.98, letterSpacing: -2 } }}
          glass={{ tint: '#fff4ea', chromatic: 40, frost: 18 }}
          orient={{ angleX: 8, angleY: 0, angleZ: 0, offsetX: 0, offsetY: 4 }}
        />
      )}
    </div>
  )
}

const PITCH = [
  { k: 'WELCOME', t: 'Welcome to GOOD MOMO CO. POS', s: 'Your restaurant, run like a business.' },
  { k: 'BILL FASTER', t: 'Bill in 3 taps. Serve more tables.', s: 'Faster counters = more covers per hour.' },
  { k: 'PROTECT MARGIN', t: 'Every plate costed. Every gram tracked.', s: 'Recipe costing keeps food cost in check.' },
  { k: 'GROW REVENUE', t: 'Repeat guests spend more.', s: 'Loyalty points bring them back.' },
  { k: 'DECIDE SMARTER', t: 'Know your best-sellers by noon.', s: 'Live reports & AI insights, no guesswork.' },
]

/** Dashboard welcome: the clay robot holds a signboard that rotates business messages. */
export function RobotWelcome({ name, height = 320 }: { name: string; height?: number }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % PITCH.length), 4200)
    return () => clearInterval(t)
  }, [])
  const m = i === 0 ? { ...PITCH[0], t: `Welcome back, ${name.split(' ')[0]}!`, s: 'Let’s make today our best sales day.' } : PITCH[i]
  return (
    <ClayRobot
      style={{ height, aspectRatio: 'auto' }}
      label="GOOD MOMO CO. robot holding a welcome sign"
      background={{ top: '#d9ead9', bottom: '#fbf3e6', shadow: '#1c4d36', shadowDepth: 30 }}
      colors={{ clay: '#FFE3C2', visor: '#143a28', eyes: '#FF9A4D' }}
      scale={88}
      placement={{ x: -10, y: 4, angle: 0, tilt: 0 }}
      walk={false}
      response={{ track: 'page', headTurn: 6, eyeTravel: 6, followSpeed: 6, hop: 5 }}
      banner={
        <div
          key={i}
          className="sign-in"
          style={{
            width: '100%',
            minHeight: 'calc(var(--u) * 2.3)',
            borderRadius: 'calc(var(--u) * 0.28)',
            background: 'linear-gradient(160deg,#143a28,#0d2a1c)',
            border: 'calc(var(--u) * 0.07) solid #f2711c',
            boxShadow: '0 calc(var(--u)*0.25) calc(var(--u)*0.6) rgba(13,42,28,.35)',
            padding: 'calc(var(--u) * 0.22) calc(var(--u) * 0.3)',
            color: '#fff4ea',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 'calc(var(--u) * 0.08)',
          }}
        >
          <span style={{ fontSize: 'calc(var(--u) * 0.24)', letterSpacing: '.18em', fontWeight: 800, color: '#ffb07a' }}>{m.k}</span>
          <span style={{ fontFamily: 'Fraunces, Georgia, serif', fontSize: 'calc(var(--u) * 0.44)', fontWeight: 700, lineHeight: 1.1 }}>{m.t}</span>
          <span style={{ fontSize: 'calc(var(--u) * 0.25)', opacity: 0.8, lineHeight: 1.25 }}>{m.s}</span>
        </div>
      }
    />
  )
}

/** Momos, dips, chillies and coolers that pour in and pile up. */
export function FoodRain(props: { className?: string; rows?: number; fill?: number; background?: string; delay?: number }) {
  return <MomoAvalanche rows={props.rows ?? 7} fill={props.fill ?? 0.45} background={props.background ?? 'transparent'} delay={props.delay ?? 0.15} className={props.className} />
}
