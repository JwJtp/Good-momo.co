'use client'
import { useMemo, useState } from 'react'
import { Download, Search } from 'lucide-react'
import { useStore } from '@/lib/store'
import type { Order, OrderStatus } from '@/lib/types'
import { downloadText, fmtDateTime, fmtTime, inr, orderTypeLabel, statusTone } from '@/lib/utils'
import { inRange, rangeOf } from '@/lib/analytics'
import { Badge, Btn, Card, Empty, Input, Modal, PageHeader, Select, Textarea, cx } from '@/components/ui'
import { RangePicker } from '@/components/RangePicker'
import { OrderDetail } from '@/components/OrderDetail'

export default function Orders() {
  const orders = useStore((s) => s.orders)
  const tables = useStore((s) => s.tables)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [type, setType] = useState('all')
  const [pay, setPay] = useState('all')
  const [preset, setPreset] = useState('7d')
  const [custom, setCustom] = useState({ from: '', to: '' })
  const [openId, setOpenId] = useState<string | null>(null)
  const [limit, setLimit] = useState(60)

  const r = useMemo(() => rangeOf(preset, custom), [preset, custom])
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return orders.filter((o) =>
      inRange(o.createdAt, r) &&
      (status === 'all' || o.status === status) &&
      (type === 'all' || o.type === type) &&
      (pay === 'all' || o.payStatus === pay) &&
      (!s || String(o.no) === s.replace('#', '') || o.phone?.includes(s) || o.customerName?.toLowerCase().includes(s)),
    )
  }, [orders, r, status, type, pay, q])

  const exportCSV = () => {
    const rows = [['Bill', 'Date', 'Type', 'Status', 'Payment', 'Methods', 'Subtotal', 'Discount', 'GST', 'Total', 'Customer', 'Phone']]
    for (const o of list) rows.push([String(o.no), o.createdAt, o.type, o.status, o.payStatus, o.payments.map((p) => `${p.method}:${p.amount}`).join('|'), String(o.subtotal), String(o.discount), String(o.tax), String(o.total), o.customerName || '', o.phone || ''])
    downloadText(`orders-${preset}.csv`, rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv')
  }
  const open = orders.find((o) => o.id === openId) || null

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title="Orders" sub="Look up any previous bill, track takeaway & delivery, settle, cancel, refund or reprint.">
        <Btn tone="ghost" onClick={exportCSV}><Download size={16} /> Export CSV</Btn>
      </PageHeader>
      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-forest-700/50" />
            <Input placeholder="Bill no, phone or name" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-40">
            <option value="all">All statuses</option>{['new', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'].map((s) => <option key={s}>{s}</option>)}
          </Select>
          <Select value={type} onChange={(e) => setType(e.target.value)} className="w-36">
            <option value="all">All types</option>{Object.entries(orderTypeLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Select value={pay} onChange={(e) => setPay(e.target.value)} className="w-36">
            <option value="all">Any payment</option><option value="paid">Paid</option><option value="unpaid">Unpaid</option><option value="refunded">Refunded</option>
          </Select>
        </div>
        <div className="mt-3"><RangePicker preset={preset} setPreset={setPreset} custom={custom} setCustom={setCustom} /></div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cream-100 text-left text-xs uppercase tracking-wider text-forest-700/70">
              <tr>{['Bill', 'Time', 'Type', 'Customer', 'Items', 'Status', 'Payment', 'Total'].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {list.slice(0, limit).map((o) => (
                <tr key={o.id} onClick={() => setOpenId(o.id)} className="cursor-pointer border-t border-cream-200 hover:bg-momo-50/50">
                  <td className="px-4 py-3 font-mono font-semibold">#{o.no}{o.sample && <span className="ml-1 text-[10px] text-forest-700/40">demo</span>}</td>
                  <td className="px-4 py-3 text-forest-700/80">{fmtDateTime(o.createdAt)}</td>
                  <td className="px-4 py-3">{orderTypeLabel[o.type]}{o.tableId ? ` · ${tables.find((t) => t.id === o.tableId)?.name}` : ''}</td>
                  <td className="px-4 py-3">{o.customerName || <span className="text-forest-700/40">Walk-in</span>}</td>
                  <td className="px-4 py-3">{o.lines.reduce((s, l) => s + l.qty, 0)}</td>
                  <td className="px-4 py-3"><Badge className={statusTone[o.status]}>{o.status}</Badge></td>
                  <td className="px-4 py-3"><Badge className={o.payStatus === 'paid' ? 'bg-emerald-50 text-emerald-700' : o.payStatus === 'refunded' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}>{o.payStatus}{o.payments.length ? ' · ' + o.payments.map((p) => p.method).join('+') : ''}</Badge></td>
                  <td className="px-4 py-3 text-right font-semibold">{inr(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!list.length && <Empty title="No orders match" sub="Try a wider date range or clear filters." />}
        {list.length > limit && <div className="border-t border-cream-200 p-3 text-center"><Btn tone="ghost" size="sm" onClick={() => setLimit(limit + 100)}>Show more ({list.length - limit} left)</Btn></div>}
      </Card>

      {open && <OrderDetail order={open} onClose={() => setOpenId(null)} />}
    </div>
  )
}

