'use client'
import { useState } from 'react'
import { MessageCircle, Printer } from 'lucide-react'
import { useMe, useStore } from '@/lib/store'
import type { Order, OrderStatus } from '@/lib/types'
import { fmtDateTime, fmtTime, inr, orderTypeLabel } from '@/lib/utils'
import { Btn, Input, Modal, Textarea, cx } from '@/components/ui'
import { Receipt, whatsappBill } from '@/components/Receipt'
import { PaymentModal } from '@/components/PaymentModal'

export function OrderDetail({ order, onClose }: { order: Order; onClose: () => void }) {
  const me = useMe()!
  const s = useStore((x) => x.settings)
  const setStatus = useStore((x) => x.setStatus)
  const payOrder = useStore((x) => x.payOrder)
  const cancelOrder = useStore((x) => x.cancelOrder)
  const refundOrder = useStore((x) => x.refundOrder)
  const toast = useStore((x) => x.toast)
  const [payOpen, setPayOpen] = useState(false)
  const [mode, setMode] = useState<'cancel' | 'refund' | null>(null)
  const [reason, setReason] = useState('')
  const [amount, setAmount] = useState(String(order.total))
  const canRefund = me.canRefund || me.role === 'owner'
  const steps: OrderStatus[] = ['new', 'accepted', 'preparing', 'ready', 'completed']
  const idx = steps.indexOf(order.status)

  return (
    <Modal open onClose={onClose} wide title={<span>Bill #{order.no} <span className="ml-2 align-middle text-sm font-normal text-forest-700/60">{fmtDateTime(order.createdAt)}</span></span>}
      footer={
        <>
          <a href={whatsappBill(order, s.businessName)} target="_blank" rel="noreferrer"><Btn tone="ghost"><MessageCircle size={16} /> WhatsApp</Btn></a>
          <Btn tone="ghost" onClick={() => window.print()}><Printer size={16} /> Print / PDF</Btn>
          {order.payStatus === 'unpaid' && order.status !== 'cancelled' && <Btn onClick={() => setPayOpen(true)}>Settle {inr(order.total)}</Btn>}
        </>
      }>
      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <div>
          {order.status !== 'cancelled' ? (
            <div className="mb-5">
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-forest-700/60">Order tracking</div>
              <div className="flex items-center">
                {steps.map((st, i) => (
                  <div key={st} className="flex flex-1 items-center last:flex-none">
                    <button onClick={() => setStatus(order.id, st)} title={`Set ${st}`} className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold transition', i <= idx ? 'bg-momo-500 text-white' : 'bg-cream-200 text-forest-700/60 hover:bg-momo-100')}>{i + 1}</button>
                    {i < steps.length - 1 && <div className={cx('h-1 flex-1', i < idx ? 'bg-momo-500' : 'bg-cream-200')} />}
                  </div>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[11px] font-semibold capitalize text-forest-700/70">{steps.map((s) => <span key={s}>{s}</span>)}</div>
            </div>
          ) : <div className="mb-5 rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">Cancelled{order.cancelReason ? `: ${order.cancelReason}` : ''}</div>}

          <div className="grid grid-cols-2 gap-3 text-sm">
            <Info k="Type" v={orderTypeLabel[order.type]} />
            <Info k="Source" v={order.source === 'qr' ? 'QR menu' : 'POS'} />
            <Info k="Customer" v={order.customerName || 'Walk-in'} />
            <Info k="Phone" v={order.phone || '—'} />
            {order.address && <Info k="Delivery address" v={order.address} />}
            <Info k="Food cost (recipe)" v={inr(order.cogs, true)} />
            <Info k="Stock deducted" v={order.deducted ? 'Yes' : 'Not yet'} />
            <Info k="Gross profit" v={inr(order.total - order.tax - order.cogs)} />
          </div>
          <div className="mt-4 text-xs font-bold uppercase tracking-wider text-forest-700/60">Timeline</div>
          <ul className="mt-2 space-y-1 text-sm">
            {order.timeline.map((t, i) => <li key={i} className="flex justify-between"><span className="capitalize">{t.status}</span><span className="text-forest-700/60">{fmtTime(t.at)}</span></li>)}
            {order.refund && <li className="flex justify-between text-rose-600"><span>Refund {inr(order.refund.amount)} — {order.refund.reason}</span><span>{fmtTime(order.refund.at)}</span></li>}
          </ul>
          <div className="mt-6 flex flex-wrap gap-2">
            {order.status !== 'cancelled' && order.status !== 'completed' && <Btn tone="danger" size="sm" onClick={() => setMode('cancel')}>Cancel order</Btn>}
            {order.payStatus === 'paid' && !order.refund && (canRefund ? <Btn tone="danger" size="sm" onClick={() => setMode('refund')}>Refund</Btn> : <span className="text-xs text-forest-700/60">Refunds need manager permission.</span>)}
          </div>
          {mode && (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
              <div className="mb-2 font-semibold">{mode === 'cancel' ? 'Cancel this order' : 'Refund this bill'}</div>
              {mode === 'refund' && <Input className="mb-2" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} placeholder="Refund amount" />}
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (required, saved in audit log)" />
              <div className="mt-2 flex gap-2">
                <Btn tone="ghost" size="sm" onClick={() => setMode(null)}>Back</Btn>
                <Btn tone="danger" size="sm" disabled={!reason.trim()} onClick={() => {
                  if (mode === 'cancel') { cancelOrder(order.id, reason); toast(`Order #${order.no} cancelled`) }
                  else { refundOrder(order.id, Math.min(order.total, Number(amount)), reason); toast(`Refunded ${inr(Number(amount))}`) }
                  setMode(null)
                }}>Confirm</Btn>
              </div>
            </div>
          )}
        </div>
        <div className="rounded-2xl border border-cream-300 bg-white"><Receipt order={order} print /></div>
      </div>
      <PaymentModal open={payOpen} amount={order.total} onClose={() => setPayOpen(false)} onPaid={(p) => { payOrder(order.id, p); setPayOpen(false); toast(`Bill #${order.no} settled`) }} />
    </Modal>
  )
}

const Info = ({ k, v }: { k: string; v: string }) => (
  <div className="rounded-xl bg-cream-100 px-3 py-2"><div className="text-[11px] font-semibold uppercase tracking-wider text-forest-700/60">{k}</div><div className="font-semibold">{v}</div></div>
)
