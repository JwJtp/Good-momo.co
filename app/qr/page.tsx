'use client'
import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, ChefHat, Minus, Plus, ShoppingBag, X } from 'lucide-react'
import { useStore } from '@/lib/store'
import type { Category, Product } from '@/lib/types'
import { calcTotals, inr, isLive, uid } from '@/lib/utils'
import { linesFrom, type QrLine } from '@/lib/hub'
import { DietDot, FoodArt } from '@/components/FoodArt'
import { FoodRain } from '@/components/brand'
import { useLiveSync, useMounted, Logo } from '@/components/AppShell'
import { Btn, Input, cx } from '@/components/ui'

type Menu = { products: Product[]; categories: Category[]; tables: { id: string; name: string }[]; settings: { businessName: string; tagline: string; taxRate: number } }
const STEPS = ['sent', 'new', 'accepted', 'preparing', 'ready', 'completed']
const LABEL: Record<string, string> = { sent: 'Order sent', new: 'Received', accepted: 'Accepted', preparing: 'Cooking', ready: 'Ready! Collect / being served', completed: 'Served — enjoy!', cancelled: 'Cancelled' }

export default function QRMenu() {
  const mounted = useMounted()
  useLiveSync()
  const lp = useStore((s) => s.products)
  const lc = useStore((s) => s.categories)
  const lt = useStore((s) => s.tables)
  const ls = useStore((s) => s.settings)
  const local = useMemo(() => ({ products: lp, categories: lc, tables: lt, settings: ls }), [lp, lc, lt, ls])
  const seeded = useStore((s) => s.seeded)
  const seed = useStore((s) => s.seed)
  const [remote, setRemote] = useState<Menu | null>(null)
  const [hubOk, setHubOk] = useState<boolean | null>(null)
  const [tableId, setTableId] = useState('')
  const [cat, setCat] = useState('all')
  const [cart, setCart] = useState<(QrLine & { key: string })[]>([])
  const [pick, setPick] = useState<Product | null>(null)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [track, setTrack] = useState<{ id: string; remote: boolean } | null>(null)
  const [status, setStatus] = useState<{ status: string; no?: number } | null>(null)

  useEffect(() => { if (mounted && !seeded) seed() }, [mounted, seeded, seed])
  useEffect(() => {
    setTableId(new URLSearchParams(window.location.search).get('table') || '')
    const saved = sessionStorage.getItem('gm-track')
    if (saved) setTrack(JSON.parse(saved))
    const load = () => fetch('/api/hub', { cache: 'no-store' }).then((r) => r.json()).then((d) => { setHubOk(true); if (d.menu) setRemote(d.menu) }).catch(() => setHubOk(false))
    load()
    const t = setInterval(load, 30000) // new launches appear without a refresh
    return () => clearInterval(t)
  }, [])

  const menu: Menu = remote || (local as any)
  const products = useMemo(() => menu.products.filter((p) => isLive(p) && p.available && p.categoryId !== 'c-addon'), [menu])
  const cats = [...menu.categories].sort((a, b) => a.sort - b.sort).filter((c) => products.some((p) => p.categoryId === c.id))
  const shown = cat === 'all' ? products : cat === 'featured' ? products.filter((p) => p.featured) : products.filter((p) => p.categoryId === cat)
  const table = menu.tables.find((t) => t.id === tableId)
  const lines = linesFrom(cart, menu.products)
  const totals = calcTotals(lines, { type: 'pct', value: 0 }, menu.settings.taxRate)
  const count = cart.reduce((s, l) => s + l.qty, 0)

  // order tracking
  const localOrder = useStore((s) => (track && !track.remote ? s.orders.find((o) => o.id === track.id) : undefined))
  useEffect(() => {
    if (!track?.remote) return
    const poll = () => fetch(`/api/hub?order=${track.id}`, { cache: 'no-store' }).then((r) => r.json()).then((d) => d.status && setStatus(d.status)).catch(() => {})
    poll()
    const t = setInterval(poll, 3000)
    return () => clearInterval(t)
  }, [track])
  const st = track?.remote ? status : localOrder ? { status: localOrder.status, no: localOrder.no } : null

  const place = async () => {
    const id = uid('qr-')
    const payload = { id, tableId: tableId || undefined, name, phone, lines: cart.map(({ key, ...l }) => l) }
    let remoteOk = false
    if (hubOk) {
      try {
        const r = await fetch('/api/hub', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'order', data: payload }) })
        remoteOk = r.ok
      } catch {}
    }
    if (remoteOk) {
      setTrack({ id, remote: true })
      sessionStorage.setItem('gm-track', JSON.stringify({ id, remote: true }))
    } else {
      const o = useStore.getState().placeOrder({ type: 'qr', source: 'qr', lines, discount: { type: 'pct', value: 0 }, tableId: tableId || undefined, customerName: name || undefined, phone: phone || undefined })
      setTrack({ id: o.id, remote: false })
      sessionStorage.setItem('gm-track', JSON.stringify({ id: o.id, remote: false }))
    }
    setStatus({ status: 'sent' })
    setCart([])
    setOpen(false)
  }

  if (!mounted) return null

  return (
    <div className="mx-auto min-h-screen max-w-xl bg-cream-100 pb-28">
      <header className="relative h-64 overflow-hidden rounded-b-[36px] bg-gradient-to-b from-forest-900 to-forest-700">
        <FoodRain rows={6} fill={0.35} delay={0.3} />
        <div className="pointer-events-none absolute inset-x-0 top-0 p-5">
          <Logo light />
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-950/80 to-transparent p-5 pt-14 text-cream-50">
          <div className="font-display text-2xl font-semibold">Healthy millet momos 🥟</div>
          <div className="text-sm text-cream-100/80">{table ? `Ordering for table ${table.name}` : 'Takeaway / counter order'} · tap the momos!</div>
        </div>
      </header>

      {st && track && (
        <div className="mx-4 -mt-6 relative z-10 rounded-3xl bg-white p-5 shadow-lift">
          <div className="flex items-center justify-between">
            <div className="font-display text-lg font-semibold">{st.no ? `Order #${st.no}` : 'Your order'}</div>
            <button onClick={() => { setTrack(null); setStatus(null); sessionStorage.removeItem('gm-track') }} className="text-xs font-semibold text-forest-700/60">Hide</button>
          </div>
          <div className={cx('mt-1 flex items-center gap-2 text-sm font-semibold', st.status === 'ready' ? 'text-emerald-700' : 'text-momo-600')}>
            {st.status === 'ready' || st.status === 'completed' ? <CheckCircle2 size={18} /> : <ChefHat size={18} />} {LABEL[st.status] || st.status}
          </div>
          <div className="mt-3 flex gap-1">{STEPS.map((s, i) => <div key={s} className={cx('h-1.5 flex-1 rounded-full', STEPS.indexOf(st.status) >= i ? 'bg-momo-500' : 'bg-cream-200')} />)}</div>
        </div>
      )}

      <nav className="sticky top-0 z-20 mt-4 flex gap-2 overflow-x-auto bg-cream-100/90 px-4 py-3 backdrop-blur">
        {[{ id: 'all', name: 'All' }, { id: 'featured', name: '★ Must try' }, ...cats].map((c: any) => (
          <button key={c.id} onClick={() => setCat(c.id)} className={cx('shrink-0 rounded-full px-4 py-2 text-sm font-semibold', cat === c.id ? 'bg-forest-800 text-white' : 'bg-white text-forest-800')}>{c.name}</button>
        ))}
      </nav>

      <div className="grid gap-3 px-4">
        {shown.map((p) => (
          <button key={p.id} onClick={() => !p.soldOut && setPick(p)} className={cx('flex gap-4 rounded-3xl bg-white p-3 text-left shadow-card', p.soldOut && 'opacity-50')}>
            <div className="h-28 w-28 shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-cream-100 to-cream-200"><FoodArt p={p} className="h-full w-full p-2" /></div>
            <div className="min-w-0 flex-1 py-1">
              <div className="flex items-center gap-1.5"><DietDot diet={p.diet} />{p.featured && <span className="rounded bg-momo-500 px-1.5 text-[10px] font-bold text-white">BESTSELLER</span>}</div>
              <div className="mt-1 font-semibold text-forest-900">{p.name}</div>
              <div className="line-clamp-2 text-xs text-forest-700/70">{p.description}</div>
              <div className="mt-2 flex items-center justify-between">
                <span className="font-display text-lg font-semibold">{inr(p.price)}</span>
                <span className="rounded-xl border-2 border-momo-500 px-4 py-1 text-sm font-bold text-momo-600">{p.soldOut ? 'Sold out' : 'ADD'}</span>
              </div>
            </div>
          </button>
        ))}
      </div>

      {count > 0 && (
        <button onClick={() => setOpen(true)} className="fixed bottom-4 left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-[34rem] -translate-x-1/2 items-center justify-between rounded-2xl bg-momo-500 px-5 py-4 text-white shadow-lift">
          <span className="flex items-center gap-2 font-semibold"><ShoppingBag size={18} /> {count} item{count > 1 ? 's' : ''}</span>
          <span className="font-display text-xl">{inr(totals.total)} · View cart →</span>
        </button>
      )}

      {pick && <PickSheet p={pick} all={menu.products} onClose={() => setPick(null)} onAdd={(l) => { setCart([...cart, { ...l, key: uid() }]); setPick(null) }} />}

      {open && (
        <Sheet onClose={() => setOpen(false)} title="Your order">
          {lines.map((l, i) => (
            <div key={cart[i]?.key || i} className="flex items-center gap-3 border-b border-cream-200 py-3">
              <div className="flex-1"><div className="font-semibold">{l.name}</div><div className="text-xs text-forest-700/60">{[l.variant, ...l.addons.map((a) => '+' + a.name), l.note].filter(Boolean).join(' · ')}</div></div>
              <div className="flex items-center gap-1 rounded-xl bg-cream-200 p-1">
                <button onClick={() => setCart(cart.flatMap((c, j) => (j === i ? (c.qty > 1 ? [{ ...c, qty: c.qty - 1 }] : []) : [c])))} className="grid h-7 w-7 place-items-center rounded-lg bg-white"><Minus size={13} /></button>
                <span className="w-6 text-center text-sm font-bold">{l.qty}</span>
                <button onClick={() => setCart(cart.map((c, j) => (j === i ? { ...c, qty: c.qty + 1 } : c)))} className="grid h-7 w-7 place-items-center rounded-lg bg-white"><Plus size={13} /></button>
              </div>
              <span className="w-16 text-right font-semibold">{inr(l.price * l.qty)}</span>
            </div>
          ))}
          <div className="mt-3 space-y-1 text-sm">
            <div className="flex justify-between"><span>Item total</span><span>{inr(totals.subtotal, true)}</span></div>
            <div className="flex justify-between"><span>GST</span><span>{inr(totals.tax, true)}</span></div>
            <div className="flex justify-between text-lg font-semibold"><span>To pay</span><span>{inr(totals.total)}</span></div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Input placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input placeholder="Mobile (for loyalty points)" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} />
          </div>
          <Btn size="lg" className="mt-4 w-full" disabled={!lines.length} onClick={place}>Place order · pay at counter</Btn>
          <p className="mt-2 text-center text-[11px] text-forest-700/60">Prices include GST at checkout. Your order goes straight to our kitchen.</p>
        </Sheet>
      )}
    </div>
  )
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-forest-950/50 animate-fade" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-t-[32px] bg-cream-50 p-5 animate-pop">
        <div className="mb-3 flex items-center justify-between"><h3 className="font-display text-xl font-semibold">{title}</h3><button onClick={onClose} className="rounded-full bg-cream-200 p-2"><X size={16} /></button></div>
        {children}
      </div>
    </div>
  )
}

