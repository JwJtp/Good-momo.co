/* eslint-disable */
// Momo Avalanche — GOOD MOMO CO. take on Originkit's Marble Avalanche

"use client"

import { useEffect, useRef } from "react"
import type { CSSProperties } from "react"

/**
 * MomoAvalanche: the frame fills with GOOD MOMO CO. food instead of glass marbles.
 * Pleated momos in five millet doughs, chillies, lime wheels, mint leaves, dip cups
 * and tomatoes pour in, pile against the edges, roll away from the pointer, and
 * jump when you press — the press sends a wave through the pile from where you tapped.
 *
 * Same contract as the marble original (pour, pile, pointer push, press burst,
 * sleep when settled, rest off-screen), but drawn with Canvas 2D so it runs on
 * every device without WebGPU — important on a cashier's tablet.
 *
 * - Sprites are painted once per kind and size into offscreen canvases.
 * - Physics: circle bodies, a uniform hash grid, a few relaxation passes per step
 *   at 120 Hz, rolling spin from contact, and sleep once the pile is still.
 * - The loop stops entirely when everything sleeps and nothing is pointing.
 */

export type FoodKind = "momo" | "chilli" | "lime" | "mint" | "dip" | "tomato" | "cooler"

export interface MomoAvalancheProps {
    /** Colour of the paper behind the pile. Transparent lets the parent show. */
    background?: string
    /** How many marbles' worth of height the frame has; sets the size of each item. */
    rows?: number
    /** Share of the frame the pile fills, 0..1. */
    fill?: number
    /** Which foods pour in, weighted by repetition. */
    mix?: FoodKind[]
    /** Seconds before the pour starts. */
    delay?: number
    /** Push strength of the pointer, 0..10. */
    push?: number
    /** Press bursts the pile upward. */
    burst?: boolean
    /** Gravity, 0..10. */
    gravity?: number
    className?: string
    style?: CSSProperties
}

const DOUGHS = ["#EBD3A3", "#9C6B57", "#F3E8D2", "#BFB393", "#DEC89C"]
const DEFAULT_MIX: FoodKind[] = ["momo", "momo", "momo", "momo", "momo", "momo", "chilli", "lime", "mint", "dip", "tomato", "cooler"]

/* ------------------------------------------------------------ sprites */

