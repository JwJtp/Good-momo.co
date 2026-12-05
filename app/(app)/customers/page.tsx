'use client'
import { useMemo, useState } from 'react'
import { Gift, MessageCircle, Plus, Search, Star } from 'lucide-react'
import { useStore } from '@/lib/store'
import type { Coupon, Customer } from '@/lib/types'
import { fmtDate, inr, uid } from '@/lib/utils'
import { Badge, Btn, Card, Field, Input, Modal, PageHeader, Select, Stat, Tabs, Textarea, Toggle, cx } from '@/components/ui'

function segmentOf(c: Customer, last?: string) {
  if (c.totalSpent >= 3000) return 'VIP'
  if (last && Date.now() - new Date(last).getTime() > 14 * 864e5) return 'Lapsed'
  if (c.visits >= 4) return 'Regular'
  return 'New'
}
const segTone: Record<string, string> = { VIP: 'bg-momo-500 text-white', Regular: 'bg-forest-100 text-forest-800', New: 'bg-sky-50 text-sky-700', Lapsed: 'bg-rose-50 text-rose-700' }

export default function Customers() {
  const [tab, setTab] = useState<'list' | 'loyalty' | 'campaigns'>('list')
  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title="Customers & loyalty" sub="Profiles build automatically from the mobile number entered at billing." />
      <div className="mb-5"><Tabs value={tab} onChange={(v) => setTab(v as any)} items={[{ id: 'list', label: 'Customers' }, { id: 'loyalty', label: 'Loyalty & coupons' }, { id: 'campaigns', label: 'WhatsApp campaigns' }]} /></div>
      {tab === 'list' && <ListTab />}
      {tab === 'loyalty' && <LoyaltyTab />}
      {tab === 'campaigns' && <CampaignTab />}
    </div>
  )
}

function useLastOrder() {
  const orders = useStore((s) => s.orders)
  return useMemo(() => {
    const m = new Map<string, string>()
    for (const o of orders) if (o.customerId && (!m.has(o.customerId) || m.get(o.customerId)! < o.createdAt)) m.set(o.customerId, o.createdAt)
    return m
  }, [orders])
}

