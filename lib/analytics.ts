import type { Expense, Order, Product, Category } from './types'
import { dayKey, round2 } from './utils'

export type Range = { from: Date; to: Date }

export function rangeOf(preset: string, custom?: { from: string; to: string }): Range {
  const to = new Date()
  to.setHours(23, 59, 59, 999)
  const from = new Date()
  from.setHours(0, 0, 0, 0)
  if (preset === 'yesterday') { from.setDate(from.getDate() - 1); to.setDate(to.getDate() - 1) }
  if (preset === '7d') from.setDate(from.getDate() - 6)
  if (preset === '30d') from.setDate(from.getDate() - 29)
  if (preset === 'month') from.setDate(1)
  if (preset === 'custom' && custom?.from && custom?.to) {
    const f = new Date(custom.from); f.setHours(0, 0, 0, 0)
    const t = new Date(custom.to); t.setHours(23, 59, 59, 999)
    return { from: f, to: t }
  }
  return { from, to }
}

export const inRange = (d: string, r: Range) => {
  const t = new Date(d).getTime()
  return t >= r.from.getTime() && t <= r.to.getTime()
}

export function metrics(orders: Order[], expenses: Expense[], r: Range) {
  const os = orders.filter((o) => inRange(o.createdAt, r))
  const valid = os.filter((o) => o.status !== 'cancelled')
  const paid = valid.filter((o) => o.payStatus !== 'unpaid')
  const refunds = os.reduce((s, o) => s + (o.refund?.amount || 0), 0)
  const revenue = round2(paid.reduce((s, o) => s + o.total, 0) - refunds)
  const netSales = round2(paid.reduce((s, o) => s + (o.total - o.tax), 0) - refunds)
  const tax = round2(paid.reduce((s, o) => s + o.tax, 0))
  const cogs = round2(paid.reduce((s, o) => s + o.cogs, 0))
  const exp = round2(expenses.filter((e) => inRange(e.at, r)).reduce((s, e) => s + e.amount, 0))
  const nonRaw = round2(expenses.filter((e) => inRange(e.at, r) && e.category !== 'Raw materials').reduce((s, e) => s + e.amount, 0))
  const gross = round2(netSales - cogs)
  // Raw-material purchases are already counted as food cost (COGS), so net profit subtracts only the other expenses.
  const net = round2(gross - nonRaw)
  const byPay: Record<string, number> = { cash: 0, upi: 0, card: 0 }
  for (const o of paid) for (const p of o.payments) byPay[p.method] = (byPay[p.method] || 0) + p.amount
  return {
    orders: os.length,
    completed: os.filter((o) => o.status === 'completed').length,
    pending: os.filter((o) => ['new', 'accepted', 'preparing', 'ready'].includes(o.status)).length,
    cancelled: os.filter((o) => o.status === 'cancelled').length,
    unpaid: valid.filter((o) => o.payStatus === 'unpaid').length,
    revenue, netSales, tax, cogs, gross, expenses: exp, net, refunds,
    aov: paid.length ? round2(revenue / paid.length) : 0,
    margin: netSales ? round2((gross / netSales) * 100) : 0,
    byPay,
    list: os,
  }
}

export function daily(orders: Order[], r: Range) {
  const map = new Map<string, { day: string; sales: number; orders: number }>()
  const d = new Date(r.from)
  while (d <= r.to) { const k = dayKey(d); map.set(k, { day: k.slice(5), sales: 0, orders: 0 }); d.setDate(d.getDate() + 1) }
  for (const o of orders) {
    if (o.status === 'cancelled' || o.payStatus === 'unpaid' || !inRange(o.createdAt, r)) continue
    const x = map.get(dayKey(o.createdAt))
    if (x) { x.sales += o.total; x.orders++ }
  }
  return [...map.values()].map((x) => ({ ...x, sales: Math.round(x.sales) }))
}

export function weekly(orders: Order[], weeks = 8) {
  const out: { week: string; sales: number }[] = []
  for (let w = weeks - 1; w >= 0; w--) {
    const end = new Date(); end.setHours(23, 59, 59, 999); end.setDate(end.getDate() - w * 7)
    const start = new Date(end); start.setDate(start.getDate() - 6); start.setHours(0, 0, 0, 0)
    const s = orders.filter((o) => o.status !== 'cancelled' && o.payStatus !== 'unpaid' && inRange(o.createdAt, { from: start, to: end })).reduce((a, o) => a + o.total, 0)
    out.push({ week: `${start.getDate()}/${start.getMonth() + 1}`, sales: Math.round(s) })
  }
  return out
}

export function monthly(orders: Order[], months = 6) {
  const out: { month: string; sales: number }[] = []
  for (let m = months - 1; m >= 0; m--) {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - m)
    const from = new Date(d.getFullYear(), d.getMonth(), 1)
    const to = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59)
    const s = orders.filter((o) => o.status !== 'cancelled' && o.payStatus !== 'unpaid' && inRange(o.createdAt, { from, to })).reduce((a, o) => a + o.total, 0)
    out.push({ month: from.toLocaleDateString('en-IN', { month: 'short' }), sales: Math.round(s) })
  }
  return out
}

export function productStats(orders: Order[], products: Product[], r: Range) {
  const m = new Map<string, { id: string; name: string; qty: number; sales: number }>()
  for (const p of products) m.set(p.id, { id: p.id, name: p.name, qty: 0, sales: 0 })
  for (const o of orders) {
    if (o.status === 'cancelled' || !inRange(o.createdAt, r)) continue
    for (const l of o.lines) {
      const x = m.get(l.productId) || { id: l.productId, name: l.name, qty: 0, sales: 0 }
      x.qty += l.qty
      x.sales += l.price * l.qty
      m.set(l.productId, x)
      for (const a of l.addons) {
        const y = m.get(a.id)
        if (y) { y.qty += l.qty; y.sales += a.price * l.qty }
      }
    }
  }
  return [...m.values()].sort((a, b) => b.sales - a.sales)
}

export function categorySales(orders: Order[], products: Product[], cats: Category[], r: Range) {
  const ps = productStats(orders, products, r)
  return cats.map((c) => ({
    name: c.name,
    color: c.color,
    value: Math.round(ps.filter((x) => products.find((p) => p.id === x.id)?.categoryId === c.id).reduce((s, x) => s + x.sales, 0)),
  })).filter((x) => x.value > 0)
}

export function hourly(orders: Order[], r: Range) {
  const h = Array.from({ length: 24 }, (_, i) => ({ hour: `${i}:00`, h: i, orders: 0, sales: 0 }))
  for (const o of orders) {
    if (o.status === 'cancelled' || !inRange(o.createdAt, r)) continue
    const x = h[new Date(o.createdAt).getHours()]
    x.orders++
    x.sales += o.total
  }
  return h.filter((x) => x.h >= 10 && x.h <= 23)
}
