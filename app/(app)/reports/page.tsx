'use client'
import { useMemo, useState } from 'react'
import { Download, Printer } from 'lucide-react'
import { useStore } from '@/lib/store'
import { categorySales, daily, hourly, inRange, metrics, productStats, rangeOf } from '@/lib/analytics'
import { downloadText, inr, orderTypeLabel, round2 } from '@/lib/utils'
import { Btn, Card, Field, Input, PageHeader, Stat, Tabs, cx } from '@/components/ui'
import { RangePicker } from '@/components/RangePicker'
import { Bars, Donut, SalesArea } from '@/components/charts'

export default function Reports() {
  const orders = useStore((s) => s.orders)
  const expenses = useStore((s) => s.expenses)
  const products = useStore((s) => s.products)
  const categories = useStore((s) => s.categories)
  const ingredients = useStore((s) => s.ingredients)
  const settings = useStore((s) => s.settings)
  const [tab, setTab] = useState<'sales' | 'pnl' | 'recon' | 'closing' | 'export'>('sales')
  const [preset, setPreset] = useState('30d')
  const [custom, setCustom] = useState({ from: '', to: '' })
  const r = useMemo(() => rangeOf(preset, custom), [preset, custom])
  const m = useMemo(() => metrics(orders, expenses, r), [orders, expenses, r])
  const ps = useMemo(() => productStats(orders, products, r), [orders, products, r])
  const byType = Object.keys(orderTypeLabel).map((t) => ({ name: orderTypeLabel[t], value: Math.round(m.list.filter((o) => o.type === t && o.status !== 'cancelled').reduce((s, o) => s + o.total, 0)) })).filter((x) => x.value)
  const expByCat = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of expenses) if (inRange(e.at, r)) map.set(e.category, (map.get(e.category) || 0) + e.amount)
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [expenses, r])

  const csv = (name: string, rows: (string | number)[][]) => downloadText(name, rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv')

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title="Reports" sub="Revenue, gross profit and estimated net profit are kept separate so you always know what you actually earned.">
        <RangePicker preset={preset} setPreset={setPreset} custom={custom} setCustom={setCustom} />
      </PageHeader>
      <div className="mb-5"><Tabs value={tab} onChange={(v) => setTab(v as any)} items={[{ id: 'sales', label: 'Sales' }, { id: 'pnl', label: 'Profit & loss' }, { id: 'recon', label: 'Cash & payment reconciliation' }, { id: 'closing', label: 'Daily closing' }, { id: 'export', label: 'Export data' }]} /></div>

      {tab === 'sales' && (
        <>
          <div className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-4">
            <Stat label="Revenue (incl. GST)" value={inr(m.revenue)} tone="momo" />
            <Stat label="Orders" value={m.orders} sub={`${m.cancelled} cancelled`} />
            <Stat label="Avg order value" value={inr(m.aov)} />
            <Stat label="Items sold" value={ps.reduce((s, x) => s + x.qty, 0)} />
          </div>
          <div className="grid gap-5 xl:grid-cols-3">
            <Card className="p-5 xl:col-span-2"><h3 className="mb-3 font-display text-lg font-semibold">Daily sales</h3><SalesArea data={daily(orders, r)} h={260} /></Card>
            <Card className="p-5"><h3 className="mb-3 font-display text-lg font-semibold">By order type</h3><Donut data={byType} /></Card>
            <Card className="p-5 xl:col-span-2"><h3 className="mb-3 font-display text-lg font-semibold">Peak hours (orders)</h3><Bars data={hourly(orders, r)} x="hour" y="orders" money={false} h={240} color="#1c4d36" /></Card>
            <Card className="p-5"><h3 className="mb-3 font-display text-lg font-semibold">By category</h3><Donut data={categorySales(orders, products, categories, r)} /></Card>
          </div>
          <Card className="mt-5 overflow-hidden">
            <div className="p-5 pb-2"><h3 className="font-display text-lg font-semibold">Product performance</h3></div>
            <table className="w-full text-sm">
              <thead className="bg-cream-100 text-left text-xs uppercase tracking-wider text-forest-700/70"><tr>{['#', 'Product', 'Qty', 'Sales', 'Share'].map((h) => <th key={h} className="px-4 py-2.5 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {ps.map((x, i) => {
                  const tot = ps.reduce((s, y) => s + y.sales, 0)
                  return (
                    <tr key={x.id} className="border-t border-cream-200">
                      <td className="px-4 py-2 text-forest-700/60">{i + 1}</td>
                      <td className="px-4 py-2 font-semibold">{x.name}</td>
                      <td className="px-4 py-2">{x.qty}</td>
                      <td className="px-4 py-2">{inr(x.sales)}</td>
                      <td className="px-4 py-2"><div className="flex items-center gap-2"><div className="h-2 w-32 rounded-full bg-cream-200"><div className="h-full rounded-full bg-momo-500" style={{ width: (tot ? (x.sales / tot) * 100 * 4 : 0) + '%', maxWidth: '100%' }} /></div>{tot ? ((x.sales / tot) * 100).toFixed(1) : 0}%</div></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Card>
        </>
      )}

      {tab === 'pnl' && (
        <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
          <Card className="p-6">
            <h3 className="font-display text-xl font-semibold">Profit & loss statement</h3>
            <p className="text-xs text-forest-700/60">{r.from.toLocaleDateString('en-IN')} – {r.to.toLocaleDateString('en-IN')}</p>
            <div className="mt-5 space-y-1 text-sm">
              <Line k="Gross revenue (collected, incl. GST)" v={m.revenue + m.refunds} />
              <Line k="Less: refunds" v={-m.refunds} />
              <Line k="Less: GST collected (payable)" v={-m.tax} />
              <Line k="Net sales" v={m.netSales} bold />
              <Line k="Less: food cost (recipe-based COGS)" v={-m.cogs} />
              <Line k="Gross profit" v={m.gross} bold tone sub={`${m.margin}% gross margin`} />
              <div className="pt-3 text-xs font-bold uppercase tracking-wider text-forest-700/60">Operating expenses</div>
              {expByCat.filter(([c]) => c !== 'Raw materials').map(([c, a]) => <Line key={c} k={c} v={-a} indent />)}
              <Line k="Estimated net profit" v={m.net} bold tone big />
            </div>
            <p className="mt-4 rounded-xl bg-cream-100 p-3 text-xs text-forest-700/70">Raw-material purchases ({inr(expByCat.find(([c]) => c === 'Raw materials')?.[1] || 0)}) are shown in Expenses but not subtracted again here, because food cost is already counted through recipes. If recipes are incomplete, food cost will be understated.</p>
          </Card>
          <div className="space-y-4">
            <Stat label="Revenue" value={inr(m.revenue)} tone="momo" sub="Money collected from customers" />
            <Stat label="Gross profit" value={inr(m.gross)} sub="Net sales − food cost" />
            <Stat label="Estimated net profit" value={inr(m.net)} tone={m.net >= 0 ? 'forest' : 'rose'} sub="Gross profit − operating expenses" />
            <Stat label="Food cost %" value={m.netSales ? ((m.cogs / m.netSales) * 100).toFixed(1) + '%' : '—'} sub="Healthy range: 28–35%" />
          </div>
        </div>
      )}

      {tab === 'recon' && <Recon />}
      {tab === 'closing' && <Closing />}

      {tab === 'export' && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            ['Orders', () => csv('orders.csv', [['Bill', 'Date', 'Type', 'Status', 'Pay status', 'Subtotal', 'Discount', 'GST', 'Total', 'COGS', 'Customer'], ...m.list.map((o) => [o.no, o.createdAt, o.type, o.status, o.payStatus, o.subtotal, o.discount, o.tax, o.total, o.cogs, o.customerName || ''])])],
            ['Order items', () => csv('order-items.csv', [['Bill', 'Date', 'Item', 'Variant', 'Add-ons', 'Qty', 'Unit price'], ...m.list.flatMap((o) => o.lines.map((l) => [o.no, o.createdAt, l.name, l.variant || '', l.addons.map((a) => a.name).join('|'), l.qty, l.price]))])],
            ['Menu & prices', () => csv('menu.csv', [['Name', 'Category', 'Price', 'Status', 'Available'], ...products.map((p) => [p.name, categories.find((c) => c.id === p.categoryId)?.name || '', p.price, p.status, p.available ? 'yes' : 'no'])])],
            ['Inventory', () => csv('inventory.csv', [['Ingredient', 'Unit', 'Stock', 'Reorder', 'Cost/unit', 'Value'], ...ingredients.map((i) => [i.name, i.unit, i.stock, i.reorderLevel, i.costPerUnit, round2(i.stock * i.costPerUnit)])])],
          ].map(([k, fn]: any) => (
            <Card key={k} className="p-5"><div className="font-semibold">{k}</div><p className="mb-3 text-xs text-forest-700/60">CSV · opens in Excel / Google Sheets</p><Btn tone="soft" onClick={fn}><Download size={16} /> Download</Btn></Card>
          ))}
        </div>
      )}
    </div>
  )
}

