'use client'
import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useStore } from '@/lib/store'
import type { Expense } from '@/lib/types'
import { fmtDate, inr, uid } from '@/lib/utils'
import { inRange, rangeOf } from '@/lib/analytics'
import { Badge, Btn, Card, Field, Input, Modal, PageHeader, Select, Stat } from '@/components/ui'
import { RangePicker } from '@/components/RangePicker'
import { Bars } from '@/components/charts'

const EXPENSE_CATS = ['Raw materials', 'Rent', 'Salaries', 'Electricity', 'Water', 'Packaging', 'Delivery', 'Maintenance', 'Marketing', 'Miscellaneous']

export default function Expenses() {
  const expenses = useStore((s) => s.expenses)
  const saveExpense = useStore((s) => s.saveExpense)
  const deleteExpense = useStore((s) => s.deleteExpense)
  const [preset, setPreset] = useState('month')
  const [custom, setCustom] = useState({ from: '', to: '' })
  const [cat, setCat] = useState('all')
  const [edit, setEdit] = useState<Expense | null>(null)
  const r = useMemo(() => rangeOf(preset, custom), [preset, custom])
  const list = expenses.filter((e) => inRange(e.at, r) && (cat === 'all' || e.category === cat)).sort((a, b) => b.at.localeCompare(a.at))
  const total = list.reduce((s, e) => s + e.amount, 0)
  const byCat = EXPENSE_CATS.map((c) => ({ name: c, amount: list.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0) })).filter((x) => x.amount)
  const today = expenses.filter((e) => inRange(e.at, rangeOf('today'))).reduce((s, e) => s + e.amount, 0)

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader title="Expenses" sub="Track every rupee going out. Received purchase orders are added here automatically.">
        <Btn onClick={() => setEdit({ id: uid('e-'), category: 'Raw materials', amount: 0, note: '', at: new Date().toISOString() })}><Plus size={16} /> Add expense</Btn>
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <RangePicker preset={preset} setPreset={setPreset} custom={custom} setCustom={setCustom} />
        <Select className="w-48" value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All categories</option>{EXPENSE_CATS.map((c) => <option key={c}>{c}</option>)}</Select>
      </div>
      <div className="mb-5 grid gap-4 md:grid-cols-3">
        <Stat label="Total in range" value={inr(total)} tone="rose" sub={`${list.length} entries`} />
        <Stat label="Today" value={inr(today)} />
        <Stat label="Largest category" value={byCat.sort((a, b) => b.amount - a.amount)[0]?.name || '—'} sub={byCat[0] ? inr(byCat[0].amount) : ''} />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
        <Card className="p-5"><h3 className="mb-3 font-display text-lg font-semibold">By category</h3><Bars data={byCat} x="name" y="amount" horizontal h={320} color="#c2410c" /></Card>
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-cream-100 text-left text-xs uppercase tracking-wider text-forest-700/70"><tr>{['Date', 'Category', 'Note', 'Amount', ''].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {list.slice(0, 150).map((e) => (
                <tr key={e.id} className="border-t border-cream-200">
                  <td className="px-4 py-2">{fmtDate(e.at)}</td>
                  <td className="px-4 py-2"><Badge>{e.category}</Badge></td>
                  <td className="px-4 py-2 text-forest-700/80">{e.note}{e.sample && <span className="ml-1 text-[10px] text-forest-700/40">demo</span>}</td>
                  <td className="px-4 py-2 font-semibold">{inr(e.amount)}</td>
                  <td className="px-4 py-2 text-right"><button onClick={() => setEdit(e)} className="mr-2 text-xs font-semibold text-momo-600">Edit</button><button onClick={() => deleteExpense(e.id)} className="text-rose-500"><Trash2 size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Expense" footer={<Btn disabled={!edit?.amount} onClick={() => { saveExpense(edit!); setEdit(null) }}>Save</Btn>}>
        {edit && <div className="grid grid-cols-2 gap-3">
          <Field label="Category"><Select value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>{EXPENSE_CATS.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <Field label="Amount (₹)"><Input autoFocus type="number" value={edit.amount || ''} onChange={(e) => setEdit({ ...edit, amount: Number(e.target.value) })} /></Field>
          <Field label="Date"><Input type="date" value={edit.at.slice(0, 10)} onChange={(e) => setEdit({ ...edit, at: new Date(e.target.value + 'T12:00').toISOString() })} /></Field>
          <Field label="Note"><Input value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
        </div>}
      </Modal>
    </div>
  )
}
