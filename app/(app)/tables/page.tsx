'use client'
import { useState } from 'react'
import Link from 'next/link'
import { ArrowRightLeft, CalendarPlus, Combine, Plus, Scissors, Trash2, Users } from 'lucide-react'
import { useStore } from '@/lib/store'
import type { Order, Table } from '@/lib/types'
import { fmtDateTime, inr, minsAgo, uid } from '@/lib/utils'
import { Badge, Btn, Card, Field, Input, Modal, PageHeader, Select, cx } from '@/components/ui'
import { OrderDetail } from '@/components/OrderDetail'

export default function Tables() {
  const tables = useStore((s) => s.tables)
  const orders = useStore((s) => s.orders)
  const reservations = useStore((s) => s.reservations)
  const saveTable = useStore((s) => s.saveTable)
  const deleteTable = useStore((s) => s.deleteTable)
  const moveTable = useStore((s) => s.moveTable)
  const mergeOrders = useStore((s) => s.mergeOrders)
  const splitOrder = useStore((s) => s.splitOrder)
  const saveReservation = useStore((s) => s.saveReservation)
  const deleteReservation = useStore((s) => s.deleteReservation)
  const toast = useStore((s) => s.toast)

  const [sel, setSel] = useState<Table | null>(null)
  const [edit, setEdit] = useState<Table | null>(null)
  const [action, setAction] = useState<{ kind: 'transfer' | 'merge' | 'split'; order: Order } | null>(null)
  const [target, setTarget] = useState('')
  const [keys, setKeys] = useState<string[]>([])
  const [resv, setResv] = useState(false)
  const [detail, setDetail] = useState<string | null>(null)

  const openOrders = (tid: string) => orders.filter((o) => o.tableId === tid && o.type === 'dinein' && !['cancelled'].includes(o.status) && (o.status !== 'completed' || o.payStatus === 'unpaid'))
  const upcoming = reservations.filter((r) => new Date(r.at).getTime() > Date.now() - 3600e3).sort((a, b) => +new Date(a.at) - +new Date(b.at))
  const reservedSoon = (tid: string) => upcoming.find((r) => r.tableId === tid && new Date(r.at).getTime() - Date.now() < 2 * 3600e3)
  const areas = Array.from(new Set(tables.map((t) => t.area)))

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title="Tables" sub="See occupied and free tables, transfer orders, merge or split bills, and manage reservations.">
        <Btn tone="ghost" onClick={() => setResv(true)}><CalendarPlus size={16} /> Reservation</Btn>
        <Btn tone="dark" onClick={() => setEdit({ id: uid('t-'), name: `T${tables.length + 1}`, seats: 4, area: areas[0] || 'Indoor' })}><Plus size={16} /> Add table</Btn>
      </PageHeader>
      <div className="mb-4 flex gap-4 text-xs font-semibold">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-white ring-1 ring-cream-300" /> Available</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-momo-500" /> Occupied</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-sky-400" /> Reserved (next 2h)</span>
      </div>
      {areas.map((a) => (
        <div key={a} className="mb-6">
          <h3 className="mb-3 font-display text-lg font-semibold">{a}</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {tables.filter((t) => t.area === a).map((t) => {
              const os = openOrders(t.id)
              const total = os.reduce((s, o) => s + o.total, 0)
              const rv = reservedSoon(t.id)
              return (
                <button key={t.id} onClick={() => setSel(t)} className={cx('relative rounded-3xl p-4 text-left shadow-card transition hover:-translate-y-0.5', os.length ? 'bg-momo-500 text-white' : rv ? 'bg-sky-50 ring-2 ring-sky-300' : 'bg-white')}>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-2xl font-bold">{t.name}</span>
                    <span className={cx('flex items-center gap-1 text-xs', os.length ? 'text-white/80' : 'text-forest-700/60')}><Users size={12} />{t.seats}</span>
                  </div>
                  <div className="mt-6 text-sm">
                    {os.length ? (<><div className="font-semibold">{inr(total)}</div><div className="text-xs text-white/80">{os.length} bill{os.length > 1 ? 's' : ''} · {minsAgo(os[os.length - 1].createdAt)} min</div></>)
                      : rv ? <div className="text-xs font-semibold text-sky-700">Reserved · {rv.name}<br />{new Date(rv.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>
                      : <div className="text-xs font-semibold text-emerald-700">Available</div>}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      ))}

      <Card className="mt-6 p-5">
        <h3 className="mb-3 font-display text-lg font-semibold">Upcoming reservations</h3>
        {upcoming.length ? upcoming.map((r) => (
          <div key={r.id} className="flex items-center gap-3 border-b border-cream-200 py-2 text-sm last:border-0">
            <Badge className="bg-sky-50 text-sky-700">{tables.find((t) => t.id === r.tableId)?.name}</Badge>
            <span className="font-semibold">{r.name}</span><span className="text-forest-700/60">{r.phone} · {r.guests} guests</span>
            <span className="ml-auto">{fmtDateTime(r.at)}</span>
            <button onClick={() => deleteReservation(r.id)} className="text-rose-500"><Trash2 size={14} /></button>
          </div>
        )) : <p className="text-sm text-forest-700/60">No reservations yet.</p>}
      </Card>

      {/* table drawer */}
      <Modal open={!!sel} onClose={() => setSel(null)} title={sel ? `Table ${sel.name}` : ''} wide footer={
        sel && <>
          <Btn tone="danger" size="sm" className="mr-auto" onClick={() => { if (openOrders(sel.id).length) { toast('Close the open bills first', 'warn'); return } deleteTable(sel.id); setSel(null) }}><Trash2 size={14} /> Remove table</Btn>
          <Btn tone="ghost" onClick={() => { setEdit(sel); setSel(null) }}>Edit</Btn>
          <Link href={`/pos?table=${sel.id}`}><Btn>+ New order on {sel.name}</Btn></Link>
        </>
      }>
        {sel && (openOrders(sel.id).length ? openOrders(sel.id).map((o) => (
          <div key={o.id} className="mb-3 rounded-2xl border border-cream-300 bg-white p-4">
            <div className="flex items-center justify-between">
              <button onClick={() => setDetail(o.id)} className="font-display text-lg font-semibold hover:text-momo-600">Bill #{o.no} →</button>
              <div className="flex gap-2"><Badge>{o.status}</Badge><Badge className={o.payStatus === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}>{o.payStatus}</Badge></div>
            </div>
            <div className="mt-2 text-sm text-forest-700/80">{o.lines.map((l) => `${l.qty}× ${l.name}`).join(', ')}</div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="mr-auto font-semibold">{inr(o.total)}</span>
              <Btn tone="soft" size="sm" onClick={() => { setAction({ kind: 'transfer', order: o }); setTarget('') }}><ArrowRightLeft size={14} /> Transfer</Btn>
              <Btn tone="soft" size="sm" onClick={() => { setAction({ kind: 'merge', order: o }); setTarget('') }}><Combine size={14} /> Merge</Btn>
              <Btn tone="soft" size="sm" disabled={o.lines.length < 2 || o.payStatus === 'paid'} onClick={() => { setAction({ kind: 'split', order: o }); setKeys([]) }}><Scissors size={14} /> Split</Btn>
            </div>
          </div>
        )) : <p className="py-6 text-center text-sm text-forest-700/60">No open bills — table is free.</p>)}
      </Modal>

      <Modal open={!!action} onClose={() => setAction(null)} title={action?.kind === 'transfer' ? 'Transfer to table' : action?.kind === 'merge' ? 'Merge with another bill' : 'Split bill'} footer={
        <Btn disabled={action?.kind === 'split' ? !keys.length || keys.length >= (action?.order.lines.length || 0) : !target} onClick={() => {
          const a = action!
          if (a.kind === 'transfer') { moveTable(a.order.id, target); toast('Order transferred') }
          if (a.kind === 'merge') { mergeOrders(a.order.id, target); toast('Bills merged') }
          if (a.kind === 'split') { const n = splitOrder(a.order.id, keys); if (n) toast(`New bill #${n.no} created`) }
          setAction(null); setSel(null)
        }}>Confirm</Btn>
      }>
        {action?.kind === 'transfer' && (
          <Select value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Choose table…</option>
            {tables.filter((t) => t.id !== action.order.tableId).map((t) => <option key={t.id} value={t.id}>{t.name}{openOrders(t.id).length ? ' (occupied)' : ''}</option>)}
          </Select>
        )}
        {action?.kind === 'merge' && (
          <Select value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Merge which bill into #{action.order.no}?</option>
            {orders.filter((o) => o.id !== action.order.id && o.type === 'dinein' && o.payStatus === 'unpaid' && o.status !== 'cancelled').map((o) => <option key={o.id} value={o.id}>#{o.no} · {tables.find((t) => t.id === o.tableId)?.name} · {inr(o.total)}</option>)}
          </Select>
        )}
        {action?.kind === 'split' && (
          <div className="space-y-2">
            <p className="text-sm text-forest-700/70">Tick the items to move onto a separate bill.</p>
            {action.order.lines.map((l) => (
              <label key={l.key} className="flex items-center gap-3 rounded-xl bg-white p-3">
                <input type="checkbox" className="h-4 w-4 accent-momo-500" checked={keys.includes(l.key)} onChange={(e) => setKeys(e.target.checked ? [...keys, l.key] : keys.filter((k) => k !== l.key))} />
                <span className="flex-1">{l.qty}× {l.name}</span><span className="font-semibold">{inr(l.price * l.qty)}</span>
              </label>
            ))}
          </div>
        )}
      </Modal>

      <TableEditor table={edit} onClose={() => setEdit(null)} onSave={(t) => { saveTable(t); setEdit(null) }} />
      <ReservationModal open={resv} onClose={() => setResv(false)} tables={tables} onSave={(r) => { saveReservation(r); setResv(false); toast('Reservation saved') }} />
      {detail && orders.find((o) => o.id === detail) && <OrderDetail order={orders.find((o) => o.id === detail)!} onClose={() => setDetail(null)} />}
    </div>
  )
}

function TableEditor({ table, onClose, onSave }: { table: Table | null; onClose: () => void; onSave: (t: Table) => void }) {
  const [t, setT] = useState<Table | null>(table)
  if (table && (!t || t.id !== table.id)) setT(table)
  if (!table || !t) return null
  return (
    <Modal open onClose={onClose} title="Table" footer={<Btn onClick={() => onSave(t)}>Save</Btn>}>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Name"><Input value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} /></Field>
        <Field label="Seats"><Input type="number" value={t.seats} onChange={(e) => setT({ ...t, seats: Number(e.target.value) })} /></Field>
        <Field label="Area"><Input value={t.area} onChange={(e) => setT({ ...t, area: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

function ReservationModal({ open, onClose, tables, onSave }: { open: boolean; onClose: () => void; tables: Table[]; onSave: (r: any) => void }) {
  const [r, setR] = useState({ tableId: '', name: '', phone: '', at: '', guests: 2 })
  return (
    <Modal open={open} onClose={onClose} title="New reservation" footer={<Btn disabled={!r.tableId || !r.name || !r.at} onClick={() => onSave({ ...r, id: uid('r-') })}>Save</Btn>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Table"><Select value={r.tableId} onChange={(e) => setR({ ...r, tableId: e.target.value })}><option value="">Choose…</option>{tables.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.seats})</option>)}</Select></Field>
        <Field label="Guests"><Input type="number" value={r.guests} onChange={(e) => setR({ ...r, guests: Number(e.target.value) })} /></Field>
        <Field label="Name"><Input value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} /></Field>
        <Field label="Phone"><Input value={r.phone} onChange={(e) => setR({ ...r, phone: e.target.value })} /></Field>
        <Field label="Date & time" className="col-span-2"><Input type="datetime-local" value={r.at} onChange={(e) => setR({ ...r, at: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