function PickSheet({ p, all, onClose, onAdd }: { p: Product; all: Product[]; onClose: () => void; onAdd: (l: QrLine) => void }) {
  const [variant, setVariant] = useState(p.variants[0]?.name)
  const [addons, setAddons] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [qty, setQty] = useState(1)
  const dips = all.filter((a) => p.addonIds.includes(a.id) && isLive(a) && a.available && !a.soldOut)
  const unit = p.price + (p.variants.find((v) => v.name === variant)?.price || 0) + dips.filter((d) => addons.includes(d.id)).reduce((s, d) => s + d.price, 0)
  return (
    <Sheet title={p.name} onClose={onClose}>
      <div className="mb-4 h-44 overflow-hidden rounded-3xl bg-gradient-to-br from-cream-100 to-cream-200"><FoodArt p={p} className="h-full w-full p-4" /></div>
      <p className="mb-4 text-sm text-forest-700/80">{p.description} <span className="text-forest-700/50">· {p.portion}</span></p>
      {p.variants.length > 1 && (
        <div className="mb-4"><div className="mb-2 text-xs font-bold uppercase tracking-wider text-forest-700/60">Choose style</div>
          <div className="grid grid-cols-3 gap-2">{p.variants.map((v) => <button key={v.name} onClick={() => setVariant(v.name)} className={cx('rounded-xl border-2 p-2 text-sm font-semibold', variant === v.name ? 'border-momo-500 bg-momo-50' : 'border-cream-300 bg-white')}>{v.name}<div className="text-xs font-normal">{v.price ? '+' + inr(v.price) : 'Free'}</div></button>)}</div>
        </div>
      )}
      {dips.length > 0 && (
        <div className="mb-4"><div className="mb-2 text-xs font-bold uppercase tracking-wider text-forest-700/60">Extra dips</div>
          <div className="grid grid-cols-3 gap-2">{dips.map((d) => { const on = addons.includes(d.id); return <button key={d.id} onClick={() => setAddons(on ? addons.filter((x) => x !== d.id) : [...addons, d.id])} className={cx('rounded-xl border-2 p-2 text-sm font-semibold', on ? 'border-momo-500 bg-momo-50' : 'border-cream-300 bg-white')}>{d.name}<div className="text-xs font-normal">+{inr(d.price)}</div></button> })}</div>
        </div>
      )}
      <Input placeholder="Special instructions (e.g. extra spicy)" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="mt-4 flex items-center gap-3">
        <div className="flex items-center gap-1 rounded-xl bg-cream-200 p-1">
          <button onClick={() => setQty(Math.max(1, qty - 1))} className="grid h-9 w-9 place-items-center rounded-lg bg-white"><Minus size={14} /></button>
          <span className="w-8 text-center font-bold">{qty}</span>
          <button onClick={() => setQty(qty + 1)} className="grid h-9 w-9 place-items-center rounded-lg bg-white"><Plus size={14} /></button>
        </div>
        <Btn size="lg" className="flex-1" onClick={() => onAdd({ productId: p.id, qty, variant, addonIds: addons, note: note || undefined })}>Add · {inr(unit * qty)}</Btn>
      </div>
    </Sheet>
  )
}
