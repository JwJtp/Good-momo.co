'use client'
import { useMemo, useState } from 'react'
import { CalendarClock, Copy, Download, Edit3, Percent, Plus, Search, Trash2, Upload, Rocket } from 'lucide-react'
import { useStore } from '@/lib/store'
import type { Category, Product } from '@/lib/types'
import { downloadText, fmtDateTime, inr, isLive, parseCSV, recipeCost, uid } from '@/lib/utils'
import { DietDot, FoodArt } from '@/components/FoodArt'
import { Badge, Btn, Card, Empty, Field, Input, Modal, PageHeader, Select, Tabs, Toggle, cx } from '@/components/ui'
import { ProductEditor, blankProduct } from '@/components/ProductEditor'

export default function MenuPage() {
  const [tab, setTab] = useState<'products' | 'categories' | 'scheduler' | 'bulk'>('products')
  const products = useStore((s) => s.products)
  const [editing, setEditing] = useState<Product | null>(null)
  const categories = useStore((s) => s.categories)
  const scheduled = products.filter((p) => p.publishAt && new Date(p.publishAt) > new Date() && p.status === 'published')
  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title="Menu management" sub="Add, schedule and price products yourself — they appear in POS, QR menu and reports automatically.">
        <Btn onClick={() => setEditing(blankProduct(categories[0]?.id))}><Plus size={16} /> Add product</Btn>
      </PageHeader>
      <div className="mb-5"><Tabs value={tab} onChange={(v) => setTab(v as any)} items={[
        { id: 'products', label: `Products (${products.filter((p) => p.status !== 'archived').length})` },
        { id: 'categories', label: 'Categories' },
        { id: 'scheduler', label: <span className="flex items-center gap-1.5">Launch scheduler {scheduled.length > 0 && <span className="rounded-full bg-momo-500 px-1.5 text-[10px] text-white">{scheduled.length}</span>}</span> },
        { id: 'bulk', label: 'Bulk upload & pricing' },
      ]} /></div>
      {tab === 'products' && <ProductsTab onEdit={setEditing} />}
      {tab === 'categories' && <CategoriesTab />}
      {tab === 'scheduler' && <SchedulerTab onEdit={setEditing} onNew={() => setEditing({ ...blankProduct(categories[0]?.id), publishAt: new Date(Date.now() + 864e5).toISOString() })} />}
      {tab === 'bulk' && <BulkTab />}
      <ProductEditor product={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

function ProductsTab({ onEdit }: { onEdit: (p: Product) => void }) {
  const products = useStore((s) => s.products)
  const categories = useStore((s) => s.categories)
  const ingredients = useStore((s) => s.ingredients)
  const saveProduct = useStore((s) => s.saveProduct)
  const deleteProduct = useStore((s) => s.deleteProduct)
  const duplicateProduct = useStore((s) => s.duplicateProduct)
  const toast = useStore((s) => s.toast)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [status, setStatus] = useState('active')
  const [confirm, setConfirm] = useState<Product | null>(null)

  const list = useMemo(() => products.filter((p) =>
    (cat === 'all' || p.categoryId === cat) &&
    (status === 'all' || (status === 'active' ? p.status !== 'archived' : status === 'live' ? isLive(p) : status === 'scheduled' ? !!p.publishAt && new Date(p.publishAt) > new Date() : p.status === status)) &&
    (!q || p.name.toLowerCase().includes(q.toLowerCase()))), [products, cat, status, q])

  return (
    <>
      <Card className="mb-4 flex flex-wrap gap-2 p-4">
        <div className="relative min-w-[220px] flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-forest-700/50" /><Input className="pl-9" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select className="w-48" value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <Select className="w-44" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="active">Active</option><option value="live">Live now</option><option value="scheduled">Scheduled</option><option value="draft">Drafts</option><option value="archived">Archived</option><option value="all">Everything</option>
        </Select>
      </Card>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cream-100 text-left text-xs uppercase tracking-wider text-forest-700/70">
              <tr>{['Product', 'Category', 'Price', 'Cost / plate', 'Margin', 'Status', 'Available', 'Sold out', ''].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const cost = recipeCost(p, ingredients)
                const m = p.price ? ((p.price - cost) / p.price) * 100 : 0
                const sched = p.publishAt && new Date(p.publishAt) > new Date()
                return (
                  <tr key={p.id} className="border-t border-cream-200 hover:bg-cream-50">
                    <td className="px-4 py-2.5">
                      <button onClick={() => onEdit(p)} className="flex items-center gap-3 text-left">
                        <span className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-cream-200"><FoodArt p={p} className="h-full w-full p-0.5" /></span>
                        <span><span className="flex items-center gap-1.5 font-semibold"><DietDot diet={p.diet} />{p.name}{p.featured && <span className="text-momo-500">★</span>}</span><span className="text-xs text-forest-700/60">{p.subcategory || p.portion}</span></span>
                      </button>
                    </td>
                    <td className="px-4 py-2.5">{categories.find((c) => c.id === p.categoryId)?.name}</td>
                    <td className="px-4 py-2.5 font-semibold">{inr(p.price)}</td>
                    <td className="px-4 py-2.5">{inr(cost, true)}</td>
                    <td className="px-4 py-2.5"><span className={cx('font-semibold', m >= 65 ? 'text-emerald-700' : m >= 50 ? 'text-amber-700' : 'text-rose-600')}>{m.toFixed(0)}%</span></td>
                    <td className="px-4 py-2.5">{sched ? <Badge className="bg-sky-50 text-sky-700">Scheduled {fmtDateTime(p.publishAt!)}</Badge> : <Badge className={p.status === 'published' ? 'bg-emerald-50 text-emerald-700' : p.status === 'draft' ? 'bg-cream-200' : 'bg-rose-50 text-rose-700'}>{p.status}</Badge>}</td>
                    <td className="px-4 py-2.5"><Toggle on={p.available} onChange={(v) => saveProduct({ ...p, available: v }, v ? 'Marked available' : 'Marked unavailable')} /></td>
                    <td className="px-4 py-2.5"><Toggle on={p.soldOut} onChange={(v) => saveProduct({ ...p, soldOut: v }, v ? 'Sold out' : 'Back in stock')} /></td>
                    <td className="px-4 py-2.5">
                      <div className="flex justify-end gap-1">
                        <button title="Edit" onClick={() => onEdit(p)} className="rounded-lg p-2 hover:bg-cream-200"><Edit3 size={15} /></button>
                        <button title="Duplicate" onClick={() => { duplicateProduct(p.id); toast(`${p.name} duplicated as draft`) }} className="rounded-lg p-2 hover:bg-cream-200"><Copy size={15} /></button>
                        <button title="Delete" onClick={() => setConfirm(p)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!list.length && <Empty title="No products here" sub="Change the filters or add a new product." />}
      </Card>
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Delete product?" footer={
        <>
          <Btn tone="ghost" onClick={() => setConfirm(null)}>Keep it</Btn>
          <Btn tone="danger" onClick={() => { const r = deleteProduct(confirm!.id); toast(r === 'archived' ? `${confirm!.name} archived (it has sales history, so reports stay correct)` : `${confirm!.name} deleted`); setConfirm(null) }}>Delete</Btn>
        </>
      }>
        <p className="text-sm">Products that have been sold are <b>archived</b> instead of deleted, so past bills and reports stay accurate. Archived items disappear from POS and the QR menu.</p>
      </Modal>
    </>
  )
}

function CategoriesTab() {
  const categories = useStore((s) => s.categories)
  const products = useStore((s) => s.products)
  const saveCategory = useStore((s) => s.saveCategory)
  const deleteCategory = useStore((s) => s.deleteCategory)
  const toast = useStore((s) => s.toast)
  const [edit, setEdit] = useState<Category | null>(null)
  return (
    <>
      <div className="mb-4"><Btn tone="dark" onClick={() => setEdit({ id: uid('c-'), name: '', sort: categories.length + 1, color: '#2f7d58' })}><Plus size={16} /> New category</Btn></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[...categories].sort((a, b) => a.sort - b.sort).map((c) => (
          <Card key={c.id} className="flex items-center gap-4 p-4">
            <span className="h-12 w-12 rounded-2xl" style={{ background: c.color }} />
            <div className="flex-1"><div className="font-semibold">{c.name}</div><div className="text-xs text-forest-700/60">{products.filter((p) => p.categoryId === c.id && p.status !== 'archived').length} products · order {c.sort}</div></div>
            <Btn tone="ghost" size="sm" onClick={() => setEdit(c)}>Edit</Btn>
            <button onClick={() => { if (!deleteCategory(c.id)) toast('Move or archive its products first', 'warn') }} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={15} /></button>
          </Card>
        ))}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Category" footer={<Btn disabled={!edit?.name} onClick={() => { saveCategory(edit!); setEdit(null) }}>Save</Btn>}>
        {edit && <div className="grid grid-cols-3 gap-3">
          <Field label="Name" className="col-span-3"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <Field label="Display order"><Input type="number" value={edit.sort} onChange={(e) => setEdit({ ...edit, sort: Number(e.target.value) })} /></Field>
          <Field label="Colour"><Input type="color" value={edit.color} onChange={(e) => setEdit({ ...edit, color: e.target.value })} className="p-1" /></Field>
        </div>}
      </Modal>
    </>
  )
}

function SchedulerTab({ onEdit, onNew }: { onEdit: (p: Product) => void; onNew: () => void }) {
  const products = useStore((s) => s.products)
  const saveProduct = useStore((s) => s.saveProduct)
  const toast = useStore((s) => s.toast)
  const upcoming = products.filter((p) => p.publishAt && new Date(p.publishAt) > new Date() && p.status === 'published').sort((a, b) => +new Date(a.publishAt!) - +new Date(b.publishAt!))
  const drafts = products.filter((p) => p.status === 'draft')
  const recent = products.filter((p) => p.status === 'published' && isLive(p) && Date.now() - new Date(p.createdAt).getTime() < 15 * 864e5 && p.history.length < 50)
  const cycleEnd = new Date(Date.now() + 15 * 864e5)
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="p-5 lg:col-span-2">
        <div className="mb-4 flex items-center justify-between">
          <div><h3 className="font-display text-lg font-semibold">Upcoming launches</h3><p className="text-xs text-forest-700/60">Plan your next ~20 products for the 15-day cycle (until {cycleEnd.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}).</p></div>
          <Btn size="sm" onClick={onNew}><CalendarClock size={14} /> Schedule product</Btn>
        </div>
        <div className="mb-4 h-2 overflow-hidden rounded-full bg-cream-200"><div className="h-full bg-momo-500" style={{ width: Math.min(100, (upcoming.length / 20) * 100) + '%' }} /></div>
        <div className="mb-4 text-xs font-semibold text-forest-700/70">{upcoming.length} of 20 planned this cycle</div>
        {upcoming.length ? upcoming.map((p) => (
          <div key={p.id} className="flex items-center gap-3 border-b border-cream-200 py-3 last:border-0">
            <span className="h-12 w-12 overflow-hidden rounded-xl bg-cream-200"><FoodArt p={p} className="h-full w-full" /></span>
            <div className="flex-1"><div className="font-semibold">{p.name}</div><div className="text-xs text-forest-700/60">Goes live {fmtDateTime(p.publishAt!)} · {inr(p.price)}</div></div>
            <Btn tone="ghost" size="sm" onClick={() => onEdit(p)}>Edit</Btn>
            <Btn tone="soft" size="sm" onClick={() => { saveProduct({ ...p, publishAt: undefined }, 'Published early'); toast(`${p.name} is live now`) }}><Rocket size={14} /> Launch now</Btn>
          </div>
        )) : <Empty icon={<CalendarClock />} title="Nothing scheduled" sub="Schedule new products to go live automatically on launch day." />}
      </Card>
      <div className="space-y-5">
        <Card className="p-5">
          <h3 className="mb-3 font-display text-lg font-semibold">Drafts</h3>
          {drafts.length ? drafts.map((p) => (
            <div key={p.id} className="flex items-center justify-between border-b border-cream-200 py-2 text-sm last:border-0">
              <button onClick={() => onEdit(p)} className="font-semibold hover:text-momo-600">{p.name}</button>
              <Btn size="sm" tone="soft" onClick={() => { saveProduct({ ...p, status: 'published' }, 'Published'); toast(`${p.name} published`) }}>Publish</Btn>
            </div>
          )) : <p className="text-sm text-forest-700/60">No drafts.</p>}
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-display text-lg font-semibold">Launched in last 15 days</h3>
          {recent.length ? recent.map((p) => <div key={p.id} className="py-1 text-sm">{p.name} <span className="text-forest-700/50">· {inr(p.price)}</span></div>) : <p className="text-sm text-forest-700/60">None yet.</p>}
        </Card>
      </div>
    </div>
  )
}

function BulkTab() {
  const products = useStore((s) => s.products)
  const categories = useStore((s) => s.categories)
  const importProducts = useStore((s) => s.importProducts)
  const bulkPrice = useStore((s) => s.bulkPrice)
  const toast = useStore((s) => s.toast)
  const [rows, setRows] = useState<any[]>([])
  const [cat, setCat] = useState('all')
  const [mode, setMode] = useState<'pct' | 'flat'>('pct')
  const [value, setValue] = useState('')

  const template = 'name,price,category,subcategory,diet,description,portion,pieces,prep_time,publish_at\n"Schezwan Paneer Ragi",149,Paneer Momos,Ragi wrapper,veg,"Spicy schezwan paneer",8 pcs,8,10,2026-12-20T11:00\n"Peri Peri Chicken Oats",169,Chicken Momos,Oats wrapper,nonveg,"Peri peri chicken",8 pcs,8,12,\n'
  const parsed = rows.map((r) => {
    const c = categories.find((x) => x.name.toLowerCase() === (r.category || '').toLowerCase())
    return {
      name: r.name, price: Number(r.price), categoryId: c?.id || categories[0].id, subcategory: r.subcategory || '', diet: (['veg', 'nonveg', 'egg'].includes(r.diet) ? r.diet : 'veg'),
      description: r.description || '', portion: r.portion || '8 pcs', pieces: Number(r.pieces) || 8, prepTime: Number(r.prep_time) || 10,
      publishAt: r.publish_at ? new Date(r.publish_at).toISOString() : undefined,
      art: c?.id === 'c-bev' ? { kind: 'drink' } : c?.id === 'c-addon' ? { kind: 'dip' } : { kind: 'momo' }, _cat: c?.name, _ok: !!r.name && Number(r.price) > 0,
    }
  })
  const targets = products.filter((p) => p.status !== 'archived' && (cat === 'all' || p.categoryId === cat))

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="p-5">
        <h3 className="font-display text-lg font-semibold">Bulk upload (CSV)</h3>
        <p className="mt-1 text-sm text-forest-700/70">Add many products at once. Save your Excel sheet as <b>CSV</b>, then upload it here.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Btn tone="ghost" onClick={() => downloadText('goodmomo-products-template.csv', template, 'text/csv')}><Download size={16} /> Download template</Btn>
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-forest-800 px-4 text-sm font-semibold text-white hover:bg-forest-700">
            <Upload size={16} /> Choose CSV
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setRows(parseCSV(await f.text())); e.target.value = '' }} />
          </label>
        </div>
        {parsed.length > 0 && (
          <div className="mt-4">
            <div className="max-h-72 overflow-auto rounded-xl border border-cream-300">
              <table className="w-full text-xs">
                <thead className="bg-cream-100"><tr>{['Name', 'Price', 'Category', 'Publish', 'OK'].map((h) => <th key={h} className="px-3 py-2 text-left">{h}</th>)}</tr></thead>
                <tbody>{parsed.map((r, i) => <tr key={i} className="border-t border-cream-200"><td className="px-3 py-1.5">{r.name}</td><td className="px-3">{r.price}</td><td className="px-3">{r._cat || <span className="text-amber-700">→ {categories[0].name}</span>}</td><td className="px-3">{r.publishAt ? fmtDateTime(r.publishAt) : 'Now'}</td><td className="px-3">{r._ok ? '✅' : '❌'}</td></tr>)}</tbody>
              </table>
            </div>
            <Btn className="mt-3" onClick={() => { const n = importProducts(parsed.filter((r) => r._ok).map(({ _cat, _ok, ...r }) => r as any)); toast(`${n} products imported`); setRows([]) }}>Import {parsed.filter((r) => r._ok).length} products</Btn>
          </div>
        )}
      </Card>
      <Card className="p-5">
        <h3 className="font-display text-lg font-semibold">Update prices in bulk</h3>
        <p className="mt-1 text-sm text-forest-700/70">Every change is saved in each product’s price history.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Field label="Apply to" className="col-span-2"><Select value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All active products</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Change by"><Select value={mode} onChange={(e) => setMode(e.target.value as any)}><option value="pct">Percent (%)</option><option value="flat">Rupees (₹)</option></Select></Field>
          <Field label="Value (use − to reduce)"><Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. 5 or -10" /></Field>
        </div>
        <div className="mt-4 max-h-56 overflow-auto rounded-xl bg-cream-100 p-3 text-xs">
          {targets.slice(0, 40).map((p) => {
            const v = Number(value || 0)
            const np = Math.max(0, Math.round(mode === 'pct' ? p.price * (1 + v / 100) : p.price + v))
            return <div key={p.id} className="flex justify-between py-0.5"><span>{p.name}</span><span>{inr(p.price)} → <b>{inr(np)}</b></span></div>
          })}
        </div>
        <Btn className="mt-3" disabled={!Number(value)} onClick={() => { bulkPrice(targets.map((p) => p.id), mode, Number(value)); toast(`${targets.length} prices updated`); setValue('') }}><Percent size={16} /> Apply to {targets.length} products</Btn>
      </Card>
    </div>
  )
}
