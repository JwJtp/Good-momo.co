'use client'
import { useEffect, useRef } from 'react'
import { useStore } from './store'
import type { CartLine, Product } from './types'

export interface QrLine {
  productId: string
  qty: number
  variant?: string
  addonIds: string[]
  note?: string
}

/** Rebuild lines from the counter's own menu so prices can't be changed on the phone. */
export function linesFrom(raw: QrLine[], products: Product[]): CartLine[] {
  const out: CartLine[] = []
  for (const r of raw.slice(0, 40)) {
    const p = products.find((x) => x.id === r.productId)
    if (!p || p.soldOut || !p.available) continue
    const qty = Math.max(1, Math.min(20, Math.floor(Number(r.qty) || 1)))
    const v = p.variants.find((x) => x.name === r.variant) || p.variants[0]
    const addons = (r.addonIds || []).map((id) => products.find((x) => x.id === id)).filter((a): a is Product => !!a && p.addonIds.includes(a.id))
    out.push({
      key: [p.id, v?.name, ...addons.map((a) => a.id), r.note || ''].join('|') + Math.random().toString(36).slice(2, 5),
      productId: p.id,
      name: p.name,
      basePrice: p.price,
      price: p.price + (v?.price || 0) + addons.reduce((s, a) => s + a.price, 0),
      qty,
      variant: v?.name,
      addons: addons.map((a) => ({ id: a.id, name: a.name, price: a.price })),
      note: r.note ? String(r.note).slice(0, 140) : undefined,
    })
  }
  return out
}

/**
 * Runs on staff devices: publishes the live menu for QR phones, claims QR orders
 * from the hub (each order is imported by exactly one device), and pushes status
 * changes back so customers can track their order.
 */
export function useHubBridge(enabled: boolean) {
  const products = useStore((s) => s.products)
  const categories = useStore((s) => s.categories)
  const tables = useStore((s) => s.tables)
  const settings = useStore((s) => s.settings)
  const orders = useStore((s) => s.orders)
  const pushed = useRef(new Map<string, string>())

  useEffect(() => {
    if (!enabled) return
    const t = setTimeout(() => {
      const data = {
        products: products.filter((p) => p.status === 'published'),
        categories,
        tables: tables.map(({ id, name }) => ({ id, name })),
        settings: { businessName: settings.businessName, tagline: settings.tagline, taxRate: settings.taxRate },
      }
      fetch('/api/hub', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'menu', data }) }).catch(() => {})
    }, 800)
    return () => clearTimeout(t)
  }, [enabled, products, categories, tables, settings])

  useEffect(() => {
    if (!enabled) return
    let device = localStorage.getItem('gm-device')
    if (!device) { device = Math.random().toString(36).slice(2); localStorage.setItem('gm-device', device) }
    let stop = false
    // Only one tab per browser claims orders, so two tabs never write at once.
    const tabId = Math.random().toString(36).slice(2)
    const lead = () => {
      try {
        const v = JSON.parse(localStorage.getItem('gm-leader') || 'null')
        if (!v || v.id === tabId || Date.now() - v.t > 6000) { localStorage.setItem('gm-leader', JSON.stringify({ id: tabId, t: Date.now() })); return true }
      } catch {}
      return false
    }
    const release = () => {
      try { const v = JSON.parse(localStorage.getItem('gm-leader') || 'null'); if (v?.id === tabId) localStorage.removeItem('gm-leader') } catch {}
    }
    window.addEventListener('pagehide', release)
    const tick = async () => {
      if (!lead()) return
      try {
        const r = await fetch('/api/hub?inbox=1', { cache: 'no-store' })
        if (!r.ok) return
        const { inbox } = await r.json()
        for (const x of inbox || []) {
          if (stop) return
          const st = useStore.getState()
          if (st.orders.some((o) => o.hubId === x.id)) continue
          const c = await fetch('/api/hub', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'claim', id: x.id, device }) }).then((y) => y.json())
          if (!c.ok) continue
          const lines = linesFrom(x.order.lines, st.products)
          if (!lines.length) continue
          const o = st.placeOrder({
            type: 'qr', source: 'qr', lines, discount: { type: 'pct', value: 0 },
            tableId: st.tables.some((t) => t.id === x.order.tableId) ? x.order.tableId : undefined,
            customerName: x.order.name ? String(x.order.name).slice(0, 40) : undefined,
            phone: /^\d{10}$/.test(x.order.phone || '') ? x.order.phone : undefined,
            note: x.order.note ? String(x.order.note).slice(0, 200) : undefined,
            hubId: x.id,
          })
          fetch('/api/hub', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'status', id: x.id, status: 'new', no: o.no }) }).catch(() => {})
        }
      } catch {}
    }
    tick()
    const t = setInterval(tick, 4000)
    return () => { stop = true; clearInterval(t); release(); window.removeEventListener('pagehide', release) }
  }, [enabled])

  useEffect(() => {
    if (!enabled) return
    for (const o of orders.slice(0, 120)) {
      if (!o.hubId) continue
      const key = o.status + o.payStatus
      if (pushed.current.get(o.hubId) === key) continue
      pushed.current.set(o.hubId, key)
      fetch('/api/hub', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'status', id: o.hubId, status: o.status, no: o.no }) }).catch(() => {})
    }
  }, [enabled, orders])
}
