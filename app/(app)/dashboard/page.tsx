'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Ban, CheckCircle2, Clock, IndianRupee, Receipt, ShoppingBag, TrendingUp, Wallet, Target } from 'lucide-react'
import { useMe, useStore } from '@/lib/store'
import { categorySales, daily, metrics, monthly, productStats, rangeOf, weekly } from '@/lib/analytics'
import { fmtTime, inr, orderTypeLabel, statusTone } from '@/lib/utils'
import { Badge, Card, PageHeader, Stat, Tabs, cx } from '@/components/ui'
import { RangePicker } from '@/components/RangePicker'
import { Bars, Donut, SalesArea } from '@/components/charts'
import { RobotWelcome } from '@/components/brand'

export default function Dashboard() {
  const me = useMe()!
  const orders = useStore((s) => s.orders)
  const expenses = useStore((s) => s.expenses)
  const products = useStore((s) => s.products)
  const categories = useStore((s) => s.categories)
  const ingredients = useStore((s) => s.ingredients)
  const settings = useStore((s) => s.settings)
  const [preset, setPreset] = useState('today')
  const [custom, setCustom] = useState({ from: '', to: '' })
  const [trend, setTrend] = useState<'daily' | 'weekly' | 'monthly'>('daily')

  const r = useMemo(() => rangeOf(preset, custom), [preset, custom])
  const prevR = useMemo(() => {
    const span = r.to.getTime() - r.from.getTime()
    return { from: new Date(r.from.getTime() - span - 1), to: new Date(r.from.getTime() - 1) }
  }, [r])
  const m = useMemo(() => metrics(orders, expenses, r), [orders, expenses, r])
  const pm = useMemo(() => metrics(orders, expenses, prevR), [orders, expenses, prevR])
  const today = useMemo(() => metrics(orders, expenses, rangeOf('today')), [orders, expenses])
  const trendData = useMemo(() => (trend === 'daily' ? daily(orders, preset === 'today' || preset === 'yesterday' ? rangeOf('30d') : r) : trend === 'weekly' ? weekly(orders) : monthly(orders)), [orders, r, trend, preset])
  const top = useMemo(() => productStats(orders, products, r).filter((x) => x.qty > 0), [orders, products, r])
  const cats = useMemo(() => categorySales(orders, products, categories, r), [orders, products, categories, r])
  const low = ingredients.filter((i) => i.stock <= i.reorderLevel)
  const recent = orders.slice(0, 7)
  const change = pm.revenue ? ((m.revenue - pm.revenue) / pm.revenue) * 100 : 0
  const goal = Math.min(100, (today.revenue / settings.dailyTarget) * 100)

  return (
    <div className="mx-auto max-w-[1500px]">
      <div className="mb-6 grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Card className="relative overflow-hidden bg-[#fbf3e6]">
          <RobotWelcome name={me.name} height={340} />
          <div className="pointer-events-none absolute left-6 top-6 hidden max-w-[220px] sm:block">
            <div className="text-[11px] font-bold uppercase tracking-[.2em] text-forest-700/60">{new Date().toLocaleDateString('en-IN', { weekday: 'long' })}</div>
            <div className="font-display text-2xl font-semibold leading-tight text-forest-900">Good to see you, {me.name.split(' ')[0]}.</div>
          </div>
        </Card>
        <Card className="flex flex-col justify-between bg-forest-900 p-6 text-cream-50">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.2em] text-momo-300"><Target size={14} /> Today’s sales target</div>
            <div className="mt-3 font-display text-5xl font-semibold">{inr(today.revenue)}</div>
            <div className="mt-1 text-sm text-cream-100/70">of {inr(settings.dailyTarget)} goal · {today.orders} orders · avg {inr(today.aov)}</div>
            <div className="mt-5 h-3 overflow-hidden rounded-full bg-forest-800">
              <div className="h-full rounded-full bg-gradient-to-r from-momo-500 to-momo-300 transition-all" style={{ width: goal + '%' }} />
            </div>
            <div className="mt-2 flex justify-between text-xs text-cream-100/60"><span>{Math.round(goal)}% reached</span><span>{inr(Math.max(0, settings.dailyTarget - today.revenue))} to go</span></div>
          </div>
          <div className="mt-6 grid grid-cols-3 gap-2 text-center">
            {(['cash', 'upi', 'card'] as const).map((k) => (
              <div key={k} className="rounded-2xl bg-forest-800/80 p-3">
                <div className="text-[10px] font-bold uppercase tracking-widest text-cream-100/60">{k}</div>
                <div className="mt-1 font-semibold">{inr(today.byPay[k] || 0)}</div>
              </div>
            ))}
          </div>
          <Link href="/pos" className="mt-4 rounded-2xl bg-momo-500 py-3 text-center font-semibold text-white hover:bg-momo-600">Open POS billing →</Link>
        </Card>
      </div>

      <PageHeader title="Business overview" sub="Revenue includes GST. Gross profit = net sales − recipe food cost. Net profit also subtracts operating expenses.">
        <RangePicker preset={preset} setPreset={setPreset} custom={custom} setCustom={setCustom} />
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Total revenue" value={inr(m.revenue)} icon={<IndianRupee size={16} />} tone="momo"
          sub={<span className={cx('inline-flex items-center gap-1 font-semibold', change >= 0 ? 'text-emerald-700' : 'text-rose-600')}>{change >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{Math.abs(change).toFixed(1)}% vs previous period</span>} />
        <Stat label="Orders" value={m.orders} icon={<ShoppingBag size={16} />} sub={`${m.completed} completed`} />
        <Stat label="Avg order value" value={inr(m.aov)} icon={<Receipt size={16} />} sub={`prev ${inr(pm.aov)}`} />
        <Stat label="Gross profit" value={inr(m.gross)} icon={<TrendingUp size={16} />} sub={`${m.margin}% margin · food cost ${inr(m.cogs)}`} />
        <Stat label="Est. net profit" value={inr(m.net)} icon={<Wallet size={16} />} tone={m.net >= 0 ? 'forest' : 'rose'} sub={`after ${inr(m.expenses)} expenses`} />
        <Stat label="Expenses" value={inr(m.expenses)} icon={<Wallet size={16} />} tone="rose" sub="incl. raw materials" />
        <Stat label="Completed" value={m.completed} icon={<CheckCircle2 size={16} />} tone="forest" />
        <Stat label="Pending" value={m.pending} icon={<Clock size={16} />} tone="sky" sub={`${m.unpaid} unpaid`} />
        <Stat label="Cancelled" value={m.cancelled} icon={<Ban size={16} />} tone="rose" />
        <Stat label="Net sales (ex-GST)" value={inr(m.netSales)} sub={`GST collected ${inr(m.tax)}`} />
        <Stat label="Refunds" value={inr(m.refunds)} tone="rose" />
        <Stat label="Low-stock items" value={low.length} icon={<AlertTriangle size={16} />} tone={low.length ? 'momo' : 'forest'} sub={<Link href="/inventory" className="font-semibold text-momo-600">Reorder →</Link>} />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold">Sales trend</h3>
            <Tabs value={trend} onChange={(v) => setTrend(v as any)} items={[{ id: 'daily', label: 'Daily' }, { id: 'weekly', label: 'Weekly' }, { id: 'monthly', label: 'Monthly' }]} />
          </div>
          <SalesArea data={trendData} x={trend === 'daily' ? 'day' : trend === 'weekly' ? 'week' : 'month'} h={260} />
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-display text-lg font-semibold">Category-wise sales</h3>
          {cats.length ? <Donut data={cats} /> : <p className="py-16 text-center text-sm text-forest-700/60">No sales in this range yet.</p>}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <h3 className="mb-3 font-display text-lg font-semibold">Product performance</h3>
          <Bars data={top.slice(0, 8).map((x) => ({ name: x.name, sales: Math.round(x.sales) }))} x="name" y="sales" horizontal h={300} color="#f2711c" />
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-display text-lg font-semibold">Payment-wise collection</h3>
          <Donut data={[{ name: 'UPI', value: Math.round(m.byPay.upi || 0), color: '#1c4d36' }, { name: 'Cash', value: Math.round(m.byPay.cash || 0), color: '#f2711c' }, { name: 'Card', value: Math.round(m.byPay.card || 0), color: '#c99a2e' }].filter((x) => x.value)} />
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <h3 className="mb-3 font-display text-lg font-semibold">Best sellers</h3>
          {top.slice(0, 6).map((x, i) => (
            <div key={x.id} className="flex items-center gap-3 border-b border-cream-200 py-2.5 last:border-0">
              <span className={cx('grid h-7 w-7 place-items-center rounded-lg text-xs font-bold', i < 3 ? 'bg-momo-500 text-white' : 'bg-cream-200')}>{i + 1}</span>
              <span className="flex-1 text-sm font-semibold">{x.name}</span>
              <span className="text-xs text-forest-700/60">{x.qty} sold</span>
              <span className="w-20 text-right text-sm font-semibold">{inr(x.sales)}</span>
            </div>
          ))}
          {!top.length && <p className="py-8 text-center text-sm text-forest-700/60">No sales in this range.</p>}
        </Card>
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between"><h3 className="font-display text-lg font-semibold">Low-stock ingredients</h3><Link href="/inventory" className="text-xs font-semibold text-momo-600">Inventory →</Link></div>
          {low.length ? low.slice(0, 7).map((i) => (
            <div key={i.id} className="mb-2.5">
              <div className="flex justify-between text-sm"><span className="font-semibold">{i.name}</span><span className="text-rose-600">{i.stock.toLocaleString()} {i.unit}</span></div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream-200"><div className="h-full rounded-full bg-rose-500" style={{ width: Math.min(100, (i.stock / i.reorderLevel) * 100) + '%' }} /></div>
            </div>
          )) : <p className="py-8 text-center text-sm text-forest-700/60">All ingredients are above reorder level. ✅</p>}
        </Card>
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between"><h3 className="font-display text-lg font-semibold">Recent transactions</h3><Link href="/orders" className="text-xs font-semibold text-momo-600">All orders →</Link></div>
          {recent.map((o) => (
            <div key={o.id} className="flex items-center gap-3 border-b border-cream-200 py-2 last:border-0">
              <span className="w-12 font-mono text-xs text-forest-700/60">#{o.no}</span>
              <div className="flex-1">
                <div className="text-sm font-semibold">{orderTypeLabel[o.type]}</div>
                <div className="text-[11px] text-forest-700/60">{fmtTime(o.createdAt)} · {o.payments.map((p) => p.method).join('+') || 'unpaid'}</div>
              </div>
              <Badge className={statusTone[o.status]}>{o.status}</Badge>
              <span className="w-16 text-right text-sm font-semibold">{inr(o.total)}</span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}
