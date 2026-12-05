'use client'
import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowDownUp, PackagePlus, Plus, Search, Trash2, Truck, Wand2 } from 'lucide-react'
import { useStore } from '@/lib/store'
import type { Ingredient, PurchaseOrder, StockMove, Supplier } from '@/lib/types'
import { fmtDate, fmtDateTime, inr, needsFor, round2, uid } from '@/lib/utils'
import { Badge, Btn, Card, Empty, Field, Input, Modal, PageHeader, Select, Stat, Tabs, cx } from '@/components/ui'

export default function Inventory() {
  const [tab, setTab] = useState<'stock' | 'moves' | 'po' | 'suppliers'>('stock')
  const ingredients = useStore((s) => s.ingredients)
  const orders = useStore((s) => s.orders)
  const products = useStore((s) => s.products)
  const low = ingredients.filter((i) => i.stock <= i.reorderLevel)
  const value = ingredients.reduce((s, i) => s + Math.max(0, i.stock) * i.costPerUnit, 0)
  const expiring = ingredients.filter((i) => i.expiry && new Date(i.expiry).getTime() - Date.now() < 3 * 864e5)
  const pending = orders.filter((o) => ['new', 'accepted', 'preparing'].includes(o.status) && !o.deducted)
  const need = needsFor(pending.flatMap((o) => o.lines), products)
  const short = ingredients.filter((i) => (need.get(i.id) || 0) > i.stock)

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title="Inventory" sub="Stock is deducted automatically from recipes. Record purchases, wastage and adjustments here." />
      {short.length > 0 && (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertTriangle className="shrink-0" size={18} />
          <div><b>Not enough stock for incoming orders:</b> {short.map((i) => `${i.name} (need ${need.get(i.id)} ${i.unit}, have ${i.stock})`).join(', ')}</div>
        </div>
      )}
      <div className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Inventory value" value={inr(value)} sub={`${ingredients.length} items`} />
        <Stat label="Low stock" value={low.length} tone={low.length ? 'momo' : 'forest'} icon={<AlertTriangle size={16} />} />
        <Stat label="Expiring ≤ 3 days" value={expiring.length} tone={expiring.length ? 'rose' : 'forest'} />
        <Stat label="Pending order needs" value={pending.length + ' orders'} sub={short.length ? `${short.length} shortages` : 'All covered'} tone="sky" />
      </div>
      <div className="mb-5"><Tabs value={tab} onChange={(v) => setTab(v as any)} items={[{ id: 'stock', label: 'Stock' }, { id: 'moves', label: 'Movements & wastage' }, { id: 'po', label: 'Purchase orders' }, { id: 'suppliers', label: 'Suppliers' }]} /></div>
      {tab === 'stock' && <StockTab />}
      {tab === 'moves' && <MovesTab />}
      {tab === 'po' && <POTab />}
      {tab === 'suppliers' && <SuppliersTab />}
    </div>
  )
}

