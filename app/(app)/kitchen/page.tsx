'use client'
import { useEffect, useRef, useState } from 'react'
import { Clock, Maximize2, Minimize2, Volume2, VolumeX, Undo2 } from 'lucide-react'
import { useStore } from '@/lib/store'
import type { Order, OrderStatus } from '@/lib/types'
import { beep, fmtTime, orderTypeLabel } from '@/lib/utils'
import { Btn, PageHeader, cx } from '@/components/ui'

const COLS: { id: OrderStatus; label: string; next?: OrderStatus; action?: string; tone: string }[] = [
  { id: 'new', label: 'New', next: 'accepted', action: 'Accept', tone: 'border-sky-400' },
  { id: 'accepted', label: 'Accepted', next: 'preparing', action: 'Start cooking', tone: 'border-indigo-400' },
  { id: 'preparing', label: 'Preparing', next: 'ready', action: 'Mark ready', tone: 'border-amber-400' },
  { id: 'ready', label: 'Ready', next: 'completed', action: 'Handed over', tone: 'border-emerald-500' },
]
const PREV: Partial<Record<OrderStatus, OrderStatus>> = { accepted: 'new', preparing: 'accepted', ready: 'preparing' }

export default function Kitchen() {
  const orders = useStore((s) => s.orders)
  const tables = useStore((s) => s.tables)
  const products = useStore((s) => s.products)
  const setStatus = useStore((s) => s.setStatus)
  const [, tick] = useState(0)
  const [full, setFull] = useState(false)
  const [sound, setSound] = useState(true)
  const seen = useRef<Set<string> | null>(null)

  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 10000); return () => clearInterval(t) }, [])

  const live = orders.filter((o) => ['new', 'accepted', 'preparing', 'ready'].includes(o.status)).sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))

  useEffect(() => {
    const ids = new Set(live.filter((o) => o.status === 'new').map((o) => o.id))
    if (seen.current && sound) for (const id of ids) if (!seen.current.has(id)) { beep(); break }
    seen.current = ids
  }, [live, sound])

  const prepOf = (o: Order) => Math.max(...o.lines.map((l) => products.find((p) => p.id === l.productId)?.prepTime || 8), 5)

  const body = (
    <div className={cx('grid gap-4 md:grid-cols-2 xl:grid-cols-4', full && 'h-full')}>
      {COLS.map((c) => {
        const list = live.filter((o) => o.status === c.id)
        return (
          <section key={c.id} className={cx('flex min-h-[60vh] flex-col rounded-3xl p-3', full ? 'bg-forest-800/60' : 'bg-cream-200/70')}>
            <header className="mb-3 flex items-center justify-between px-2">
              <h2 className={cx('font-display text-lg font-semibold', full && 'text-cream-50')}>{c.label}</h2>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-sm font-bold text-forest-900">{list.length}</span>
            </header>
            <div className="flex-1 space-y-3 overflow-y-auto">
              {list.map((o) => {
                const mins = Math.floor((Date.now() - new Date(o.createdAt).getTime()) / 60000)
                const prep = prepOf(o)
                const late = mins > prep + 5
                const warn = mins > prep
                return (
                  <article key={o.id} className={cx('animate-pop rounded-2xl border-l-[6px] bg-white p-4 shadow-card', c.tone)}>
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-display text-2xl font-bold leading-none">#{o.no}</div>
                        <div className="mt-1 text-xs font-semibold text-forest-700/70">
                          {orderTypeLabel[o.type]}{o.tableId ? ' · ' + tables.find((t) => t.id === o.tableId)?.name : ''}{o.customerName ? ' · ' + o.customerName : ''}
                        </div>
                      </div>
                      <div className={cx('flex items-center gap-1 rounded-xl px-2 py-1 text-sm font-bold', late ? 'bg-rose-100 text-rose-700 animate-pulse' : warn ? 'bg-amber-100 text-amber-800' : 'bg-forest-50 text-forest-800')}>
                        <Clock size={14} /> {mins}m
                      </div>
                    </div>
                    <div className="mt-1 text-[11px] text-forest-700/50">In at {fmtTime(o.createdAt)} · target {prep} min · {o.payStatus === 'paid' ? 'PAID' : 'Pay later'}</div>
                    <ul className="mt-3 space-y-2">
                      {o.lines.map((l) => (
                        <li key={l.key} className="rounded-xl bg-cream-50 px-3 py-2">
                          <div className="flex gap-2 text-[15px] font-semibold"><span className="text-momo-600">{l.qty}×</span>{l.name}</div>
                          {(l.variant || l.addons.length > 0) && <div className="pl-6 text-xs text-forest-700/80">{[l.variant, ...l.addons.map((a) => '+ ' + a.name)].filter(Boolean).join(' · ')}</div>}
                          {l.note && <div className="mt-1 rounded-lg bg-amber-100 px-2 py-1 pl-6 text-xs font-semibold text-amber-900">⚠ {l.note}</div>}
                        </li>
                      ))}
                    </ul>
                    {o.note && <div className="mt-2 rounded-lg bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">Order note: {o.note}</div>}
                    <div className="mt-3 flex gap-2">
                      {PREV[o.status] && <Btn tone="ghost" size="sm" onClick={() => setStatus(o.id, PREV[o.status]!)} title="Undo"><Undo2 size={14} /></Btn>}
                      <Btn tone={c.id === 'ready' ? 'dark' : 'primary'} className="flex-1" onClick={() => setStatus(o.id, c.next!)}>{c.action}</Btn>
                    </div>
                  </article>
                )
              })}
              {!list.length && <div className={cx('py-10 text-center text-sm', full ? 'text-cream-100/40' : 'text-forest-700/40')}>Nothing here</div>}
            </div>
          </section>
        )
      })}
    </div>
  )

  if (full)
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-forest-950 p-4">
        <div className="mb-3 flex items-center justify-between text-cream-50">
          <div className="font-display text-2xl font-semibold">Kitchen Display · {live.length} live tickets</div>
          <Btn tone="soft" onClick={() => setFull(false)}><Minimize2 size={16} /> Exit full screen</Btn>
        </div>
        <div className="flex-1 overflow-hidden">{body}</div>
      </div>
    )

  return (
    <div>
      <PageHeader title="Kitchen Display" sub="Tickets update live from POS and QR orders in any open tab. Oldest first; timers turn amber, then red when late.">
        <Btn tone="ghost" onClick={() => setSound(!sound)}>{sound ? <Volume2 size={16} /> : <VolumeX size={16} />} {sound ? 'Sound on' : 'Muted'}</Btn>
        <Btn tone="dark" onClick={() => setFull(true)}><Maximize2 size={16} /> Full screen</Btn>
      </PageHeader>
      {body}
    </div>
  )
}