function paintMomo(ctx: CanvasRenderingContext2D, r: number, dough: string) {
    // a pleated dumpling seen from the side, sitting in a circle of radius r
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.1)
    g.addColorStop(0, "#fffaf0")
    g.addColorStop(0.45, dough)
    g.addColorStop(1, shade(dough, -0.22))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(-r * 0.95, r * 0.45)
    ctx.bezierCurveTo(-r * 1.05, -r * 0.35, -r * 0.45, -r * 0.92, 0, -r * 0.95)
    ctx.bezierCurveTo(r * 0.45, -r * 0.92, r * 1.05, -r * 0.35, r * 0.95, r * 0.45)
    ctx.bezierCurveTo(r * 0.6, r * 0.82, -r * 0.6, r * 0.82, -r * 0.95, r * 0.45)
    ctx.fill()
    ctx.strokeStyle = shade(dough, -0.35)
    ctx.globalAlpha = 0.55
    ctx.lineWidth = Math.max(1, r * 0.07)
    ctx.lineCap = "round"
    for (const t of [-0.62, -0.3, 0, 0.3, 0.62]) {
        ctx.beginPath()
        ctx.moveTo(0, -r * 0.9)
        ctx.quadraticCurveTo(t * r * 0.5, -r * 0.2, t * r * 1.05, r * 0.35)
        ctx.stroke()
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = dough
    ctx.beginPath()
    ctx.arc(0, -r * 0.88, r * 0.16, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "rgba(255,255,255,.45)"
    ctx.beginPath()
    ctx.ellipse(-r * 0.42, -r * 0.3, r * 0.2, r * 0.09, -0.6, 0, Math.PI * 2)
    ctx.fill()
}

function paintChilli(ctx: CanvasRenderingContext2D, r: number) {
    ctx.rotate(-0.5)
    const g = ctx.createLinearGradient(0, -r * 0.4, 0, r * 0.4)
    g.addColorStop(0, "#ff5a3c")
    g.addColorStop(1, "#b3180c")
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(-r * 0.8, -r * 0.05)
    ctx.bezierCurveTo(-r * 0.6, -r * 0.42, r * 0.5, -r * 0.35, r * 0.98, r * 0.3)
    ctx.bezierCurveTo(r * 0.4, r * 0.1, -r * 0.5, r * 0.38, -r * 0.8, -r * 0.05)
    ctx.fill()
    ctx.fillStyle = "#2f7d32"
    ctx.beginPath()
    ctx.ellipse(-r * 0.82, -r * 0.08, r * 0.16, r * 0.2, 0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = "#2f7d32"
    ctx.lineWidth = r * 0.09
    ctx.beginPath()
    ctx.moveTo(-r * 0.9, -r * 0.12)
    ctx.quadraticCurveTo(-r * 1.0, -r * 0.45, -r * 0.8, -r * 0.6)
    ctx.stroke()
    ctx.fillStyle = "rgba(255,255,255,.4)"
    ctx.beginPath()
    ctx.ellipse(-r * 0.1, -r * 0.16, r * 0.4, r * 0.05, 0.08, 0, Math.PI * 2)
    ctx.fill()
}

function paintLime(ctx: CanvasRenderingContext2D, r: number) {
    ctx.fillStyle = "#5c9c2c"
    circle(ctx, 0, 0, r * 0.95)
    ctx.fillStyle = "#f3f7d8"
    circle(ctx, 0, 0, r * 0.84)
    ctx.fillStyle = "#c8e267"
    for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * Math.PI * 2 + 0.06
        const a1 = ((i + 1) / 8) * Math.PI * 2 - 0.06
        ctx.beginPath()
        ctx.moveTo(Math.cos((a0 + a1) / 2) * r * 0.1, Math.sin((a0 + a1) / 2) * r * 0.1)
        ctx.arc(0, 0, r * 0.76, a0, a1)
        ctx.closePath()
        ctx.fill()
    }
    ctx.fillStyle = "rgba(255,255,255,.5)"
    circle(ctx, 0, 0, r * 0.1)
}

function paintMint(ctx: CanvasRenderingContext2D, r: number) {
    ctx.rotate(0.7)
    const g = ctx.createLinearGradient(-r, 0, r, 0)
    g.addColorStop(0, "#2f8a45")
    g.addColorStop(1, "#5fc46d")
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(-r * 0.95, 0)
    ctx.quadraticCurveTo(0, -r * 0.95, r * 0.95, 0)
    ctx.quadraticCurveTo(0, r * 0.95, -r * 0.95, 0)
    ctx.fill()
    ctx.strokeStyle = "rgba(230,255,230,.7)"
    ctx.lineWidth = r * 0.06
    ctx.beginPath()
    ctx.moveTo(-r * 0.9, 0)
    ctx.lineTo(r * 0.8, 0)
    for (const t of [-0.45, -0.05, 0.35]) {
        ctx.moveTo(t * r, 0)
        ctx.lineTo(t * r + r * 0.3, -r * 0.35)
        ctx.moveTo(t * r, 0)
        ctx.lineTo(t * r + r * 0.3, r * 0.35)
    }
    ctx.stroke()
}

function paintDip(ctx: CanvasRenderingContext2D, r: number, sauce: string) {
    ctx.fillStyle = "#fffaf0"
    ctx.beginPath()
    ctx.moveTo(-r * 0.85, -r * 0.25)
    ctx.lineTo(r * 0.85, -r * 0.25)
    ctx.lineTo(r * 0.68, r * 0.78)
    ctx.quadraticCurveTo(0, r * 0.95, -r * 0.68, r * 0.78)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = "rgba(13,42,28,.15)"
    ctx.lineWidth = r * 0.05
    ctx.stroke()
    ctx.fillStyle = "#ffffff"
    ctx.beginPath()
    ctx.ellipse(0, -r * 0.25, r * 0.88, r * 0.3, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = sauce
    ctx.beginPath()
    ctx.ellipse(0, -r * 0.24, r * 0.74, r * 0.22, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "rgba(255,255,255,.4)"
    ctx.beginPath()
    ctx.ellipse(-r * 0.25, -r * 0.3, r * 0.25, r * 0.05, 0, 0, Math.PI * 2)
    ctx.fill()
}

function paintTomato(ctx: CanvasRenderingContext2D, r: number) {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r)
    g.addColorStop(0, "#ff8a6b")
    g.addColorStop(0.5, "#e8361f")
    g.addColorStop(1, "#a51b0d")
    ctx.fillStyle = g
    circle(ctx, 0, r * 0.05, r * 0.92)
    ctx.fillStyle = "#2f7d32"
    for (let i = 0; i < 5; i++) {
        ctx.save()
        ctx.translate(0, -r * 0.7)
        ctx.rotate((i / 5) * Math.PI * 2)
        ctx.beginPath()
        ctx.ellipse(0, -r * 0.16, r * 0.07, r * 0.2, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
    }
    ctx.fillStyle = "rgba(255,255,255,.55)"
    ctx.beginPath()
    ctx.ellipse(-r * 0.38, -r * 0.2, r * 0.18, r * 0.09, -0.7, 0, Math.PI * 2)
    ctx.fill()
}

function paintCooler(ctx: CanvasRenderingContext2D, r: number, juice: string) {
    ctx.fillStyle = "rgba(255,255,255,.7)"
    ctx.strokeStyle = "rgba(13,42,28,.18)"
    ctx.lineWidth = r * 0.05
    ctx.beginPath()
    ctx.moveTo(-r * 0.62, -r * 0.9)
    ctx.lineTo(r * 0.62, -r * 0.9)
    ctx.lineTo(r * 0.5, r * 0.9)
    ctx.lineTo(-r * 0.5, r * 0.9)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = juice
    ctx.beginPath()
    ctx.moveTo(-r * 0.56, -r * 0.45)
    ctx.lineTo(r * 0.56, -r * 0.45)
    ctx.lineTo(r * 0.47, r * 0.84)
    ctx.lineTo(-r * 0.47, r * 0.84)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = "#f2711c"
    ctx.lineWidth = r * 0.1
    ctx.lineCap = "round"
    ctx.beginPath()
    ctx.moveTo(r * 0.15, -r * 0.3)
    ctx.lineTo(r * 0.45, -r * 1.05)
    ctx.stroke()
    ctx.fillStyle = "rgba(255,255,255,.6)"
    circle(ctx, -r * 0.15, r * 0.1, r * 0.07)
    circle(ctx, r * 0.1, r * 0.4, r * 0.05)
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
}

function shade(hex: string, k: number) {
    const n = parseInt(hex.slice(1), 16)
    const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (k < 0 ? c * k : (255 - c) * k))))
    return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`
}

type Sprite = { canvas: HTMLCanvasElement; r: number }

function makeSprite(kind: FoodKind, variant: number, r: number, dpr: number): Sprite {
    const pad = 1.25
    const size = Math.ceil(r * 2 * pad * dpr)
    const c = document.createElement("canvas")
    c.width = c.height = size
    const ctx = c.getContext("2d")!
    ctx.translate(size / 2, size / 2)
    ctx.scale(dpr, dpr)
    // soft contact shadow
    ctx.save()
    ctx.fillStyle = "rgba(13,42,28,.16)"
    ctx.filter = `blur(${Math.max(1, r * 0.12)}px)`
    ctx.beginPath()
    ctx.ellipse(r * 0.08, r * 0.62, r * 0.8, r * 0.22, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    ctx.save()
    if (kind === "momo") paintMomo(ctx, r, DOUGHS[variant % DOUGHS.length])
    else if (kind === "chilli") paintChilli(ctx, r)
    else if (kind === "lime") paintLime(ctx, r)
    else if (kind === "mint") paintMint(ctx, r * 0.9)
    else if (kind === "dip") paintDip(ctx, r, ["#d6331f", "#ef5b2a", "#b97a3a"][variant % 3])
    else if (kind === "tomato") paintTomato(ctx, r * 0.92)
    else paintCooler(ctx, r, ["#bfe8c4", "#e9d24a", "#7fbf55", "#d8f0a8"][variant % 4])
    ctx.restore()
    return { canvas: c, r }
}

/* ------------------------------------------------------------ component */

interface Body {
    x: number
    y: number
    vx: number
    vy: number
    r: number
    a: number
    w: number
    sprite: number
    sleep: number
    born: number
}

export default function MomoAvalanche({
    background = "transparent",
    rows = 7,
    fill = 0.5,
    mix = DEFAULT_MIX,
    delay = 0.2,
    push = 5,
    burst = true,
    gravity = 5,
    className,
    style,
}: MomoAvalancheProps) {
    const hostRef = useRef<HTMLDivElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const live = useRef({ rows, fill, mix, delay, push, burst, gravity })
    live.current = { rows, fill, mix, delay, push, burst, gravity }

    useEffect(() => {
        const host = hostRef.current!
        const canvas = canvasRef.current!
        const ctx = canvas.getContext("2d")
        if (!ctx) return
        let W = 1, H = 1, dpr = 1
        let bodies: Body[] = []
        let sprites: Sprite[] = []
        let spriteOf: { kind: FoodKind; variant: number; scale: number }[] = []
        let queue = 0
        let spawnClock = 0
        let raf = 0
        let running = false
        let visible = true
        let clock = 0
        let last = 0
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        const ptr = { x: -1e4, y: -1e4, vx: 0, vy: 0, on: false, t: 0 }

        function build() {
            const rect = host.getBoundingClientRect()
            W = Math.max(1, rect.width)
            H = Math.max(1, rect.height)
            dpr = Math.min(window.devicePixelRatio || 1, 2)
            canvas.width = Math.round(W * dpr)
            canvas.height = Math.round(H * dpr)
            const p = live.current
            const base = H / Math.max(2, p.rows) / 2
            sprites = []
            spriteOf = []
            const kinds = Array.from(new Set(p.mix))
            for (const kind of kinds) {
                const variants = kind === "momo" ? 5 : kind === "dip" ? 3 : kind === "cooler" ? 4 : 1
                for (let v = 0; v < variants; v++)
                    for (const scale of [0.8, 1, 1.25]) {
                        const sr = base * scale * (kind === "mint" || kind === "chilli" ? 0.85 : 1)
                        sprites.push(makeSprite(kind, v, sr, dpr))
                        spriteOf.push({ kind, variant: v, scale })
                    }
            }
            const area = W * H * p.fill
            const each = Math.PI * base * base * 1.05
            const want = Math.min(260, Math.max(8, Math.round((area / each) * 0.9)))
            // keep the pile when only the size changed a little
            bodies = bodies.filter((b) => b.x < W + 50)
            queue = Math.max(0, want - bodies.length)
            bodies = bodies.slice(0, want)
            for (const b of bodies) b.sleep = 0
            spawnClock = -p.delay
        }

        function spawn() {
            const p = live.current
            const pick = p.mix[Math.floor(Math.random() * p.mix.length)]
            const candidates = spriteOf.map((s, i) => (s.kind === pick ? i : -1)).filter((i) => i >= 0)
            const weighted = candidates.filter((i) => spriteOf[i].scale === 1 || Math.random() < 0.45)
            const idx = (weighted.length ? weighted : candidates)[Math.floor(Math.random() * (weighted.length || candidates.length))]
            const r = sprites[idx].r * 0.92
            // two soft pour humps, like the marble original's profile
            const hump = Math.random() < 0.55 ? 0.28 : 0.7
            const x = Math.min(W - r, Math.max(r, (hump + (Math.random() - 0.5) * 0.36) * W))
            bodies.push({ x, y: -r - Math.random() * 40, vx: (Math.random() - 0.5) * 60, vy: 80 + Math.random() * 120, r, a: Math.random() * 6.28, w: (Math.random() - 0.5) * 6, sprite: idx, sleep: 0, born: clock })
        }

        function step(h: number) {
            const p = live.current
            const g = (p.gravity / 5) * 1500
            // pointer field
            const reach = Math.max(40, H / p.rows) * 1.6
            const pushK = (p.push / 5) * 2600
            for (const b of bodies) {
                if (b.sleep > 0.6 && !ptr.on) continue
                b.vy += g * h
                if (ptr.on) {
                    const dx = b.x - ptr.x, dy = b.y - ptr.y
                    const d2 = dx * dx + dy * dy
                    const R = reach + b.r
                    if (d2 < R * R) {
                        const d = Math.sqrt(d2) || 1
                        const f = (1 - d / R) * pushK
                        b.vx += (dx / d) * f * h + ptr.vx * 0.04 * (1 - d / R)
                        b.vy += (dy / d) * f * h + ptr.vy * 0.04 * (1 - d / R)
                        b.sleep = 0
                    }
                }
                b.vx *= 1 - 0.6 * h
                b.vy *= 1 - 0.15 * h
                b.x += b.vx * h
                b.y += b.vy * h
                b.a += b.w * h
                b.w *= 1 - 1.2 * h
            }
            // grid
            const cell = Math.max(8, (H / p.rows) * 1.3)
            const cols = Math.ceil(W / cell) + 1
            const grid = new Map<number, number[]>()
            bodies.forEach((b, i) => {
                const k = Math.floor(b.x / cell) + Math.floor((b.y + 400) / cell) * cols
                const l = grid.get(k)
                l ? l.push(i) : grid.set(k, [i])
            })
            for (let it = 0; it < 3; it++) {
                for (let i = 0; i < bodies.length; i++) {
                    const a = bodies[i]
                    const cx = Math.floor(a.x / cell), cy = Math.floor((a.y + 400) / cell)
                    for (let ox = -1; ox <= 1; ox++)
                        for (let oy = -1; oy <= 1; oy++) {
                            const l = grid.get(cx + ox + (cy + oy) * cols)
                            if (!l) continue
                            for (const j of l) {
                                if (j <= i) continue
                                const b = bodies[j]
                                const dx = b.x - a.x, dy = b.y - a.y
                                const rr = a.r + b.r
                                const d2 = dx * dx + dy * dy
                                if (d2 >= rr * rr || d2 === 0) continue
                                const d = Math.sqrt(d2)
                                const nx = dx / d, ny = dy / d
                                const pen = (rr - d) * 0.5
                                a.x -= nx * pen; a.y -= ny * pen
                                b.x += nx * pen; b.y += ny * pen
                                const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
                                if (rv < 0) {
                                    const j2 = -rv * 0.62
                                    a.vx -= nx * j2; a.vy -= ny * j2
                                    b.vx += nx * j2; b.vy += ny * j2
                                    // tangential slip turns into spin
                                    const tv = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx
                                    a.w += tv / a.r * 0.08
                                    b.w -= tv / b.r * 0.08
                                }
                                if (Math.abs(rv) > 30) { a.sleep = 0; b.sleep = 0 }
                            }
                        }
                }
                for (const b of bodies) {
                    if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.4 }
                    if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.4 }
                    if (b.y > H - b.r) {
                        b.y = H - b.r
                        if (b.vy > 0) b.vy = -b.vy * 0.28
                        b.vx *= 0.96
                        b.w = b.w * 0.8 + (b.vx / b.r) * 0.2
                    }
                }
            }
            for (const b of bodies) {
                const sp = Math.abs(b.vx) + Math.abs(b.vy)
                b.sleep = sp < 14 ? b.sleep + h : 0
                if (b.sleep > 0.6) { b.vx = 0; b.vy = 0; b.w *= 0.5 }
            }
        }

        function draw() {
            ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx!.clearRect(0, 0, W, H)
            for (const b of bodies) {
                const s = sprites[b.sprite]
                if (!s) continue
                const fade = Math.min(1, (clock - b.born) * 4)
                ctx!.globalAlpha = fade
                const size = s.canvas.width / dpr
                ctx!.save()
                ctx!.translate(b.x, b.y)
                ctx!.rotate(b.a)
                ctx!.drawImage(s.canvas, -size / 2, -size / 2, size, size)
                ctx!.restore()
            }
            ctx!.globalAlpha = 1
        }

        function frame(now: number) {
            raf = 0
            if (!visible) { running = false; return }
            const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60)
            last = now
            clock += dt
            spawnClock += dt
            if (queue > 0 && spawnClock > 0) {
                const n = Math.min(queue, Math.max(1, Math.round(dt * 60)))
                for (let i = 0; i < n; i++) spawn()
                queue -= n
            }
            if (!reduce) {
                const sub = Math.max(1, Math.round(dt * 120))
                for (let i = 0; i < sub; i++) step(dt / sub)
            } else {
                for (let i = 0; i < 8; i++) step(1 / 60)
            }
            if (ptr.on && now - ptr.t > 120) { ptr.vx *= 0.5; ptr.vy *= 0.5 }
            draw()
            const awake = queue > 0 || bodies.some((b) => b.sleep < 0.6)
            if (awake || ptr.on) raf = requestAnimationFrame(frame)
            else { running = false; last = 0 }
        }

        function wake() {
            if (running || !visible) return
            running = true
            last = 0
            raf = requestAnimationFrame(frame)
        }

        const toLocal = (e: PointerEvent) => {
            const r = host.getBoundingClientRect()
            return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }
        }
        const onMove = (e: PointerEvent) => {
            const q = toLocal(e)
            const t = performance.now()
            const dt = Math.max(8, t - ptr.t) / 1000
            if (ptr.on) { ptr.vx = (q.x - ptr.x) / dt; ptr.vy = (q.y - ptr.y) / dt }
            ptr.x = q.x; ptr.y = q.y; ptr.t = t; ptr.on = true
            wake()
        }
        const onLeave = () => { ptr.on = false; ptr.x = ptr.y = -1e4 }
        const onDown = (e: PointerEvent) => {
            if (!live.current.burst) return
            const q = toLocal(e)
            // a wave through the pile from the press, nearer items first and higher
            for (const b of bodies) {
                const dx = b.x - q.x, dy = b.y - q.y
                const d = Math.hypot(dx, dy)
                const k = Math.max(0, 1 - d / (Math.max(W, H) * 0.7))
                if (k <= 0) continue
                b.vy -= 900 * k + Math.random() * 200 * k
                b.vx += (dx / (d || 1)) * 380 * k
                b.w += (Math.random() - 0.5) * 18 * k
                b.sleep = 0
            }
            wake()
        }

        const ro = new ResizeObserver(() => { build(); wake() })
        ro.observe(host)
        const io = new IntersectionObserver((en) => {
            visible = en[en.length - 1].isIntersecting
            if (visible) wake()
        })
        io.observe(host)
        host.addEventListener("pointermove", onMove)
        host.addEventListener("pointerleave", onLeave)
        host.addEventListener("pointerdown", onDown)
        build()
        wake()
        return () => {
            cancelAnimationFrame(raf)
            ro.disconnect()
            io.disconnect()
            host.removeEventListener("pointermove", onMove)
            host.removeEventListener("pointerleave", onLeave)
            host.removeEventListener("pointerdown", onDown)
        }
    }, [])

    return (
        <div
            ref={hostRef}
            className={className}
            style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background, touchAction: "pan-y", ...style }}
        >
            <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />
        </div>
    )
}