function StockTab() {
  const ingredients = useStore((s) => s.ingredients)
  const suppliers = useStore((s) => s.suppliers)
  const settings = useStore((s) => s.settings)
  const saveIngredient = useStore((s) => s.saveIngredient)
  const moveStock = useStore((s) => s.moveStock)
  const toast = useStore((s) => s.toast)
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('all')
  const [edit, setEdit] = useState<Ingredient | null>(null)
  const [mv, setMv] = useState<{ ing: Ingredient; type: StockMove['type'] } | null>(null)
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const [branch, setBranch] = useState('')
  const groups = Array.from(new Set(ingredients.map((i) => i.group)))
  const list = ingredients.filter((i) => (group === 'all' || i.group === group) && (!q || i.name.toLowerCase().includes(q.toLowerCase())))

  const submit = () => {
    const n = Number(qty)
    if (!n) return
    const ing = mv!.ing
    const signed = mv!.type === 'purchase' ? Math.abs(n) : mv!.type === 'adjust' ? n : -Math.abs(n)
    moveStock(ing.id, signed, mv!.type, mv!.type === 'transfer' ? `To ${branch || 'other branch'}${note ? ' — ' + note : ''}` : note)
    toast(`${ing.name}: ${signed > 0 ? '+' : ''}${signed} ${ing.unit}`)
    setMv(null); setQty(''); setNote('')
  }

  return (
    <>
      <Card className="mb-4 flex flex-wrap gap-2 p-4">
        <div className="relative min-w-[200px] flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-forest-700/50" /><Input className="pl-9" placeholder="Search ingredients" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select className="w-44" value={group} onChange={(e) => setGroup(e.target.value)}><option value="all">All groups</option>{groups.map((g) => <option key={g}>{g}</option>)}</Select>
        <Btn tone="dark" onClick={() => setEdit({ id: uid('i-'), name: '', unit: 'g', group: groups[0], costPerUnit: 0, stock: 0, reorderLevel: 0 })}><Plus size={16} /> Ingredient</Btn>
      </Card>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cream-100 text-left text-xs uppercase tracking-wider text-forest-700/70">
              <tr>{['Ingredient', 'Group', 'In stock', 'Reorder at', 'Cost / unit', 'Value', 'Expiry', 'Actions'].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {list.map((i) => {
                const lowS = i.stock <= i.reorderLevel
                const exp = i.expiry ? (new Date(i.expiry).getTime() - Date.now()) / 864e5 : null
                return (
                  <tr key={i.id} className="border-t border-cream-200 hover:bg-cream-50">
                    <td className="px-4 py-2.5"><button onClick={() => setEdit(i)} className="font-semibold hover:text-momo-600">{i.name}</button><div className="text-xs text-forest-700/50">{suppliers.find((s) => s.id === i.supplierId)?.name}</div></td>
                    <td className="px-4 py-2.5">{i.group}</td>
                    <td className="px-4 py-2.5"><span className={cx('font-semibold', lowS && 'text-rose-600')}>{i.stock.toLocaleString('en-IN')} {i.unit}</span>{lowS && <Badge className="ml-2 bg-rose-50 text-rose-700">Low</Badge>}</td>
                    <td className="px-4 py-2.5">{i.reorderLevel.toLocaleString('en-IN')} {i.unit}</td>
                    <td className="px-4 py-2.5">₹{i.costPerUnit}</td>
                    <td className="px-4 py-2.5">{inr(Math.max(0, i.stock) * i.costPerUnit)}</td>
                    <td className="px-4 py-2.5">{i.expiry ? <span className={cx(exp! < 0 ? 'font-semibold text-rose-600' : exp! < 3 ? 'font-semibold text-amber-700' : '')}>{fmtDate(i.expiry)}{exp! < 0 ? ' (expired)' : ''}</span> : '—'}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex gap-1">
                        <Btn size="sm" tone="soft" onClick={() => setMv({ ing: i, type: 'purchase' })}>+ Purchase</Btn>
                        <Btn size="sm" tone="ghost" onClick={() => setMv({ ing: i, type: 'adjust' })}><ArrowDownUp size={13} /></Btn>
                        <Btn size="sm" tone="danger" onClick={() => setMv({ ing: i, type: 'waste' })}>Waste</Btn>
                        <Btn size="sm" tone="ghost" onClick={() => setMv({ ing: i, type: 'transfer' })}><Truck size={13} /></Btn>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={!!mv} onClose={() => setMv(null)} title={mv ? `${{ purchase: 'Stock purchase', adjust: 'Stock adjustment', waste: 'Record wastage', transfer: 'Transfer to branch', consume: '', opening: 'Opening stock' }[mv.type]} · ${mv.ing.name}` : ''} footer={<Btn onClick={submit} disabled={!Number(qty)}>Save</Btn>}>
        {mv && (
          <div className="grid gap-3">
            <p className="text-sm text-forest-700/70">Current stock: <b>{mv.ing.stock} {mv.ing.unit}</b></p>
            <Field label={mv.type === 'adjust' ? `Change (+ add / − remove) in ${mv.ing.unit}` : `Quantity in ${mv.ing.unit}`}><Input autoFocus value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" /></Field>
            {mv.type === 'transfer' && <Field label="To branch"><Select value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">Choose…</option>{settings.branches.filter((b) => b !== settings.branch).map((b) => <option key={b}>{b}</option>)}</Select></Field>}
            <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={mv.type === 'waste' ? 'e.g. dough over-proofed, spilled sauce' : 'Optional'} /></Field>
          </div>
        )}
      </Modal>

      <Modal open={!!edit} onClose={() => setEdit(null)} title="Ingredient" footer={<Btn disabled={!edit?.name} onClick={() => { saveIngredient(edit!); setEdit(null) }}>Save</Btn>}>
        {edit && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name" className="col-span-2"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Group"><Input list="groups" value={edit.group} onChange={(e) => setEdit({ ...edit, group: e.target.value })} /><datalist id="groups">{Array.from(new Set(ingredients.map((i) => i.group))).map((g) => <option key={g} value={g} />)}</datalist></Field>
            <Field label="Unit"><Select value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value })}>{['g', 'kg', 'ml', 'l', 'pc'].map((u) => <option key={u}>{u}</option>)}</Select></Field>
            <Field label="Cost per unit (₹)"><Input type="number" step="any" value={edit.costPerUnit} onChange={(e) => setEdit({ ...edit, costPerUnit: Number(e.target.value) })} /></Field>
            <Field label="Reorder level"><Input type="number" value={edit.reorderLevel} onChange={(e) => setEdit({ ...edit, reorderLevel: Number(e.target.value) })} /></Field>
            {!ingredients.some((i) => i.id === edit.id) && <Field label="Opening stock"><Input type="number" value={edit.stock} onChange={(e) => setEdit({ ...edit, stock: Number(e.target.value) })} /></Field>}
            <Field label="Expiry date"><Input type="date" value={edit.expiry || ''} onChange={(e) => setEdit({ ...edit, expiry: e.target.value || undefined })} /></Field>
            <Field label="Supplier" className="col-span-2"><Select value={edit.supplierId || ''} onChange={(e) => setEdit({ ...edit, supplierId: e.target.value || undefined })}><option value="">—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          </div>
        )}
      </Modal>
    </>
  )
}

function MovesTab() {
  const moves = useStore((s) => s.moves)
  const ingredients = useStore((s) => s.ingredients)
  const [type, setType] = useState('all')
  const list = moves.filter((m) => type === 'all' || m.type === type).slice(0, 300)
  const wasteValue = moves.filter((m) => m.type === 'waste' && Date.now() - new Date(m.at).getTime() < 30 * 864e5).reduce((s, m) => s + Math.abs(m.qty) * (ingredients.find((i) => i.id === m.ingredientId)?.costPerUnit || 0), 0)
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 p-4">
        <Select className="w-48" value={type} onChange={(e) => setType(e.target.value)}><option value="all">All movements</option>{['opening', 'purchase', 'consume', 'adjust', 'waste', 'transfer'].map((t) => <option key={t}>{t}</option>)}</Select>
        <Badge className="bg-rose-50 text-rose-700">Wastage last 30 days: {inr(wasteValue)}</Badge>
      </div>
      <table className="w-full text-sm">
        <thead className="bg-cream-100 text-left text-xs uppercase tracking-wider text-forest-700/70"><tr>{['When', 'Ingredient', 'Type', 'Qty', 'Note', 'By'].map((h) => <th key={h} className="px-4 py-2.5 font-semibold">{h}</th>)}</tr></thead>
        <tbody>
          {list.map((m) => {
            const i = ingredients.find((x) => x.id === m.ingredientId)
            return (
              <tr key={m.id} className="border-t border-cream-200">
                <td className="px-4 py-2">{fmtDateTime(m.at)}</td>
                <td className="px-4 py-2 font-semibold">{i?.name}</td>
                <td className="px-4 py-2"><Badge className={m.type === 'waste' ? 'bg-rose-50 text-rose-700' : m.type === 'purchase' ? 'bg-emerald-50 text-emerald-700' : undefined}>{m.type}</Badge></td>
                <td className={cx('px-4 py-2 font-semibold', m.qty < 0 ? 'text-rose-600' : 'text-emerald-700')}>{m.qty > 0 ? '+' : ''}{round2(m.qty)} {i?.unit}</td>
                <td className="px-4 py-2 text-forest-700/70">{m.note}</td>
                <td className="px-4 py-2 text-forest-700/70">{m.by}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!list.length && <Empty title="No movements yet" />}
    </Card>
  )
}

function POTab() {
  const pos = useStore((s) => s.pos)
  const suppliers = useStore((s) => s.suppliers)
  const ingredients = useStore((s) => s.ingredients)
  const savePO = useStore((s) => s.savePO)
  const receivePO = useStore((s) => s.receivePO)
  const [edit, setEdit] = useState<PurchaseOrder | null>(null)
  const nextNo = (pos[0]?.no || 100) + 1

  const suggest = () => {
    const low = ingredients.filter((i) => i.stock <= i.reorderLevel)
    const bySupplier = new Map<string, typeof low>()
    for (const i of low) bySupplier.set(i.supplierId || suppliers[0].id, [...(bySupplier.get(i.supplierId || suppliers[0].id) || []), i])
    const first = [...bySupplier.entries()][0]
    if (!first) return
    setEdit({ id: uid('po-'), no: nextNo, supplierId: first[0], status: 'draft', at: new Date().toISOString(), note: 'Auto-suggested from low stock', lines: first[1].map((i) => { const qty = Math.ceil(i.reorderLevel * 2 - i.stock); return { ingredientId: i.id, qty, cost: Math.round(qty * i.costPerUnit) } }) })
  }

  return (
    <>
      <div className="mb-4 flex gap-2">
        <Btn tone="dark" onClick={() => setEdit({ id: uid('po-'), no: nextNo, supplierId: suppliers[0]?.id, status: 'draft', at: new Date().toISOString(), lines: [] })}><PackagePlus size={16} /> New purchase order</Btn>
        <Btn tone="ghost" onClick={suggest}><Wand2 size={16} /> Suggest from low stock</Btn>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {pos.map((po) => (
          <Card key={po.id} className="p-5">
            <div className="flex items-center justify-between"><span className="font-display text-lg font-semibold">PO-{po.no}</span><Badge className={po.status === 'received' ? 'bg-emerald-50 text-emerald-700' : po.status === 'ordered' ? 'bg-sky-50 text-sky-700' : undefined}>{po.status}</Badge></div>
            <div className="text-sm text-forest-700/70">{suppliers.find((s) => s.id === po.supplierId)?.name} · {fmtDate(po.at)}</div>
            <div className="mt-3 space-y-1 text-sm">{po.lines.map((l, i) => <div key={i} className="flex justify-between"><span>{ingredients.find((x) => x.id === l.ingredientId)?.name} × {l.qty}</span><span>{inr(l.cost)}</span></div>)}</div>
            <div className="mt-3 flex items-center justify-between border-t border-cream-200 pt-3">
              <b>{inr(po.lines.reduce((s, l) => s + l.cost, 0))}</b>
              <div className="flex gap-2">
                {po.status === 'draft' && <><Btn size="sm" tone="ghost" onClick={() => setEdit(po)}>Edit</Btn><Btn size="sm" tone="soft" onClick={() => savePO({ ...po, status: 'ordered' })}>Mark ordered</Btn></>}
                {po.status === 'ordered' && <Btn size="sm" onClick={() => receivePO(po.id)}>Receive stock</Btn>}
              </div>
            </div>
          </Card>
        ))}
      </div>
      {!pos.length && <Card><Empty icon={<PackagePlus />} title="No purchase orders yet" sub="Create one, or let the app suggest a PO from low-stock items." /></Card>}
      <Modal open={!!edit} onClose={() => setEdit(null)} wide title={edit ? `PO-${edit.no}` : ''} footer={<Btn disabled={!edit?.lines.length} onClick={() => { savePO(edit!); setEdit(null) }}>Save draft</Btn>}>
        {edit && (
          <>
            <Field label="Supplier"><Select value={edit.supplierId} onChange={(e) => setEdit({ ...edit, supplierId: e.target.value })}>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
            <div className="mt-4 space-y-2">
              {edit.lines.map((l, i) => (
                <div key={i} className="grid grid-cols-[1fr_110px_120px_40px] gap-2">
                  <Select value={l.ingredientId} onChange={(e) => setEdit({ ...edit, lines: edit.lines.map((x, j) => (j === i ? { ...x, ingredientId: e.target.value } : x)) })}>{ingredients.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.unit})</option>)}</Select>
                  <Input type="number" placeholder="Qty" value={l.qty} onChange={(e) => { const qty = Number(e.target.value); const ing = ingredients.find((x) => x.id === l.ingredientId); setEdit({ ...edit, lines: edit.lines.map((x, j) => (j === i ? { ...x, qty, cost: Math.round(qty * (ing?.costPerUnit || 0)) } : x)) }) }} />
                  <Input type="number" placeholder="Line cost ₹" value={l.cost} onChange={(e) => setEdit({ ...edit, lines: edit.lines.map((x, j) => (j === i ? { ...x, cost: Number(e.target.value) } : x)) })} />
                  <Btn tone="danger" onClick={() => setEdit({ ...edit, lines: edit.lines.filter((_, j) => j !== i) })}><Trash2 size={14} /></Btn>
                </div>
              ))}
            </div>
            <Btn tone="soft" size="sm" className="mt-3" onClick={() => setEdit({ ...edit, lines: [...edit.lines, { ingredientId: ingredients[0].id, qty: 0, cost: 0 }] })}><Plus size={14} /> Add line</Btn>
            <p className="mt-3 text-xs text-forest-700/60">Receiving a PO adds the stock, updates cost per unit from the price you paid, and records a raw-material expense.</p>
          </>
        )}
      </Modal>
    </>
  )
}

function SuppliersTab() {
  const suppliers = useStore((s) => s.suppliers)
  const ingredients = useStore((s) => s.ingredients)
  const saveSupplier = useStore((s) => s.saveSupplier)
  const [edit, setEdit] = useState<Supplier | null>(null)
  return (
    <>
      <div className="mb-4"><Btn tone="dark" onClick={() => setEdit({ id: uid('s-'), name: '', phone: '', items: '' })}><Plus size={16} /> Supplier</Btn></div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {suppliers.map((s) => (
          <Card key={s.id} className="p-5">
            <div className="flex items-start justify-between"><div className="font-semibold">{s.name}</div><Btn size="sm" tone="ghost" onClick={() => setEdit(s)}>Edit</Btn></div>
            <div className="text-sm text-forest-700/70">{s.phone}</div>
            <div className="mt-2 text-xs text-forest-700/60">{s.items}</div>
            <div className="mt-2 text-xs"><b>{ingredients.filter((i) => i.supplierId === s.id).length}</b> linked ingredients</div>
            {s.phone && <a className="mt-3 inline-block text-xs font-semibold text-momo-600" href={`https://wa.me/${s.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">WhatsApp supplier →</a>}
          </Card>
        ))}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Supplier" footer={<Btn disabled={!edit?.name} onClick={() => { saveSupplier(edit!); setEdit(null) }}>Save</Btn>}>
        {edit && <div className="grid gap-3">
          <Field label="Name"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <Field label="Phone"><Input value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
          <Field label="Supplies"><Input value={edit.items} onChange={(e) => setEdit({ ...edit, items: e.target.value })} /></Field>
        </div>}
      </Modal>
    </>
  )
}