function ListTab() {
  const customers = useStore((s) => s.customers)
  const orders = useStore((s) => s.orders)
  const saveCustomer = useStore((s) => s.saveCustomer)
  const last = useLastOrder()
  const [q, setQ] = useState('')
  const [seg, setSeg] = useState('all')
  const [sel, setSel] = useState<Customer | null>(null)
  const list = customers
    .map((c) => ({ c, seg: segmentOf(c, last.get(c.id)), last: last.get(c.id) }))
    .filter((x) => (seg === 'all' || x.seg === seg) && (!q || x.c.name.toLowerCase().includes(q.toLowerCase()) || x.c.phone.includes(q)))
    .sort((a, b) => b.c.totalSpent - a.c.totalSpent)
  const counts = ['VIP', 'Regular', 'New', 'Lapsed'].map((s) => [s, customers.filter((c) => segmentOf(c, last.get(c.id)) === s).length] as const)
  const hist = sel ? orders.filter((o) => o.customerId === sel.id) : []
  const fav = useMemo(() => {
    const m = new Map<string, number>()
    for (const o of hist) for (const l of o.lines) m.set(l.name, (m.get(l.name) || 0) + l.qty)
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
  }, [hist])

  return (
    <>
      <div className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-4">
        {counts.map(([s, n]) => <button key={s} onClick={() => setSeg(seg === s ? 'all' : s)} className="text-left"><Stat label={s} value={n} tone={s === 'VIP' ? 'momo' : s === 'Lapsed' ? 'rose' : 'forest'} sub={seg === s ? 'Filtering ✓' : 'Tap to filter'} /></button>)}
      </div>
      <Card className="mb-4 flex gap-2 p-4">
        <div className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-forest-700/50" /><Input className="pl-9" placeholder="Name or mobile" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Btn tone="dark" onClick={() => setSel({ id: uid('cu-'), name: '', phone: '', points: 0, totalSpent: 0, visits: 0, notes: '', optIn: false, createdAt: new Date().toISOString() })}><Plus size={16} /> Customer</Btn>
      </Card>
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-cream-100 text-left text-xs uppercase tracking-wider text-forest-700/70"><tr>{['Customer', 'Segment', 'Visits', 'Total spent', 'Points', 'Last order', 'WhatsApp'].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {list.map(({ c, seg, last }) => (
              <tr key={c.id} onClick={() => setSel(c)} className="cursor-pointer border-t border-cream-200 hover:bg-cream-50">
                <td className="px-4 py-2.5"><div className="font-semibold">{c.name}</div><div className="text-xs text-forest-700/60">{c.phone}</div></td>
                <td className="px-4 py-2.5"><Badge className={segTone[seg]}>{seg}</Badge></td>
                <td className="px-4 py-2.5">{c.visits}</td>
                <td className="px-4 py-2.5 font-semibold">{inr(c.totalSpent)}</td>
                <td className="px-4 py-2.5"><span className="flex items-center gap-1"><Star size={12} className="text-momo-500" />{c.points}</span></td>
                <td className="px-4 py-2.5">{last ? fmtDate(last) : '—'}</td>
                <td className="px-4 py-2.5">{c.optIn ? <Badge className="bg-emerald-50 text-emerald-700">Opted in</Badge> : <Badge>No consent</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Modal open={!!sel} onClose={() => setSel(null)} wide title={sel?.name || 'New customer'} footer={<Btn disabled={!sel?.name || !sel?.phone} onClick={() => { saveCustomer(sel!); setSel(null) }}>Save</Btn>}>
        {sel && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Name"><Input value={sel.name} onChange={(e) => setSel({ ...sel, name: e.target.value })} /></Field>
              <Field label="Mobile"><Input value={sel.phone} onChange={(e) => setSel({ ...sel, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} /></Field>
              <Field label="Birthday"><Input type="date" value={sel.birthday || ''} onChange={(e) => setSel({ ...sel, birthday: e.target.value })} /></Field>
              <Field label="Points"><Input type="number" value={sel.points} onChange={(e) => setSel({ ...sel, points: Number(e.target.value) })} /></Field>
              <Field label="Preferences & notes" className="col-span-2"><Textarea value={sel.notes} onChange={(e) => setSel({ ...sel, notes: e.target.value })} placeholder="e.g. Jain, extra spicy, allergic to peanuts" /></Field>
              <div className="col-span-2"><Toggle on={sel.optIn} onChange={(v) => setSel({ ...sel, optIn: v })} label="Customer agreed to receive WhatsApp offers" /></div>
            </div>
            <div>
              <div className="grid grid-cols-3 gap-2">
                <Stat label="Spent" value={inr(sel.totalSpent)} />
                <Stat label="Visits" value={sel.visits} />
                <Stat label="Points" value={sel.points} tone="momo" />
              </div>
              <div className="mt-4 text-xs font-bold uppercase tracking-wider text-forest-700/60">Favourites</div>
              <div className="mt-1 flex flex-wrap gap-2">{fav.length ? fav.map(([n, q]) => <Badge key={n}>{n} × {q}</Badge>) : <span className="text-sm text-forest-700/60">No orders yet</span>}</div>
              <div className="mt-4 text-xs font-bold uppercase tracking-wider text-forest-700/60">Order history</div>
              <div className="mt-1 max-h-48 overflow-y-auto text-sm">{hist.slice(0, 30).map((o) => <div key={o.id} className="flex justify-between border-b border-cream-200 py-1.5"><span>#{o.no} · {fmtDate(o.createdAt)}</span><b>{inr(o.total)}</b></div>)}</div>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}

function LoyaltyTab() {
  const settings = useStore((s) => s.settings)
  const saveSettings = useStore((s) => s.saveSettings)
  const coupons = useStore((s) => s.coupons)
  const saveCoupon = useStore((s) => s.saveCoupon)
  const [c, setC] = useState<Coupon | null>(null)
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="p-5">
        <h3 className="font-display text-lg font-semibold">Loyalty rules</h3>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Field label="Points earned per ₹100"><Input type="number" value={settings.pointsPer100} onChange={(e) => saveSettings({ pointsPer100: Number(e.target.value) })} /></Field>
          <Field label="Redemption value"><Input disabled value="100 pts = ₹50 off" /></Field>
        </div>
        <ul className="mt-4 space-y-2 text-sm text-forest-700/80">
          <li className="flex gap-2"><Gift size={16} className="text-momo-500" /> Points are added automatically when a bill with a mobile number is paid.</li>
          <li className="flex gap-2"><Gift size={16} className="text-momo-500" /> Cashiers redeem points from the customer chip on the POS cart.</li>
          <li className="flex gap-2"><Gift size={16} className="text-momo-500" /> Referral reward: create a coupon per referrer (e.g. REF-AARAV) and track uses in Orders.</li>
        </ul>
      </Card>
      <Card className="p-5">
        <div className="flex items-center justify-between"><h3 className="font-display text-lg font-semibold">Coupons</h3><Btn size="sm" onClick={() => setC({ code: '', type: 'pct', value: 10, active: true, note: '' })}><Plus size={14} /> Coupon</Btn></div>
        <div className="mt-3 space-y-2">
          {coupons.map((x) => (
            <div key={x.code} className="flex items-center gap-3 rounded-xl bg-cream-100 px-3 py-2">
              <span className="font-mono font-bold">{x.code}</span>
              <span className="text-sm">{x.type === 'pct' ? x.value + '% off' : inr(x.value) + ' off'}</span>
              <span className="text-xs text-forest-700/60">{x.note}</span>
              <span className="ml-auto"><Toggle on={x.active} onChange={(v) => saveCoupon({ ...x, active: v })} /></span>
            </div>
          ))}
        </div>
      </Card>
      <Modal open={!!c} onClose={() => setC(null)} title="Coupon" footer={<Btn disabled={!c?.code} onClick={() => { saveCoupon(c!); setC(null) }}>Save</Btn>}>
        {c && <div className="grid grid-cols-2 gap-3">
          <Field label="Code"><Input value={c.code} onChange={(e) => setC({ ...c, code: e.target.value.toUpperCase().replace(/\s/g, '') })} /></Field>
          <Field label="Type"><Select value={c.type} onChange={(e) => setC({ ...c, type: e.target.value as any })}><option value="pct">Percent</option><option value="flat">Flat ₹</option></Select></Field>
          <Field label="Value"><Input type="number" value={c.value} onChange={(e) => setC({ ...c, value: Number(e.target.value) })} /></Field>
          <Field label="Note"><Input value={c.note} onChange={(e) => setC({ ...c, note: e.target.value })} /></Field>
        </div>}
      </Modal>
    </div>
  )
}

function CampaignTab() {
  const customers = useStore((s) => s.customers)
  const settings = useStore((s) => s.settings)
  const last = useLastOrder()
  const [seg, setSeg] = useState('all')
  const [msg, setMsg] = useState(`Hi {name}! 🥟 New at ${settings.businessName}: our Ragi & Jowar millet momos. Show this message for 10% off this week. Reply STOP to opt out.`)
  const audience = customers.filter((c) => c.optIn && (seg === 'all' || segmentOf(c, last.get(c.id)) === seg || (seg === 'Birthday' && c.birthday && new Date(c.birthday).getMonth() === new Date().getMonth())))
  const skipped = customers.filter((c) => !c.optIn).length
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <Card className="p-5">
        <h3 className="font-display text-lg font-semibold">Compose</h3>
        <div className="mt-4 grid gap-3">
          <Field label="Audience"><Select value={seg} onChange={(e) => setSeg(e.target.value)}><option value="all">All opted-in customers</option><option>VIP</option><option>Regular</option><option>New</option><option>Lapsed</option><option>Birthday</option></Select></Field>
          <div className="flex flex-wrap gap-2">
            {[['Launch', `Hi {name}! 🎉 Just launched at ${settings.businessName}: Cheese Corn Jowar momos. Come taste them first! Reply STOP to opt out.`], ['Win back', `Hi {name}, we miss you! 🥟 Here’s ₹50 off your next order with code MOMO50. Reply STOP to opt out.`], ['Birthday', `Happy birthday {name}! 🎂 Your treat: a free Cucumber Mint Cooler with any order this week. Reply STOP to opt out.`]].map(([k, v]) => <Btn key={k} tone="soft" size="sm" onClick={() => setMsg(v)}>{k}</Btn>)}
          </div>
          <Field label="Message (use {name})"><Textarea value={msg} onChange={(e) => setMsg(e.target.value)} className="min-h-[140px]" /></Field>
          <p className="text-xs text-forest-700/60">Only customers who opted in are listed ({skipped} without consent are excluded). Every message includes opt-out text. For automated bulk sending, connect the WhatsApp Business API in Settings.</p>
        </div>
      </Card>
      <Card className="p-5">
        <h3 className="font-display text-lg font-semibold">Send to {audience.length} customers</h3>
        <div className="mt-3 max-h-[440px] space-y-2 overflow-y-auto">
          {audience.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-xl bg-cream-100 px-3 py-2 text-sm">
              <span className="flex-1"><b>{c.name}</b> <span className="text-forest-700/60">{c.phone}</span></span>
              <a href={`https://wa.me/91${c.phone.slice(-10)}?text=${encodeURIComponent(msg.replace(/\{name\}/g, c.name.split(' ')[0]))}`} target="_blank" rel="noreferrer"><Btn size="sm" tone="soft"><MessageCircle size={14} /> Send</Btn></a>
            </div>
          ))}
          {!audience.length && <p className="py-8 text-center text-sm text-forest-700/60">No opted-in customers in this segment.</p>}
        </div>
      </Card>
    </div>
  )
}
