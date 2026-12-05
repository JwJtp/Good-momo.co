'use client'
import { useMemo, useState } from 'react'
import { Clock, Plus, ShieldCheck } from 'lucide-react'
import { useMe, useStore } from '@/lib/store'
import type { Staff } from '@/lib/types'
import { fmtDateTime, fmtTime, inr, isToday, uid } from '@/lib/utils'
import { Badge, Btn, Card, Field, Input, Modal, PageHeader, Select, Tabs, Toggle } from '@/components/ui'

const ROLE_INFO: Record<string, string> = {
  owner: 'Everything, incl. settings & reports',
  manager: 'Operations, menu, stock, reports',
  cashier: 'POS, orders, tables, customers',
  kitchen: 'Kitchen display only',
  inventory: 'Inventory, recipes, menu',
}

export default function StaffPage() {
  const me = useMe()!
  const staff = useStore((s) => s.staff)
  const attendance = useStore((s) => s.attendance)
  const orders = useStore((s) => s.orders)
  const audit = useStore((s) => s.audit)
  const saveStaff = useStore((s) => s.saveStaff)
  const clock = useStore((s) => s.clock)
  const toast = useStore((s) => s.toast)
  const [tab, setTab] = useState<'team' | 'attendance' | 'activity'>('team')
  const [edit, setEdit] = useState<Staff | null>(null)

  const perf = useMemo(() => {
    const m = new Map<string, { bills: number; sales: number; discounts: number }>()
    for (const o of orders) {
      if (!o.staffId || o.status === 'cancelled') continue
      const x = m.get(o.staffId) || { bills: 0, sales: 0, discounts: 0 }
      x.bills++; x.sales += o.total; x.discounts += o.discount
      m.set(o.staffId, x)
    }
    return m
  }, [orders])

  const hours = (sid: string) => attendance.filter((a) => a.staffId === sid && isToday(a.in)).reduce((s, a) => s + ((a.out ? new Date(a.out).getTime() : Date.now()) - new Date(a.in).getTime()) / 3600e3, 0)

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader title="Staff & attendance" sub="Role-based access, PIN logins, permissions and an audit trail of important actions.">
        {me.role === 'owner' && <Btn onClick={() => setEdit({ id: uid('u-'), name: '', role: 'cashier', pin: '', phone: '', active: true, maxDiscount: 10, canRefund: false })}><Plus size={16} /> Add staff</Btn>}
      </PageHeader>
      <div className="mb-5"><Tabs value={tab} onChange={(v) => setTab(v as any)} items={[{ id: 'team', label: 'Team' }, { id: 'attendance', label: 'Attendance & shifts' }, { id: 'activity', label: 'Audit log' }]} /></div>

      {tab === 'team' && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {staff.map((s) => {
            const p = perf.get(s.id)
            const open = attendance.find((a) => a.staffId === s.id && !a.out)
            return (
              <Card key={s.id} className="p-5">
                <div className="flex items-start gap-3">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-800 text-lg font-bold text-white">{s.name[0]}</div>
                  <div className="flex-1">
                    <div className="font-semibold">{s.name} {!s.active && <Badge className="bg-rose-50 text-rose-700">Inactive</Badge>}</div>
                    <div className="text-xs capitalize text-momo-600">{s.role}</div>
                    <div className="text-[11px] text-forest-700/60">{ROLE_INFO[s.role]}</div>
                  </div>
                  {open ? <Badge className="bg-emerald-50 text-emerald-700">On shift</Badge> : <Badge>Off</Badge>}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-cream-100 p-2"><div className="font-semibold">{p?.bills || 0}</div>bills</div>
                  <div className="rounded-xl bg-cream-100 p-2"><div className="font-semibold">{inr(p?.sales || 0)}</div>billed</div>
                  <div className="rounded-xl bg-cream-100 p-2"><div className="font-semibold">{s.maxDiscount}%</div>max disc.</div>
                </div>
                <div className="mt-4 flex gap-2">
                  <Btn tone={open ? 'dark' : 'soft'} size="sm" className="flex-1" onClick={() => { clock(s.id); toast(`${s.name} clocked ${open ? 'out' : 'in'}`) }}><Clock size={14} /> {open ? 'Clock out' : 'Clock in'}</Btn>
                  {me.role === 'owner' && <Btn tone="ghost" size="sm" onClick={() => setEdit(s)}>Edit</Btn>}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {tab === 'attendance' && (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-cream-100 text-left text-xs uppercase tracking-wider text-forest-700/70"><tr>{['Staff', 'Role', 'Today', 'Shifts (recent)'].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {staff.map((s) => (
                <tr key={s.id} className="border-t border-cream-200">
                  <td className="px-4 py-3 font-semibold">{s.name}</td>
                  <td className="px-4 py-3 capitalize">{s.role}</td>
                  <td className="px-4 py-3">{hours(s.id).toFixed(1)} h</td>
                  <td className="px-4 py-3 text-xs">{attendance.filter((a) => a.staffId === s.id).slice(0, 4).map((a) => `${fmtDateTime(a.in)} → ${a.out ? fmtTime(a.out) : 'now'}`).join(' · ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'activity' && (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-cream-100 text-left text-xs uppercase tracking-wider text-forest-700/70"><tr>{['When', 'Who', 'Action', 'Detail'].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {audit.slice(0, 200).map((a) => (
                <tr key={a.id} className="border-t border-cream-200">
                  <td className="px-4 py-2 whitespace-nowrap">{fmtDateTime(a.at)}</td>
                  <td className="px-4 py-2">{a.by}</td>
                  <td className="px-4 py-2"><Badge>{a.action}</Badge></td>
                  <td className="px-4 py-2 text-forest-700/80">{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!audit.length && <p className="p-8 text-center text-sm text-forest-700/60">Actions such as logins, refunds, price changes and cancellations will appear here.</p>}
        </Card>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.name || 'New staff member'} footer={
        <Btn disabled={!edit?.name || !/^\d{4}$/.test(edit?.pin || '')} onClick={() => {
          if (staff.some((x) => x.pin === edit!.pin && x.id !== edit!.id)) { toast('That PIN is already used', 'err'); return }
          saveStaff(edit!); setEdit(null)
        }}>Save</Btn>
      }>
        {edit && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Phone"><Input value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
            <Field label="Role"><Select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value as any })}>{Object.keys(ROLE_INFO).map((r) => <option key={r} value={r}>{r}</option>)}</Select></Field>
            <Field label="4-digit PIN"><Input inputMode="numeric" value={edit.pin} onChange={(e) => setEdit({ ...edit, pin: e.target.value.replace(/\D/g, '').slice(0, 4) })} /></Field>
            <Field label="Max discount %"><Input type="number" value={edit.maxDiscount} onChange={(e) => setEdit({ ...edit, maxDiscount: Number(e.target.value) })} /></Field>
            <div className="flex flex-col justify-end gap-3 pb-1">
              <Toggle on={edit.canRefund} onChange={(v) => setEdit({ ...edit, canRefund: v })} label="Can refund" />
              <Toggle on={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} label="Active" />
            </div>
            <p className="col-span-2 flex items-center gap-2 text-xs text-forest-700/60"><ShieldCheck size={14} /> {ROLE_INFO[edit.role]}</p>
          </div>
        )}
      </Modal>
    </div>
  )
}
