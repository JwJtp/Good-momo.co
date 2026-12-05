'use client'
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Bell, Database, Download, Printer, Store, Upload } from 'lucide-react'
import { useStore } from '@/lib/store'
import { downloadText, fmtDateTime, isLive } from '@/lib/utils'
import { Badge, Btn, Card, Field, Input, Modal, PageHeader, Tabs, Textarea, Toggle } from '@/components/ui'

export default function SettingsPage() {
  const [tab, setTab] = useState<'business' | 'qr' | 'branches' | 'notifications' | 'data'>('business')
  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader title="Settings" sub="Business details, GST, QR codes, branches, notifications and data." />
      <div className="mb-5"><Tabs value={tab} onChange={(v) => setTab(v as any)} items={[{ id: 'business', label: 'Business & GST' }, { id: 'qr', label: 'QR codes' }, { id: 'branches', label: 'Branches' }, { id: 'notifications', label: 'Notifications' }, { id: 'data', label: 'Data & backup' }]} /></div>
      {tab === 'business' && <Business />}
      {tab === 'qr' && <QRTab />}
      {tab === 'branches' && <Branches />}
      {tab === 'notifications' && <Notifications />}
      {tab === 'data' && <DataTab />}
    </div>
  )
}

function Business() {
  const s = useStore((x) => x.settings)
  const save = useStore((x) => x.saveSettings)
  const toast = useStore((x) => x.toast)
  const [f, setF] = useState(s)
  return (
    <Card className="p-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Business name"><Input value={f.businessName} onChange={(e) => setF({ ...f, businessName: e.target.value })} /></Field>
        <Field label="Tagline"><Input value={f.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} /></Field>
        <Field label="Phone"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Address" className="md:col-span-2"><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
        <Field label="GSTIN"><Input value={f.gstin} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} /></Field>
        <Field label="GST rate %" hint="Restaurants (non-AC, no ITC) usually charge 5%. Split equally into CGST + SGST on bills."><Input type="number" step="0.5" value={f.taxRate} onChange={(e) => setF({ ...f, taxRate: Number(e.target.value) })} /></Field>
        <Field label="Daily sales target (₹)"><Input type="number" value={f.dailyTarget} onChange={(e) => setF({ ...f, dailyTarget: Number(e.target.value) })} /></Field>
        <Field label="Business hours"><div className="flex gap-2"><Input type="time" value={f.openTime} onChange={(e) => setF({ ...f, openTime: e.target.value })} /><Input type="time" value={f.closeTime} onChange={(e) => setF({ ...f, closeTime: e.target.value })} /></div></Field>
        <Field label="Receipt footer" className="md:col-span-3"><Textarea value={f.receiptFooter} onChange={(e) => setF({ ...f, receiptFooter: e.target.value })} /></Field>
        <div className="md:col-span-3"><Toggle on={f.whatsapp} onChange={(v) => setF({ ...f, whatsapp: v })} label="WhatsApp Business notifications (bill share, order ready) — requires WhatsApp Business API credentials on the server" /></div>
      </div>
      <Btn className="mt-6" onClick={() => { save(f); toast('Settings saved') }}>Save settings</Btn>
    </Card>
  )
}

function QRTab() {
  const tables = useStore((s) => s.tables)
  const [codes, setCodes] = useState<Record<string, string>>({})
  const [origin, setOrigin] = useState('')
  useEffect(() => {
    const o = window.location.origin
    setOrigin(o)
    Promise.all([...tables.map((t) => t.id), 'takeaway'].map(async (id) => [id, await QRCode.toDataURL(`${o}/qr?table=${id}`, { margin: 1, width: 300, color: { dark: '#0d2a1c', light: '#ffffff' } })] as const)).then((e) => setCodes(Object.fromEntries(e)))
  }, [tables])
  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-forest-700/70">Print and stick these on tables. Scanning opens the live menu for that table; orders go straight to the kitchen.</p>
        <Btn tone="dark" onClick={() => window.print()}><Printer size={16} /> Print all</Btn>
      </div>
      <div className="print-area grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {[...tables.map((t) => ({ id: t.id, name: t.name })), { id: 'takeaway', name: 'Counter / Takeaway' }].map((t) => (
          <Card key={t.id} className="p-4 text-center">
            <div className="font-display text-sm font-bold">GOOD MOMO CO.</div>
            {codes[t.id] && <img src={codes[t.id]} alt={`QR ${t.name}`} className="mx-auto my-2 w-full max-w-[180px]" />}
            <div className="font-semibold">{t.name}</div>
            <div className="text-[10px] text-forest-700/60">Scan to order</div>
            <a href={`${origin}/qr?table=${t.id}`} target="_blank" rel="noreferrer" className="mt-1 block text-[11px] font-semibold text-momo-600">Open ↗</a>
          </Card>
        ))}
      </div>
    </>
  )
}

