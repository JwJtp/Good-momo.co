'use client'
import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { Banknote, CreditCard, Plus, Smartphone, SplitSquareHorizontal, Trash2 } from 'lucide-react'
import type { Payment, PayMethod } from '@/lib/types'
import { inr, round2 } from '@/lib/utils'
import { Btn, Input, Modal, Select, cx } from './ui'

type Mode = PayMethod | 'split'

export function PaymentModal({ open, amount, onClose, onPaid, title = 'Collect payment' }: { open: boolean; amount: number; onClose: () => void; onPaid: (p: Payment[]) => void; title?: string }) {
  const [mode, setMode] = useState<Mode>('upi')
  const [tendered, setTendered] = useState('')
  const [ref, setRef] = useState('')
  const [split, setSplit] = useState<Payment[]>([])
  const [qr, setQr] = useState('')

  useEffect(() => {
    if (!open) return
    setMode('upi'); setTendered(''); setRef('')
    setSplit([{ method: 'cash', amount: Math.round(amount / 2) }, { method: 'upi', amount: amount - Math.round(amount / 2) }])
    QRCode.toDataURL(`upi://pay?pa=goodmomoco@okaxis&pn=GOOD%20MOMO%20CO&am=${amount}&cu=INR`, { margin: 1, width: 220, color: { dark: '#0d2a1c', light: '#ffffff' } }).then(setQr)
  }, [open, amount])

  const cash = Number(tendered || 0)
  const change = round2(cash - amount)
  const splitSum = split.reduce((s, p) => s + Number(p.amount || 0), 0)
  const quick = useMemo(() => Array.from(new Set([amount, Math.ceil(amount / 50) * 50, Math.ceil(amount / 100) * 100, Math.ceil(amount / 500) * 500, 2000])).filter((x) => x >= amount).slice(0, 5), [amount])

  const ok = mode === 'cash' ? cash >= amount : mode === 'split' ? Math.abs(splitSum - amount) < 0.5 : true
  const confirm = () => {
    if (mode === 'split') onPaid(split.filter((p) => p.amount > 0).map((p) => ({ ...p, amount: Number(p.amount) })))
    else onPaid([{ method: mode, amount, ref: ref || undefined }])
  }

  const tabs: { id: Mode; label: string; icon: any }[] = [
    { id: 'upi', label: 'UPI', icon: Smartphone },
    { id: 'cash', label: 'Cash', icon: Banknote },
    { id: 'card', label: 'Card', icon: CreditCard },
    { id: 'split', label: 'Split', icon: SplitSquareHorizontal },
  ]

  return (
    <Modal open={open} onClose={onClose} title={title} footer={
      <>
        <Btn tone="ghost" onClick={onClose}>Back</Btn>
        <Btn size="lg" disabled={!ok} onClick={confirm} className="min-w-[200px]">Confirm {inr(amount)}</Btn>
      </>
    }>
      <div className="mb-5 rounded-2xl bg-forest-900 p-5 text-center text-cream-50">
        <div className="text-xs font-semibold uppercase tracking-[.2em] text-momo-300">Amount due</div>
        <div className="mt-1 font-display text-5xl font-semibold">{inr(amount)}</div>
      </div>
      <div className="mb-5 grid grid-cols-4 gap-2">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setMode(t.id)} className={cx('flex flex-col items-center gap-1 rounded-2xl border-2 py-3 text-sm font-semibold transition', mode === t.id ? 'border-momo-500 bg-momo-50 text-momo-600' : 'border-cream-300 bg-white text-forest-800 hover:border-momo-300')}>
            <t.icon size={20} />{t.label}
          </button>
        ))}
      </div>

      {mode === 'upi' && (
        <div className="flex flex-col items-center gap-3">
          {qr && <img src={qr} alt="UPI QR" className="h-48 w-48 rounded-2xl border border-cream-300 bg-white p-2" />}
          <p className="text-center text-sm text-forest-700/70">Customer scans with any UPI app. Confirm once the payment shows as received.</p>
          <Input placeholder="UPI reference (optional)" value={ref} onChange={(e) => setRef(e.target.value)} />
        </div>
      )}
      {mode === 'cash' && (
        <div>
          <Input autoFocus inputMode="numeric" placeholder="Cash received" value={tendered} onChange={(e) => setTendered(e.target.value.replace(/[^\d.]/g, ''))} className="h-14 text-2xl font-semibold" />
          <div className="mt-3 flex flex-wrap gap-2">
            {quick.map((q) => <Btn key={q} tone="soft" onClick={() => setTendered(String(q))}>{inr(q)}</Btn>)}
          </div>
          <div className={cx('mt-4 rounded-2xl p-4 text-center', change >= 0 && cash ? 'bg-emerald-50 text-emerald-800' : 'bg-cream-200 text-forest-700')}>
            <div className="text-xs font-semibold uppercase tracking-wider">Change to return</div>
            <div className="font-display text-3xl font-semibold">{cash ? inr(Math.max(0, change)) : '—'}</div>
          </div>
        </div>
      )}
      {mode === 'card' && <Input placeholder="Card / terminal approval code (optional)" value={ref} onChange={(e) => setRef(e.target.value)} />}
      {mode === 'split' && (
        <div className="space-y-2">
          {split.map((p, i) => (
            <div key={i} className="flex gap-2">
              <Select value={p.method} onChange={(e) => setSplit(split.map((x, j) => (j === i ? { ...x, method: e.target.value as PayMethod } : x)))} className="w-32">
                <option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option>
              </Select>
              <Input inputMode="numeric" value={p.amount} onChange={(e) => setSplit(split.map((x, j) => (j === i ? { ...x, amount: Number(e.target.value.replace(/[^\d.]/g, '')) } : x)))} />
              <Btn tone="danger" onClick={() => setSplit(split.filter((_, j) => j !== i))}><Trash2 size={16} /></Btn>
            </div>
          ))}
          <div className="flex items-center justify-between pt-1">
            <Btn tone="soft" size="sm" onClick={() => setSplit([...split, { method: 'card', amount: Math.max(0, round2(amount - splitSum)) }])}><Plus size={14} /> Add payment</Btn>
            <span className={cx('text-sm font-semibold', Math.abs(splitSum - amount) < 0.5 ? 'text-emerald-700' : 'text-rose-600')}>
              {inr(splitSum)} of {inr(amount)} {Math.abs(splitSum - amount) >= 0.5 && `(${splitSum > amount ? 'over' : 'short'} ${inr(Math.abs(amount - splitSum))})`}
            </span>
          </div>
        </div>
      )}
    </Modal>
  )
}
