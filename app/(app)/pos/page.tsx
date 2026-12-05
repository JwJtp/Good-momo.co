'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ChefHat, Clock, Minus, PauseCircle, Plus, Printer, Search, SlidersHorizontal, Star, StickyNote, Tag, Trash2, User, X, MessageCircle } from 'lucide-react'
import { useMe, useStore } from '@/lib/store'
import type { CartLine, Order, OrderType, Product } from '@/lib/types'
import { calcTotals, inr, isLive, needsFor, uid, minsAgo, orderTypeLabel } from '@/lib/utils'
import { DietDot, FoodArt } from '@/components/FoodArt'
import { Badge, Btn, Input, Modal, Select, Textarea, cx } from '@/components/ui'
import { PaymentModal } from '@/components/PaymentModal'
import { Receipt, whatsappBill } from '@/components/Receipt'
import { FoodRain } from '@/components/brand'

const TYPES: { id: OrderType; label: string }[] = [
  { id: 'dinein', label: 'Dine-in' },
  { id: 'takeaway', label: 'Takeaway' },
  { id: 'delivery', label: 'Delivery' },
  { id: 'online', label: 'Online' },
]

export default function POS() {
  const me = useMe()!
  const products = useStore((s) => s.products)
  const categories = useStore((s) => s.categories)
  const ingredients = useStore((s) => s.ingredients)
  const tables = useStore((s) => s.tables)
  const orders = useStore((s) => s.orders)
  const customers = useStore((s) => s.customers)
  const coupons = useStore((s) => s.coupons)
  const settings = useStore((s) => s.settings)
  const placeOrder = useStore((s) => s.placeOrder)
  const payOrder = useStore((s) => s.payOrder)
  const toast = useStore((s) => s.toast)

  const [cat, setCat] = useState<string>('all')
  const [q, setQ] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [type, setType] = useState<OrderType>('takeaway')
  const [tableId, setTableId] = useState('')
  const [phone, setPhone] = useState('')
  const [cname, setCname] = useState('')
  const [address, setAddress] = useState('')
  const [disc, setDisc] = useState<{ type: 'pct' | 'flat'; value: number }>({ type: 'pct', value: 0 })
  const [discNote, setDiscNote] = useState('')
  const [redeem, setRedeem] = useState(0)
  const [custom, setCustom] = useState<Product | null>(null)
  const [noteFor, setNoteFor] = useState<CartLine | null>(null)
  const [payOpen, setPayOpen] = useState(false)
  const [discOpen, setDiscOpen] = useState(false)
  const [done, setDone] = useState<Order | null>(null)
  const [openTickets, setOpenTickets] = useState(false)
  const [settle, setSettle] = useState<Order | null>(null)
  const [mobileCart, setMobileCart] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('table')
    if (t) { setType('dinein'); setTableId(t) }
  }, [])

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') { e.preventDefault(); searchRef.current?.focus() }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  const live = useMemo(() => products.filter((p) => isLive(p) && p.available), [products])
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return live.filter((p) => (cat === 'all' ? true : cat === 'featured' ? p.featured : p.categoryId === cat) && (!s || p.name.toLowerCase().includes(s) || p.subcategory.toLowerCase().includes(s)))
  }, [live, cat, q])

  const customer = customers.find((c) => c.phone === phone)
  useEffect(() => { if (customer) setCname(customer.name) }, [customer?.id])

  const totals = useMemo(() => calcTotals(cart, disc, settings.taxRate), [cart, disc, settings.taxRate])
  const redeemValue = Math.floor(redeem / 2)
  const finalTotals = useMemo(() => (redeem ? calcTotals(cart, { type: 'flat', value: totals.discount + redeemValue }, settings.taxRate) : totals), [cart, totals, redeem, redeemValue, settings.taxRate])

  // Will the stock cover this cart?
  const shortages = useMemo(() => {
    const need = needsFor(cart, products)
    return ingredients.filter((i) => (need.get(i.id) || 0) > i.stock).map((i) => i.name)
  }, [cart, products, ingredients])

  const busyTables = new Set(orders.filter((o) => o.type === 'dinein' && !['completed', 'cancelled'].includes(o.status) && o.tableId).map((o) => o.tableId))
  const unpaid = orders.filter((o) => o.payStatus === 'unpaid' && o.status !== 'cancelled')

  const add = (p: Product, variant?: string, addons: Product[] = [], note?: string, qty = 1) => {
    if (p.soldOut) { toast(`${p.name} is sold out`, 'warn'); return }
    const v = p.variants.find((x) => x.name === variant) || p.variants[0]
    const key = [p.id, v?.name, ...addons.map((a) => a.id).sort(), note || ''].join('|')
    const price = p.price + (v?.price || 0) + addons.reduce((s, a) => s + a.price, 0)
    setCart((c) => {
      const ex = c.find((l) => l.key === key)
      if (ex) return c.map((l) => (l.key === key ? { ...l, qty: l.qty + qty } : l))
      return [...c, { key, productId: p.id, name: p.name, basePrice: p.price, price, qty, variant: v?.name, addons: addons.map((a) => ({ id: a.id, name: a.name, price: a.price })), note }]
    })
  }
  const setQty = (key: string, d: number) => setCart((c) => c.flatMap((l) => (l.key === key ? (l.qty + d <= 0 ? [] : [{ ...l, qty: l.qty + d }]) : [l])))

  const reset = () => { setCart([]); setDisc({ type: 'pct', value: 0 }); setDiscNote(''); setPhone(''); setCname(''); setAddress(''); setTableId(''); setRedeem(0) }

  const validate = () => {
    if (!cart.length) { toast('Add something to the cart first', 'warn'); return false }
    if (type === 'dinein' && !tableId) { toast('Pick a table for dine-in', 'warn'); return false }
    if (type === 'delivery' && (!phone || !address)) { toast('Delivery needs a phone number and address', 'warn'); return false }
    return true
  }
  const draft = (payments?: any) => ({
    type, lines: cart, discount: disc, discountNote: discNote || undefined, tableId: type === 'dinein' ? tableId : undefined,
    customerName: cname || undefined, phone: phone || undefined, address: address || undefined, payments, redeemPoints: redeem || undefined,
  })

  const sendKOT = () => {
    if (!validate()) return
    const o = placeOrder(draft())
    toast(`KOT #${o.no} sent to kitchen · pay later`)
    reset()
    setMobileCart(false)
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden">
      {/* ---------- products ---------- */}
      <section className="flex min-w-0 flex-1 flex-col">
        <div className="space-y-3 border-b border-cream-300/70 bg-cream-100 px-4 pb-3 pt-4 lg:px-6">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-forest-700/50" />
              <Input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search momos, coolers…  (press /)" className="h-11 pl-10" />
              {q && <button onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-forest-700/50"><X size={16} /></button>}
            </div>
            <Btn tone="ghost" className="h-11" onClick={() => setOpenTickets(true)}>
              <PauseCircle size={18} /> Open bills {unpaid.length > 0 && <span className="rounded-full bg-momo-500 px-2 text-xs text-white">{unpaid.length}</span>}
            </Btn>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {[{ id: 'all', name: 'All items' }, { id: 'featured', name: '★ Featured' }, ...[...categories].sort((a, b) => a.sort - b.sort)].map((c: any) => {
              const n = c.id === 'all' ? live.length : c.id === 'featured' ? live.filter((p) => p.featured).length : live.filter((p) => p.categoryId === c.id).length
              return (
                <button key={c.id} onClick={() => setCat(c.id)} className={cx('shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition', cat === c.id ? 'bg-forest-800 text-white shadow' : 'bg-white text-forest-800 hover:bg-forest-50')}>
                  {c.name} <span className={cx('ml-1 text-xs', cat === c.id ? 'text-momo-300' : 'text-forest-700/50')}>{n}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4 lg:px-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {shown.map((p) => {
              const inCart = cart.filter((l) => l.productId === p.id).reduce((s, l) => s + l.qty, 0)
              return (
                <div key={p.id} className={cx('group relative overflow-hidden rounded-2xl border bg-white text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-lift', inCart ? 'border-momo-400 ring-2 ring-momo-100' : 'border-cream-300/70', p.soldOut && 'opacity-50')}>
                  <button onClick={() => add(p)} className="block w-full text-left" disabled={p.soldOut}>
                    <div className="relative aspect-[4/3] bg-gradient-to-br from-cream-100 to-cream-200">
                      <FoodArt p={p} className="h-full w-full p-3" />
                      <div className="absolute left-2 top-2 flex items-center gap-1"><DietDot diet={p.diet} />{p.featured && <span className="rounded-md bg-momo-500 px-1.5 text-[10px] font-bold text-white">★</span>}{inCart > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-forest-800 px-1.5 text-xs font-bold text-white">{inCart}</span>}</div>
                      {p.soldOut && <span className="absolute inset-0 grid place-items-center bg-white/60 text-sm font-bold text-rose-600">SOLD OUT</span>}
                    </div>
                    <div className="px-3 pb-3 pt-2">
                      <div className="truncate text-sm font-semibold text-forest-900">{p.name}</div>
                      <div className="flex items-center justify-between">
                        <span className="font-display text-lg font-semibold text-forest-900">{inr(p.price)}</span>
                        <span className="text-[11px] text-forest-700/60">{p.portion}</span>
                      </div>
                    </div>
                  </button>
                  {(p.variants.length > 1 || p.addonIds.length > 0) && (
                    <button onClick={() => setCustom(p)} className="absolute right-2 top-2 flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-[11px] font-semibold text-forest-800 shadow hover:bg-momo-50">
                      <SlidersHorizontal size={12} /> Options
                    </button>
                  )}
                </div>
              )
            })}
          </div>
          {!shown.length && <div className="py-20 text-center text-sm text-forest-700/60">No items match “{q}”.</div>}
        </div>
      </section>

      {/* ---------- cart ---------- */}
      <aside className={cx('fixed inset-0 z-40 flex flex-col bg-white lg:static lg:z-auto lg:w-[420px] lg:border-l lg:border-cream-300/70', mobileCart ? 'flex' : 'hidden lg:flex')}>
        <div className="border-b border-cream-300/70 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold">Current order</h2>
            <div className="flex gap-1">
              {cart.length > 0 && <Btn tone="ghost" size="sm" onClick={reset}><Trash2 size={14} /> Clear</Btn>}
              <button className="rounded-lg p-2 lg:hidden" onClick={() => setMobileCart(false)}><X size={18} /></button>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-cream-200/80 p-1">
            {TYPES.map((t) => (
              <button key={t.id} onClick={() => setType(t.id)} className={cx('rounded-lg py-1.5 text-xs font-semibold transition', type === t.id ? 'bg-white text-forest-900 shadow-sm' : 'text-forest-700/70')}>{t.label}</button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {type === 'dinein' && (
              <Select value={tableId} onChange={(e) => setTableId(e.target.value)} className="col-span-2">
                <option value="">Select table…</option>
                {tables.map((t) => <option key={t.id} value={t.id}>{t.name} · {t.seats} seats{busyTables.has(t.id) ? ' (occupied — adds new KOT)' : ''}</option>)}
              </Select>
            )}
            <Input placeholder="Mobile no." inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} />
            <Input placeholder="Customer name" value={cname} onChange={(e) => setCname(e.target.value)} />
            {type === 'delivery' && <Input placeholder="Delivery address" value={address} onChange={(e) => setAddress(e.target.value)} className="col-span-2" />}
          </div>
          {customer && (
            <div className="mt-2 flex items-center justify-between rounded-xl bg-forest-50 px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-forest-800"><User size={14} /> {customer.name} · {customer.visits} visits · <Star size={12} className="text-momo-500" /> {customer.points} pts</span>
              {customer.points >= 100 && (
                <button onClick={() => setRedeem(redeem ? 0 : Math.min(customer.points, Math.floor(customer.points / 100) * 100))} className={cx('rounded-lg px-2 py-1 font-semibold', redeem ? 'bg-momo-500 text-white' : 'bg-white text-momo-600')}>
                  {redeem ? `Using ${redeem} pts` : 'Redeem pts'}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {!cart.length ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-forest-700/60">
              <div className="mb-3 h-24 w-24"><FoodArt p={{ name: 'empty', images: [], art: { kind: 'momo' } }} className="h-full w-full opacity-60" /></div>
              <div className="font-semibold text-forest-800">Tap a dish to start a bill</div>
              <div className="text-xs">Tip: press <kbd className="rounded bg-cream-200 px-1">/</kbd> to search</div>
            </div>
          ) : cart.map((l) => (
            <div key={l.key} className="mb-2 rounded-2xl border border-cream-300/70 bg-cream-50 p-3">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-forest-900">{l.name}</div>
                  <div className="text-xs text-forest-700/70">{[l.variant, ...l.addons.map((a) => '+ ' + a.name)].filter(Boolean).join(' · ')}</div>
                  {l.note && <div className="mt-0.5 text-xs italic text-momo-600">“{l.note}”</div>}
                </div>
                <div className="text-right font-semibold">{inr(l.price * l.qty)}</div>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <button onClick={() => setNoteFor(l)} className="flex items-center gap-1 text-xs font-semibold text-forest-700/70 hover:text-momo-600"><StickyNote size={13} /> {l.note ? 'Edit note' : 'Add note'}</button>
                <div className="flex items-center gap-1 rounded-xl bg-white p-1 shadow-sm">
                  <button onClick={() => setQty(l.key, -1)} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-cream-200"><Minus size={14} /></button>
                  <span className="w-7 text-center text-sm font-bold">{l.qty}</span>
                  <button onClick={() => setQty(l.key, +1)} className="grid h-7 w-7 place-items-center rounded-lg bg-momo-500 text-white hover:bg-momo-600"><Plus size={14} /></button>
                </div>
              </div>
            </div>
          ))}
          {shortages.length > 0 && (
            <div className="mt-2 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <AlertTriangle size={16} className="shrink-0" /> Not enough stock for: {shortages.join(', ')}. You can still bill — update inventory soon.
            </div>
          )}
        </div>

        <div className="border-t border-cream-300/70 bg-cream-50 p-4">
          <div className="space-y-1 text-sm">
            <div className="flex justify-between text-forest-700/80"><span>Subtotal</span><span>{inr(finalTotals.subtotal, true)}</span></div>
            <button onClick={() => setDiscOpen(true)} className="flex w-full justify-between text-forest-700/80 hover:text-momo-600">
              <span className="flex items-center gap-1"><Tag size={13} /> Discount {disc.value ? `(${disc.type === 'pct' ? disc.value + '%' : '₹' + disc.value})` : ''}{redeem ? ` + ${redeem} pts` : ''}</span>
              <span>{finalTotals.discount ? '-' + inr(finalTotals.discount, true) : 'Add'}</span>
            </button>
            <div className="flex justify-between text-forest-700/80"><span>GST {settings.taxRate}% (CGST+SGST)</span><span>{inr(finalTotals.tax, true)}</span></div>
            {finalTotals.roundOff !== 0 && <div className="flex justify-between text-xs text-forest-700/60"><span>Round off</span><span>{finalTotals.roundOff.toFixed(2)}</span></div>}
            <div className="flex items-end justify-between pt-1"><span className="font-semibold">Total</span><span className="font-display text-3xl font-semibold">{inr(finalTotals.total)}</span></div>
          </div>
          <div className="mt-3 grid grid-cols-[1fr_1.6fr] gap-2">
            <Btn tone="dark" size="lg" onClick={sendKOT} disabled={!cart.length}><ChefHat size={18} /> KOT</Btn>
            <Btn size="lg" onClick={() => validate() && setPayOpen(true)} disabled={!cart.length}>Charge {inr(finalTotals.total)}</Btn>
          </div>
        </div>
      </aside>

      {/* mobile cart button */}
      <button onClick={() => setMobileCart(true)} className="fixed bottom-4 left-4 right-4 z-30 flex items-center justify-between rounded-2xl bg-forest-900 px-5 py-4 text-white shadow-lift lg:hidden">
        <span className="font-semibold">{cart.reduce((s, l) => s + l.qty, 0)} items</span>
        <span className="font-display text-xl">{inr(finalTotals.total)} →</span>
      </button>

      <CustomizeModal product={custom} onClose={() => setCustom(null)} onAdd={(v, a, n, qty) => { add(custom!, v, a, n, qty); setCustom(null) }} />

      <Modal open={!!noteFor} onClose={() => setNoteFor(null)} title="Special instructions" footer={<Btn onClick={() => { const v = (document.getElementById('linenote') as HTMLTextAreaElement).value; setCart((c) => c.map((l) => (l.key === noteFor!.key ? { ...l, note: v || undefined } : l))); setNoteFor(null) }}>Save note</Btn>}>
        <Textarea id="linenote" defaultValue={noteFor?.note} placeholder="e.g. extra spicy, no onion, pack dips separately" autoFocus />
        <div className="mt-3 flex flex-wrap gap-2">
          {['Extra spicy', 'Less spicy', 'No onion', 'Jain', 'Extra crispy', 'Pack separately'].map((t) => (
            <button key={t} onClick={() => { const el = document.getElementById('linenote') as HTMLTextAreaElement; el.value = el.value ? el.value + ', ' + t : t }} className="rounded-full bg-cream-200 px-3 py-1 text-xs font-semibold hover:bg-momo-100">{t}</button>
          ))}
        </div>
      </Modal>

      <DiscountModal open={discOpen} onClose={() => setDiscOpen(false)} max={me.maxDiscount} coupons={coupons} subtotal={totals.subtotal}
        onApply={(d, note) => { setDisc(d); setDiscNote(note); setDiscOpen(false) }} />

      <PaymentModal open={payOpen} amount={finalTotals.total} onClose={() => setPayOpen(false)} onPaid={(payments) => {
        const o = placeOrder(draft(payments))
        setPayOpen(false)
        setDone(o)
        reset()
        setMobileCart(false)
      }} />

      <PaymentModal open={!!settle} amount={settle?.total || 0} title={settle ? `Settle bill #${settle.no}` : ''} onClose={() => setSettle(null)} onPaid={(p) => {
        payOrder(settle!.id, p)
        const o = useStore.getState().orders.find((x) => x.id === settle!.id)!
        setSettle(null)
        setDone(o)
      }} />

      <Modal open={openTickets} onClose={() => setOpenTickets(false)} title="Open (unpaid) bills" wide>
        {!unpaid.length ? <p className="py-8 text-center text-sm text-forest-700/60">No unpaid bills. 🎉</p> : (
          <div className="grid gap-2 sm:grid-cols-2">
            {unpaid.map((o) => (
              <div key={o.id} className="rounded-2xl border border-cream-300 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="font-display text-lg font-semibold">#{o.no}</span>
                  <Badge>{orderTypeLabel[o.type]}{o.tableId ? ' · ' + tables.find((t) => t.id === o.tableId)?.name : ''}</Badge>
                </div>
                <div className="mt-1 text-xs text-forest-700/70"><Clock size={12} className="inline" /> {minsAgo(o.createdAt)} min ago · {o.lines.length} items · {o.status}</div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-semibold">{inr(o.total)}</span>
                  <Btn size="sm" onClick={() => { setOpenTickets(false); setSettle(o) }}>Settle</Btn>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <SuccessModal order={done} onClose={() => setDone(null)} />
    </div>
  )
}

function CustomizeModal({ product, onClose, onAdd }: { product: Product | null; onClose: () => void; onAdd: (variant: string | undefined, addons: Product[], note: string | undefined, qty: number) => void }) {
  const products = useStore((s) => s.products)
  const [variant, setVariant] = useState<string>()
  const [addons, setAddons] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [qty, setQty] = useState(1)
  useEffect(() => { setVariant(product?.variants[0]?.name); setAddons([]); setNote(''); setQty(1) }, [product?.id])
  if (!product) return null
  const addonList = products.filter((p) => product.addonIds.includes(p.id) && isLive(p) && p.available && !p.soldOut)
  const v = product.variants.find((x) => x.name === variant)
  const unit = product.price + (v?.price || 0) + addonList.filter((a) => addons.includes(a.id)).reduce((s, a) => s + a.price, 0)
  return (
    <Modal open onClose={onClose} title={product.name} footer={
      <>
        <div className="mr-auto flex items-center gap-1 rounded-xl bg-cream-200 p-1">
          <button onClick={() => setQty(Math.max(1, qty - 1))} className="grid h-8 w-8 place-items-center rounded-lg bg-white"><Minus size={14} /></button>
          <span className="w-8 text-center font-bold">{qty}</span>
          <button onClick={() => setQty(qty + 1)} className="grid h-8 w-8 place-items-center rounded-lg bg-white"><Plus size={14} /></button>
        </div>
        <Btn size="lg" onClick={() => onAdd(variant, addonList.filter((a) => addons.includes(a.id)), note || undefined, qty)}>Add · {inr(unit * qty)}</Btn>
      </>
    }>
      <div className="mb-4 flex gap-4">
        <div className="h-24 w-28 shrink-0 overflow-hidden rounded-2xl bg-cream-200"><FoodArt p={product} className="h-full w-full p-2" /></div>
        <p className="text-sm text-forest-700/80">{product.description}<br /><span className="text-xs text-forest-700/60">{product.portion} · ~{product.prepTime} min</span></p>
      </div>
      {product.variants.length > 0 && (
        <>
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-forest-700/60">Style</div>
          <div className="mb-4 grid grid-cols-3 gap-2">
            {product.variants.map((x) => (
              <button key={x.name} onClick={() => setVariant(x.name)} className={cx('rounded-xl border-2 px-3 py-2 text-sm font-semibold', variant === x.name ? 'border-momo-500 bg-momo-50 text-momo-600' : 'border-cream-300 bg-white')}>
                {x.name}<div className="text-xs font-normal">{x.price ? '+' + inr(x.price) : 'Included'}</div>
              </button>
            ))}
          </div>
        </>
      )}
      {addonList.length > 0 && (
        <>
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-forest-700/60">Extra dips & bases</div>
          <div className="mb-4 grid grid-cols-3 gap-2">
            {addonList.map((a) => {
              const on = addons.includes(a.id)
              return (
                <button key={a.id} onClick={() => setAddons(on ? addons.filter((x) => x !== a.id) : [...addons, a.id])} className={cx('flex flex-col items-center rounded-xl border-2 p-2 text-sm font-semibold', on ? 'border-momo-500 bg-momo-50' : 'border-cream-300 bg-white')}>
                  <span className="h-10 w-10"><FoodArt p={a} className="h-full w-full" /></span>
                  {a.name}<span className="text-xs font-normal">+{inr(a.price)}</span>
                </button>
              )
            })}
          </div>
        </>
      )}
      <Input placeholder="Special instructions (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
    </Modal>
  )
}

function DiscountModal({ open, onClose, onApply, max, coupons, subtotal }: { open: boolean; onClose: () => void; onApply: (d: { type: 'pct' | 'flat'; value: number }, note: string) => void; max: number; coupons: any[]; subtotal: number }) {
  const [type, setType] = useState<'pct' | 'flat'>('pct')
  const [value, setValue] = useState('')
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const pct = type === 'pct' ? Number(value || 0) : subtotal ? (Number(value || 0) / subtotal) * 100 : 0
  return (
    <Modal open={open} onClose={onClose} title="Discount" footer={
      <>
        <Btn tone="ghost" onClick={() => onApply({ type: 'pct', value: 0 }, '')}>Remove</Btn>
        <Btn onClick={() => {
          if (pct > max) { setErr(`Your limit is ${max}%. Ask a manager to apply this.`); return }
          onApply({ type, value: Number(value || 0) }, 'Manual')
        }}>Apply</Btn>
      </>
    }>
      <div className="grid grid-cols-[120px_1fr] gap-2">
        <Select value={type} onChange={(e) => setType(e.target.value as any)}><option value="pct">%</option><option value="flat">₹ flat</option></Select>
        <Input inputMode="numeric" value={value} onChange={(e) => { setErr(''); setValue(e.target.value.replace(/[^\d.]/g, '')) }} placeholder="Value" />
      </div>
      <div className="mt-2 flex gap-2">{[5, 10, 15].map((v) => <Btn key={v} tone="soft" size="sm" onClick={() => { setType('pct'); setValue(String(v)) }}>{v}%</Btn>)}</div>
      <p className="mt-2 text-xs text-forest-700/60">Your discount permission: up to {max}%.</p>
      <div className="mt-5 text-xs font-bold uppercase tracking-wider text-forest-700/60">Coupon</div>
      <div className="mt-2 flex gap-2">
        <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. WELCOME10" />
        <Btn tone="dark" onClick={() => {
          const c = coupons.find((x) => x.code === code && x.active)
          if (!c) { setErr('Coupon not found or inactive'); return }
          onApply({ type: c.type, value: c.value }, c.code)
        }}>Use</Btn>
      </div>
      {err && <p className="mt-3 text-sm font-semibold text-rose-600">{err}</p>}
    </Modal>
  )
}

function SuccessModal({ order, onClose }: { order: Order | null; onClose: () => void }) {
  const s = useStore((x) => x.settings)
  if (!order) return null
  return (
    <Modal open onClose={onClose} title="Payment received" wide footer={
      <>
        <a href={whatsappBill(order, s.businessName)} target="_blank" rel="noreferrer"><Btn tone="ghost"><MessageCircle size={16} /> WhatsApp bill</Btn></a>
        <Btn tone="ghost" onClick={() => window.print()}><Printer size={16} /> Print / PDF</Btn>
        <Btn size="lg" onClick={onClose}>New order →</Btn>
      </>
    }>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="relative h-72 overflow-hidden rounded-3xl bg-gradient-to-b from-forest-900 to-forest-700 md:h-full md:min-h-[360px]">
          <FoodRain rows={6} fill={0.5} />
          <div className="pointer-events-none absolute inset-x-0 top-0 p-6 text-center text-cream-50">
            <div className="text-xs font-bold uppercase tracking-[.25em] text-momo-300">Bill #{order.no} · Paid</div>
            <div className="mt-1 font-display text-5xl font-semibold">{inr(order.total)}</div>
            <div className="mt-1 text-sm text-cream-100/80">Sent to kitchen. Tap the momos 👆</div>
          </div>
        </div>
        <div className="rounded-3xl border border-cream-300 bg-white"><Receipt order={order} print /></div>
      </div>
    </Modal>
  )
}