function Line({ k, v, bold, tone, big, indent, sub }: { k: string; v: number; bold?: boolean; tone?: boolean; big?: boolean; indent?: boolean; sub?: string }) {
  return (
    <div className={cx('flex items-baseline justify-between py-1.5', bold && 'border-t border-cream-300 pt-2 font-semibold', indent && 'pl-4 text-forest-700/80', big && 'text-lg')}>
      <span>{k}{sub && <span className="ml-2 text-xs font-normal text-forest-700/60">{sub}</span>}</span>
      <span className={cx(tone && (v >= 0 ? 'text-emerald-700' : 'text-rose-600'), big && 'font-display text-2xl')}>{inr(v)}</span>
    </div>
  )
}

function Recon() {
  const orders = useStore((s) => s.orders)
  const expenses = useStore((s) => s.expenses)
  const [opening, setOpening] = useState('2000')
  const [counted, setCounted] = useState('')
  const [upi, setUpi] = useState('')
  const [card, setCard] = useState('')
  const m = metrics(orders, expenses, rangeOf('today'))
  const cashRefunds = m.list.filter((o) => o.refund && o.payments.some((p) => p.method === 'cash')).reduce((s, o) => s + (o.refund?.amount || 0), 0)
  const expected = Number(opening || 0) + (m.byPay.cash || 0) - cashRefunds
  const diff = counted ? Number(counted) - expected : 0
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="p-6">
        <h3 className="font-display text-lg font-semibold">Cash drawer — today</h3>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Field label="Opening float (₹)"><Input value={opening} onChange={(e) => setOpening(e.target.value)} /></Field>
          <Field label="Counted cash (₹)"><Input value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="Count the drawer" /></Field>
        </div>
        <div className="mt-4 space-y-1 text-sm">
          <Line k="Opening float" v={Number(opening || 0)} />
          <Line k="Cash sales" v={m.byPay.cash || 0} />
          <Line k="Cash refunds" v={-cashRefunds} />
          <Line k="Expected in drawer" v={expected} bold />
        </div>
        {counted && <div className={cx('mt-4 rounded-2xl p-4 text-center font-semibold', Math.abs(diff) < 1 ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700')}>{Math.abs(diff) < 1 ? 'Drawer matches ✅' : `${diff > 0 ? 'Excess' : 'Short'} by ${inr(Math.abs(diff))}`}</div>}
      </Card>
      <Card className="p-6">
        <h3 className="font-display text-lg font-semibold">Digital payments — today</h3>
        <p className="text-xs text-forest-700/60">Enter the totals from your UPI app / card terminal settlement to match.</p>
        {[['UPI', m.byPay.upi || 0, upi, setUpi], ['Card', m.byPay.card || 0, card, setCard]].map(([k, sys, val, set]: any) => {
          const d = val ? Number(val) - sys : 0
          return (
            <div key={k} className="mt-4 grid grid-cols-[1fr_1fr_auto] items-end gap-3">
              <Field label={`${k} as per POS`}><Input disabled value={inr(sys)} /></Field>
              <Field label={`${k} as per settlement`}><Input value={val} onChange={(e) => set(e.target.value)} /></Field>
              <span className={cx('pb-2 text-sm font-semibold', !val ? 'text-forest-700/40' : Math.abs(d) < 1 ? 'text-emerald-700' : 'text-rose-600')}>{!val ? '—' : Math.abs(d) < 1 ? 'Matched' : (d > 0 ? '+' : '−') + inr(Math.abs(d))}</span>
            </div>
          )
        })}
      </Card>
    </div>
  )
}

function Closing() {
  const orders = useStore((s) => s.orders)
  const expenses = useStore((s) => s.expenses)
  const products = useStore((s) => s.products)
  const settings = useStore((s) => s.settings)
  const r = rangeOf('today')
  const m = metrics(orders, expenses, r)
  const top = productStats(orders, products, r).filter((x) => x.qty).slice(0, 5)
  return (
    <div className="grid gap-5 lg:grid-cols-[400px_1fr]">
      <Card className="p-0">
        <div className="print-area mx-auto max-w-[320px] bg-white p-5 font-mono text-[12px] leading-5">
          <div className="text-center font-bold">{settings.businessName}</div>
          <div className="text-center">DAILY CLOSING (Z) REPORT</div>
          <div className="text-center">{new Date().toLocaleString('en-IN')} · {settings.branch}</div>
          <div className="my-2 border-t border-dashed border-black/50" />
          {[['Orders', m.orders], ['Completed', m.completed], ['Cancelled', m.cancelled], ['Unpaid', m.unpaid]].map(([k, v]) => <div key={k as string} className="flex justify-between"><span>{k}</span><span>{v}</span></div>)}
          <div className="my-2 border-t border-dashed border-black/50" />
          {[['Gross revenue', m.revenue], ['GST', m.tax], ['Net sales', m.netSales], ['Cash', m.byPay.cash || 0], ['UPI', m.byPay.upi || 0], ['Card', m.byPay.card || 0], ['Refunds', m.refunds], ['Food cost', m.cogs], ['Gross profit', m.gross], ['Expenses', m.expenses]].map(([k, v]) => <div key={k as string} className="flex justify-between"><span>{k}</span><span>{inr(v as number, true)}</span></div>)}
          <div className="my-2 border-t border-dashed border-black/50" />
          <div>Top items:</div>
          {top.map((x) => <div key={x.id} className="flex justify-between"><span>{x.name}</span><span>{x.qty}</span></div>)}
        </div>
      </Card>
      <Card className="p-6">
        <h3 className="font-display text-lg font-semibold">Close the day</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-forest-700/80">
          <li>Settle all unpaid bills ({m.unpaid} open) from POS → Open bills.</li>
          <li>Count the cash drawer in the Reconciliation tab.</li>
          <li>Record wastage in Inventory so tomorrow’s food cost is accurate.</li>
          <li>Print this Z-report or save it as PDF.</li>
        </ol>
        <Btn className="mt-5" onClick={() => window.print()}><Printer size={16} /> Print / save PDF</Btn>
        <p className="mt-3 text-xs text-forest-700/60">Closing time configured: {settings.closeTime}. The report is generated from live data whenever you open this tab.</p>
      </Card>
    </div>
  )
}