function Branches() {
  const s = useStore((x) => x.settings)
  const save = useStore((x) => x.saveSettings)
  const [name, setName] = useState('')
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Card className="p-6">
        <h3 className="font-display text-lg font-semibold">Branches</h3>
        <p className="mb-4 text-xs text-forest-700/60">The menu is shared centrally across branches. Stock transfers are recorded from Inventory.</p>
        {s.branches.map((b) => (
          <div key={b} className="mb-2 flex items-center gap-3 rounded-xl bg-cream-100 px-4 py-3">
            <Store size={16} /><span className="flex-1 font-semibold">{b}</span>
            {s.branch === b ? <Badge className="bg-momo-500 text-white">This device</Badge> : <Btn size="sm" tone="ghost" onClick={() => save({ branch: b })}>Switch here</Btn>}
          </div>
        ))}
        <div className="mt-3 flex gap-2"><Input placeholder="New branch name" value={name} onChange={(e) => setName(e.target.value)} /><Btn disabled={!name} onClick={() => { save({ branches: [...s.branches, name] }); setName('') }}>Add</Btn></div>
      </Card>
      <Card className="p-6 text-sm text-forest-700/80">
        <h3 className="mb-2 font-display text-lg font-semibold text-forest-900">How multi-branch works</h3>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Each device is set to one branch (shown in the sidebar).</li>
          <li>Menu changes and new launches apply to every branch.</li>
          <li>Branch-wise reports and live sync across branches need the cloud backend (see README → Production).</li>
        </ul>
      </Card>
    </div>
  )
}

function Notifications() {
  const orders = useStore((s) => s.orders)
  const ingredients = useStore((s) => s.ingredients)
  const products = useStore((s) => s.products)
  const audit = useStore((s) => s.audit)
  const items = [
    ...orders.filter((o) => o.status === 'ready').map((o) => ({ at: o.updatedAt, t: `Order #${o.no} is ready for pickup`, tone: 'bg-emerald-50 text-emerald-700', k: 'Kitchen' })),
    ...orders.filter((o) => o.source === 'qr' && o.status === 'new').map((o) => ({ at: o.createdAt, t: `New QR order #${o.no}`, tone: 'bg-sky-50 text-sky-700', k: 'QR' })),
    ...ingredients.filter((i) => i.stock <= i.reorderLevel).map((i) => ({ at: new Date().toISOString(), t: `${i.name} is low (${i.stock} ${i.unit})`, tone: 'bg-rose-50 text-rose-700', k: 'Stock' })),
    ...products.filter((p) => p.publishAt && new Date(p.publishAt) > new Date() && new Date(p.publishAt).getTime() - Date.now() < 864e5).map((p) => ({ at: p.publishAt!, t: `${p.name} launches ${fmtDateTime(p.publishAt!)}`, tone: 'bg-momo-50 text-momo-600', k: 'Launch' })),
    ...products.filter((p) => isLive(p) && p.soldOut).map((p) => ({ at: new Date().toISOString(), t: `${p.name} is marked sold out`, tone: 'bg-amber-50 text-amber-700', k: 'Menu' })),
    ...audit.filter((a) => /Refund|cancelled|Bulk price/.test(a.action)).slice(0, 10).map((a) => ({ at: a.at, t: `${a.action}: ${a.detail} (${a.by})`, tone: 'bg-cream-200', k: 'Audit' })),
  ].sort((a, b) => b.at.localeCompare(a.at))
  return (
    <Card className="p-5">
      <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold"><Bell size={18} /> Notification centre</h3>
      {items.length ? items.map((n, i) => (
        <div key={i} className="flex items-center gap-3 border-b border-cream-200 py-2.5 text-sm last:border-0">
          <Badge className={n.tone}>{n.k}</Badge><span className="flex-1">{n.t}</span><span className="text-xs text-forest-700/50">{fmtDateTime(n.at)}</span>
        </div>
      )) : <p className="text-sm text-forest-700/60">All quiet.</p>}
    </Card>
  )
}

function DataTab() {
  const clearSample = useStore((s) => s.clearSample)
  const resetAll = useStore((s) => s.resetAll)
  const importBackup = useStore((s) => s.importBackup)
  const toast = useStore((s) => s.toast)
  const orders = useStore((s) => s.orders)
  const [confirm, setConfirm] = useState<'sample' | 'reset' | null>(null)
  const sampleCount = orders.filter((o) => o.sample).length
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Card className="p-6">
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Database size={18} /> Backup</h3>
        <p className="mt-1 text-sm text-forest-700/70">Download everything (menu, orders, stock, customers) as one file. Restore it on any device.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Btn onClick={() => { const raw = localStorage.getItem('goodmomo-pos-v1') || '{}'; downloadText(`goodmomo-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(JSON.parse(raw).state || {}), 'application/json') }}><Download size={16} /> Download backup</Btn>
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-cream-300 px-4 text-sm font-semibold hover:bg-forest-50">
            <Upload size={16} /> Restore
            <input type="file" accept="application/json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; toast(importBackup(await f.text()) ? 'Backup restored' : 'That file is not a valid backup', 'warn') }} />
          </label>
        </div>
      </Card>
      <Card className="p-6">
        <h3 className="font-display text-lg font-semibold">Demo data</h3>
        <p className="mt-1 text-sm text-forest-700/70">{sampleCount} sample orders (marked “demo”) are loaded so reports and insights have something to show. Remove them before going live.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Btn tone="danger" disabled={!sampleCount} onClick={() => setConfirm('sample')}>Remove sample data</Btn>
          <Btn tone="ghost" onClick={() => setConfirm('reset')}>Reset everything to demo</Btn>
        </div>
      </Card>
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Are you sure?" footer={<><Btn tone="ghost" onClick={() => setConfirm(null)}>Cancel</Btn><Btn tone="danger" onClick={() => { confirm === 'sample' ? clearSample() : resetAll(); setConfirm(null) }}>Yes, continue</Btn></>}>
        <p className="text-sm">{confirm === 'sample' ? 'Sample orders, expenses and customers will be deleted. Your menu, stock and real orders stay.' : 'All data on this device will be replaced with the demo menu and sample history. Download a backup first if you need it.'}</p>
      </Modal>
    </div>
  )
}
