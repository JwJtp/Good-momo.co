'use client'
import { useMemo } from 'react'
import { Brain, CalendarDays, Flame, Lightbulb, PackageSearch, Snail, Sparkles, TrendingUp, Trash2, Users, Utensils } from 'lucide-react'
import { useMe, useStore } from '@/lib/store'
import { hourly, metrics, productStats, rangeOf } from '@/lib/analytics'
import { inr, isLive, recipeCost, uid } from '@/lib/utils'
import { Badge, Btn, Card, PageHeader } from '@/components/ui'
import { Bars } from '@/components/charts'

export default function Insights() {
  const me = useMe()!
  const orders = useStore((s) => s.orders)
  const products = useStore((s) => s.products)
  const ingredients = useStore((s) => s.ingredients)
  const expenses = useStore((s) => s.expenses)
  const moves = useStore((s) => s.moves)
  const customers = useStore((s) => s.customers)
  const suppliers = useStore((s) => s.suppliers)
  const pos = useStore((s) => s.pos)
  const savePO = useStore((s) => s.savePO)
  const saveProduct = useStore((s) => s.saveProduct)
  const toast = useStore((s) => s.toast)
  const canApprove = me.role === 'owner' || me.role === 'manager'

  const a = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelled')
    // ---- demand forecast: same weekday over the last 3 weeks, weighted to recent
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1)
    const wd = tomorrow.getDay()
    const weights = [0.5, 0.3, 0.2]
    const perProduct = new Map<string, number>()
    let ordersF = 0
    weights.forEach((w, i) => {
      const d = new Date(tomorrow); d.setDate(d.getDate() - 7 * (i + 1))
      const key = d.toDateString()
      const dayOrders = valid.filter((o) => new Date(o.createdAt).toDateString() === key)
      ordersF += dayOrders.length * w
      for (const o of dayOrders) for (const l of o.lines) perProduct.set(l.productId, (perProduct.get(l.productId) || 0) + l.qty * w)
    })
    const forecast = [...perProduct.entries()].map(([id, q]) => ({ id, name: products.find((p) => p.id === id)?.name || id, qty: Math.ceil(q * 1.1) })).sort((x, y) => y.qty - x.qty)
    // ---- ingredient requirement for tomorrow + reorder recommendation (2-day cover)
    const needT = new Map<string, number>()
    for (const f of forecast) {
      const p = products.find((x) => x.id === f.id)
      p?.recipe.forEach((r) => needT.set(r.ingredientId, (needT.get(r.ingredientId) || 0) + r.qty * f.qty))
    }
    const reorder = ingredients.map((i) => {
      const n = needT.get(i.id) || 0
      const target = n * 2 + i.reorderLevel
      const qty = Math.max(0, Math.ceil(target - i.stock))
      return { i, need: Math.round(n), qty, days: n ? i.stock / n : Infinity }
    }).filter((x) => x.qty > 0).sort((x, y) => x.days - y.days)
    // ---- best and slow movers (14d)
    const r14 = rangeOf('custom', { from: new Date(Date.now() - 13 * 864e5).toISOString().slice(0, 10), to: new Date().toISOString().slice(0, 10) })
    const ps = productStats(orders, products, r14).filter((x) => { const p = products.find((y) => y.id === x.id); return p && isLive(p) && p.categoryId !== 'c-addon' })
    const best = ps.slice(0, 5)
    const slow = [...ps].sort((x, y) => x.qty - y.qty).slice(0, 4)
    // ---- peak hours (30d)
    const hrs = hourly(orders, rangeOf('30d'))
    const peaks = [...hrs].sort((x, y) => y.orders - x.orders).slice(0, 3)
    // ---- combos: items bought together
    const pair = new Map<string, number>()
    for (const o of valid.slice(0, 1500)) {
      const ids = Array.from(new Set(o.lines.map((l) => l.productId))).sort()
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pair.set(ids[i] + '|' + ids[j], (pair.get(ids[i] + '|' + ids[j]) || 0) + 1)
    }
    const combos = [...pair.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, n]) => {
      const [p1, p2] = k.split('|').map((id) => products.find((p) => p.id === id)!)
      const price = Math.floor(((p1?.price || 0) + (p2?.price || 0)) * 0.9 / 10) * 10 + 9
      const cost = recipeCost(p1, ingredients) + recipeCost(p2, ingredients)
      return { p1, p2, n, price, margin: price ? ((price / 1.0 - cost) / price) * 100 : 0 }
    }).filter((c) => c.p1 && c.p2)
    // ---- customers
    const withPhone = valid.filter((o) => o.customerId)
    const repeat = customers.filter((c) => c.visits >= 2).length
    const m30 = metrics(orders, expenses, rangeOf('30d'))
    const upiShare = m30.revenue ? ((m30.byPay.upi || 0) / m30.revenue) * 100 : 0
    // ---- wastage vs consumption (30d)
    const since = Date.now() - 30 * 864e5
    const waste = ingredients.map((i) => {
      const w = moves.filter((mv) => mv.ingredientId === i.id && mv.type === 'waste' && new Date(mv.at).getTime() > since).reduce((s, mv) => s + Math.abs(mv.qty), 0)
      const c = moves.filter((mv) => mv.ingredientId === i.id && mv.type === 'consume' && new Date(mv.at).getTime() > since).reduce((s, mv) => s + Math.abs(mv.qty), 0)
      return { i, w, c, pct: c ? (w / c) * 100 : w ? 100 : 0, value: w * i.costPerUnit }
    }).filter((x) => x.w > 0 && x.pct > 5).sort((x, y) => y.value - x.value)
    // ---- pricing
    const pricing = products.filter((p) => isLive(p) && p.recipe.length).map((p) => {
      const c = recipeCost(p, ingredients)
      const fc = (c / p.price) * 100
      const demand = ps.find((x) => x.id === p.id)?.qty || 0
      if (fc > 38) return { p, kind: 'raise', text: `Food cost is ${fc.toFixed(0)}%. A price of ${inr(Math.ceil(c / 0.33 / 10) * 10 - 1)} brings it near 33%.` }
      if (demand >= (best[2]?.qty || 9999) && fc < 30) return { p, kind: 'test', text: `High demand (${demand} in 14 days) and healthy ${(100 - fc).toFixed(0)}% margin — test +₹10.` }
      return null
    }).filter(Boolean).slice(0, 6) as { p: any; kind: string; text: string }[]
    // ---- daily summary
    const y = metrics(orders, expenses, rangeOf('yesterday'))
    const avg = m30.revenue / 30
    const summary = `Yesterday you made ${inr(y.revenue)} from ${y.orders} orders (avg bill ${inr(y.aov)}), which is ${avg ? (((y.revenue - avg) / avg) * 100).toFixed(0) : 0}% ${y.revenue >= avg ? 'above' : 'below'} your 30-day daily average of ${inr(avg)}. Gross margin was ${y.margin}%. ${best[0] ? `${best[0].name} is your top seller this fortnight.` : ''} Busiest hour: ${peaks[0]?.hour || '—'}. ${reorder.length ? `${reorder.length} ingredients need reordering to cover the next two days.` : 'Stock covers the next two days.'}`
    return { forecast, ordersF: Math.round(ordersF), reorder, best, slow, peaks, hrs, combos, repeat, withPhone: withPhone.length, upiShare, waste, pricing, summary, tomorrow }
  }, [orders, products, ingredients, expenses, moves, customers])

  const makePO = () => {
    const lines = a.reorder.slice(0, 12).map((x) => ({ ingredientId: x.i.id, qty: x.qty, cost: Math.round(x.qty * x.i.costPerUnit) }))
    savePO({ id: uid('po-'), no: (pos[0]?.no || 100) + 1, supplierId: suppliers[0].id, status: 'draft', at: new Date().toISOString(), note: 'AI forecast — needs approval', lines })
    toast('Draft PO created in Inventory → Purchase orders. Review and mark as ordered.')
  }

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title="AI business insights" sub="Forecasts and suggestions computed from your recorded sales, recipes and stock. These are recommendations only — nothing changes until an owner or manager approves it." />

      <Card className="mb-5 overflow-hidden bg-gradient-to-br from-forest-900 to-forest-700 p-6 text-cream-50">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.2em] text-momo-300"><Sparkles size={14} /> Daily business summary</div>
        <p className="mt-3 max-w-4xl font-display text-xl leading-relaxed">{a.summary}</p>
      </Card>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <H icon={<CalendarDays size={16} />} t={`Demand forecast · ${a.tomorrow.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}`} s={`≈ ${a.ordersF} orders expected (same-weekday trend, +10% buffer)`} />
          <Bars data={a.forecast.slice(0, 10).map((x) => ({ name: x.name, plates: x.qty }))} x="name" y="plates" horizontal money={false} h={320} color="#f2711c" />
        </Card>
        <Card className="p-5">
          <H icon={<Flame size={16} />} t="Peak hours (30 days)" s="Staff up and pre-fold momos before these" />
          {a.peaks.map((p, i) => <div key={p.hour} className="flex items-center justify-between border-b border-cream-200 py-2.5 last:border-0"><span className="font-semibold">{i + 1}. {p.hour}–{p.h + 1}:00</span><span className="text-sm">{p.orders} orders · {inr(p.sales)}</span></div>)}
          <div className="mt-4"><Bars data={a.hrs} x="hour" y="orders" money={false} h={150} color="#1c4d36" /></div>
        </Card>
      </div>

      <Card className="mt-5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <H icon={<PackageSearch size={16} />} t="Ingredient forecast & reorder recommendations" s="Quantity to buy so stock covers tomorrow’s forecast twice, plus your reorder level." />
          {canApprove ? <Btn disabled={!a.reorder.length} onClick={makePO}>Approve → create draft PO</Btn> : <Badge>Needs manager approval</Badge>}
        </div>
        <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {a.reorder.slice(0, 12).map((x) => (
            <div key={x.i.id} className="rounded-xl bg-cream-100 p-3 text-sm">
              <div className="flex justify-between font-semibold"><span>{x.i.name}</span><span className="text-momo-600">Buy {x.qty.toLocaleString('en-IN')} {x.i.unit}</span></div>
              <div className="text-xs text-forest-700/60">Stock {x.i.stock.toLocaleString('en-IN')} · tomorrow needs ~{x.need.toLocaleString('en-IN')} · {isFinite(x.days) ? x.days.toFixed(1) + ' days left' : 'no forecast use'}</div>
            </div>
          ))}
          {!a.reorder.length && <p className="text-sm text-forest-700/60">Stock covers forecast demand. 👍</p>}
        </div>
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <H icon={<TrendingUp size={16} />} t="Best sellers (14 days)" />
          {a.best.map((x, i) => <Row key={x.id} l={`${i + 1}. ${x.name}`} r={`${x.qty} · ${inr(x.sales)}`} />)}
        </Card>
        <Card className="p-5">
          <H icon={<Snail size={16} />} t="Slow-moving products" s="Consider a combo, a photo refresh, or replacing in the next launch cycle" />
          {a.slow.map((x) => <Row key={x.id} l={x.name} r={`${x.qty} sold`} />)}
        </Card>
        <Card className="p-5">
          <H icon={<Users size={16} />} t="Customer patterns" />
          <Row l="Repeat customers (2+ visits)" r={String(a.repeat)} />
          <Row l="Orders with a known customer" r={String(a.withPhone)} />
          <Row l="UPI share of revenue (30d)" r={a.upiShare.toFixed(0) + '%'} />
          <p className="mt-3 text-xs text-forest-700/70">Tip: ask for the mobile number on every bill — it powers loyalty, win-back offers and these insights.</p>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <H icon={<Utensils size={16} />} t="Suggested combo meals" s="Pairs customers already buy together, priced ~10% off" />
          {a.combos.map((c) => (
            <div key={c.p1.id + c.p2.id} className="mb-2 rounded-xl bg-momo-50 p-3 text-sm">
              <div className="font-semibold">{c.p1.name} + {c.p2.name}</div>
              <div className="text-xs text-forest-700/70">Bought together {c.n}× · combo at {inr(c.price)} · ~{c.margin.toFixed(0)}% margin</div>
            </div>
          ))}
        </Card>
        <Card className="p-5">
          <H icon={<Lightbulb size={16} />} t="Pricing suggestions" />
          {a.pricing.length ? a.pricing.map((x) => (
            <div key={x.p.id} className="mb-2 rounded-xl bg-cream-100 p-3 text-sm">
              <div className="flex items-center justify-between font-semibold"><span>{x.p.name} · {inr(x.p.price)}</span>
                {canApprove && x.kind === 'test' && <Btn size="sm" tone="soft" onClick={() => { saveProduct({ ...x.p, price: x.p.price + 10 }, 'Price test +₹10 (AI suggestion, approved)'); toast(`${x.p.name} → ${inr(x.p.price + 10)}`) }}>Approve +₹10</Btn>}
              </div>
              <div className="text-xs text-forest-700/70">{x.text}</div>
            </div>
          )) : <p className="text-sm text-forest-700/60">Prices look healthy against food cost.</p>}
        </Card>
        <Card className="p-5">
          <H icon={<Trash2 size={16} />} t="Unusual wastage (30 days)" s="Wastage above 5% of what was used" />
          {a.waste.length ? a.waste.map((x) => <Row key={x.i.id} l={x.i.name} r={`${x.pct.toFixed(0)}% · ${inr(x.value)}`} />) : <p className="text-sm text-forest-700/60">No unusual wastage recorded. Log wastage in Inventory to track it.</p>}
        </Card>
      </div>
      <p className="mt-6 flex items-center gap-2 text-xs text-forest-700/50"><Brain size={14} /> Models: weighted same-weekday moving average for demand, recipe explosion for ingredients, co-occurrence for combos. They improve as real sales replace the demo data.</p>
    </div>
  )
}

const H = ({ icon, t, s }: { icon: React.ReactNode; t: string; s?: string }) => (
  <div className="mb-3"><div className="flex items-center gap-2 font-display text-lg font-semibold"><span className="rounded-lg bg-momo-50 p-1.5 text-momo-600">{icon}</span>{t}</div>{s && <p className="mt-0.5 text-xs text-forest-700/60">{s}</p>}</div>
)
const Row = ({ l, r }: { l: string; r: string }) => <div className="flex justify-between border-b border-cream-200 py-2 text-sm last:border-0"><span>{l}</span><span className="font-semibold">{r}</span></div>
