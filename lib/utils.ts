import type { CartLine, Ingredient, Order, Product } from './types'

export const uid = (p = '') => p + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)

export const inr = (n: number, dec = false) =>
  (n < 0 ? '−₹' : '₹') + Math.abs(n || 0).toLocaleString('en-IN', { maximumFractionDigits: dec ? 2 : 0, minimumFractionDigits: dec ? 2 : 0 })

export const round2 = (n: number) => Math.round(n * 100) / 100

export const dayKey = (d: string | Date) => {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

export const isToday = (d: string) => dayKey(d) === dayKey(new Date())

export const fmtTime = (d: string) => new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
export const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
export const fmtDateTime = (d: string) => `${fmtDate(d)}, ${fmtTime(d)}`

export const minsAgo = (d: string) => Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 60000))

export function isLive(p: Product, now = new Date()) {
  if (p.status !== 'published') return false
  if (p.publishAt && new Date(p.publishAt) > now) return false
  return true
}

export function recipeCost(p: Product, ingredients: Ingredient[]) {
  const map = new Map(ingredients.map((i) => [i.id, i]))
  return round2(p.recipe.reduce((s, r) => s + (map.get(r.ingredientId)?.costPerUnit || 0) * r.qty, 0))
}

export function lineCost(line: CartLine, products: Product[], ingredients: Ingredient[]) {
  const p = products.find((x) => x.id === line.productId)
  let c = p ? recipeCost(p, ingredients) : 0
  for (const a of line.addons) {
    const ap = products.find((x) => x.id === a.id)
    if (ap) c += recipeCost(ap, ingredients)
  }
  return c * line.qty
}

export interface Totals {
  subtotal: number
  discount: number
  taxable: number
  tax: number
  roundOff: number
  total: number
}

export function calcTotals(lines: CartLine[], disc: { type: 'pct' | 'flat'; value: number }, taxRate: number): Totals {
  const subtotal = round2(lines.reduce((s, l) => s + l.price * l.qty, 0))
  let discount = disc.type === 'pct' ? (subtotal * Math.min(100, Math.max(0, disc.value))) / 100 : Math.min(subtotal, Math.max(0, disc.value))
  discount = round2(discount)
  const taxable = round2(subtotal - discount)
  const tax = round2((taxable * taxRate) / 100)
  const raw = taxable + tax
  const total = Math.round(raw)
  return { subtotal, discount, taxable, tax, roundOff: round2(total - raw), total }
}

/** How much of each ingredient an order needs. */
export function needsFor(lines: CartLine[], products: Product[]) {
  const need = new Map<string, number>()
  const add = (pid: string, qty: number) => {
    const p = products.find((x) => x.id === pid)
    if (!p) return
    for (const r of p.recipe) need.set(r.ingredientId, (need.get(r.ingredientId) || 0) + r.qty * qty)
  }
  for (const l of lines) {
    add(l.productId, l.qty)
    for (const a of l.addons) add(a.id, l.qty)
  }
  return need
}

export const orderTypeLabel: Record<string, string> = {
  dinein: 'Dine-in',
  takeaway: 'Takeaway',
  delivery: 'Delivery',
  qr: 'QR Order',
  online: 'Online',
}

export const statusTone: Record<string, string> = {
  new: 'bg-sky-100 text-sky-800',
  accepted: 'bg-indigo-100 text-indigo-800',
  preparing: 'bg-amber-100 text-amber-800',
  ready: 'bg-emerald-100 text-emerald-800',
  completed: 'bg-forest-100 text-forest-800',
  cancelled: 'bg-rose-100 text-rose-700',
}

export function downloadText(name: string, text: string, type = 'text/plain') {
  const blob = new Blob([text], { type })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export function parseCSV(text: string): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  const clean = rows.filter((r) => r.some((x) => x.trim()))
  if (!clean.length) return []
  const head = clean[0].map((h) => h.trim().toLowerCase())
  return clean.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])))
}

/** Shrink an uploaded photo so it fits comfortably in local storage. */
export function resizeImage(file: File, max = 520): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k)
      c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = reject
    img.src = url
  })
}

export function beep() {
  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext
    const ctx = new Ctx()
    ;[880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = f
      o.connect(g)
      g.connect(ctx.destination)
      const t = ctx.currentTime + i * 0.16
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.2, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
      o.start(t)
      o.stop(t + 0.15)
    })
  } catch {}
}
