'use client'
import { useStore } from '@/lib/store'
import type { Order } from '@/lib/types'
import { fmtDateTime, inr, orderTypeLabel, round2 } from '@/lib/utils'

/** 80 mm thermal-style receipt. `window.print()` prints only this block (see globals.css). */
export function Receipt({ order, print = false }: { order: Order; print?: boolean }) {
  const s = useStore((x) => x.settings)
  const table = useStore((x) => x.tables.find((t) => t.id === order.tableId))
  const half = round2(order.tax / 2)
  return (
    <div className={`${print ? 'print-area' : ''} mx-auto w-full max-w-[320px] bg-white p-5 font-mono text-[12px] leading-5 text-black`}>
      <div className="text-center">
        <div className="font-display text-lg font-bold tracking-tight">{s.businessName}</div>
        <div>{s.address}</div>
        <div>{s.phone} · GSTIN {s.gstin}</div>
      </div>
      <div className="my-2 border-t border-dashed border-black/50" />
      <div className="flex justify-between"><span>Bill #{order.no}</span><span>{fmtDateTime(order.createdAt)}</span></div>
      <div className="flex justify-between"><span>{orderTypeLabel[order.type]}{table ? ` · ${table.name}` : ''}</span><span>{order.payStatus.toUpperCase()}</span></div>
      {order.customerName && <div>Guest: {order.customerName} {order.phone ? `(${order.phone})` : ''}</div>}
      <div className="my-2 border-t border-dashed border-black/50" />
      {order.lines.map((l) => (
        <div key={l.key} className="mb-1">
          <div className="flex justify-between gap-2"><span>{l.qty} × {l.name}</span><span>{inr(l.price * l.qty, true)}</span></div>
          {(l.variant || l.addons.length > 0) && <div className="pl-4 text-[11px] text-black/70">{[l.variant, ...l.addons.map((a) => '+' + a.name)].filter(Boolean).join(', ')}</div>}
          {l.note && <div className="pl-4 text-[11px] italic text-black/70">“{l.note}”</div>}
        </div>
      ))}
      <div className="my-2 border-t border-dashed border-black/50" />
      <Row k="Subtotal" v={inr(order.subtotal, true)} />
      {order.discount > 0 && <Row k={`Discount${order.discountNote ? ' (' + order.discountNote + ')' : ''}`} v={'-' + inr(order.discount, true)} />}
      <Row k={`CGST ${s.taxRate / 2}%`} v={inr(half, true)} />
      <Row k={`SGST ${s.taxRate / 2}%`} v={inr(round2(order.tax - half), true)} />
      {order.roundOff !== 0 && <Row k="Round off" v={inr(order.roundOff, true)} />}
      <div className="mt-1 flex justify-between text-[15px] font-bold"><span>TOTAL</span><span>{inr(order.total, true)}</span></div>
      {order.payments.length > 0 && (
        <>
          <div className="my-2 border-t border-dashed border-black/50" />
          {order.payments.map((p, i) => <Row key={i} k={`Paid · ${p.method.toUpperCase()}${p.ref ? ' ' + p.ref : ''}`} v={inr(p.amount, true)} />)}
        </>
      )}
      {order.refund && <Row k="Refunded" v={'-' + inr(order.refund.amount, true)} />}
      <div className="my-2 border-t border-dashed border-black/50" />
      <div className="text-center">{s.receiptFooter}</div>
    </div>
  )
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between"><span>{k}</span><span>{v}</span></div>
)

export function whatsappBill(order: Order, business: string) {
  const lines = order.lines.map((l) => `${l.qty} x ${l.name}${l.variant ? ' (' + l.variant + ')' : ''} — ₹${l.price * l.qty}`).join('\n')
  const text = `*${business}*\nBill #${order.no}\n${lines}\nTotal: *₹${order.total}*\nThank you for eating good! 🥟`
  const phone = (order.phone || '').replace(/\D/g, '')
  return `https://wa.me/${phone ? '91' + phone.slice(-10) : ''}?text=${encodeURIComponent(text)}`
}
