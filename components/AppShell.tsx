'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ReactNode, useEffect, useRef, useState } from 'react'
import {
  BarChart3, Bell, BookOpen, Boxes, ChefHat, ClipboardList, CreditCard, LayoutDashboard, LogOut, Menu as MenuIcon, QrCode,
  Receipt, Settings, Sparkles, Store, Table2, Users, UserCog, Wallet, X,
} from 'lucide-react'
import { canSee, useMe, useStore } from '@/lib/store'
import { beep } from '@/lib/utils'
import { useHubBridge } from '@/lib/hub'
import { cx } from './ui'

const NAV = [
  { group: 'Run', items: [
    { id: 'dashboard', href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'pos', href: '/pos', label: 'POS Billing', icon: CreditCard },
    { id: 'orders', href: '/orders', label: 'Orders', icon: Receipt },
    { id: 'kitchen', href: '/kitchen', label: 'Kitchen Display', icon: ChefHat },
    { id: 'tables', href: '/tables', label: 'Tables', icon: Table2 },
  ] },
  { group: 'Menu & Stock', items: [
    { id: 'menu', href: '/menu', label: 'Menu Management', icon: BookOpen },
    { id: 'recipes', href: '/recipes', label: 'Recipes & Costing', icon: ClipboardList },
    { id: 'inventory', href: '/inventory', label: 'Inventory', icon: Boxes },
  ] },
  { group: 'People', items: [
    { id: 'customers', href: '/customers', label: 'Customers & Loyalty', icon: Users },
    { id: 'staff', href: '/staff', label: 'Staff & Attendance', icon: UserCog },
  ] },
  { group: 'Money', items: [
    { id: 'expenses', href: '/expenses', label: 'Expenses', icon: Wallet },
    { id: 'reports', href: '/reports', label: 'Reports & P&L', icon: BarChart3 },
    { id: 'insights', href: '/insights', label: 'AI Insights', icon: Sparkles },
  ] },
  { group: 'Setup', items: [
    { id: 'settings', href: '/settings', label: 'Settings', icon: Settings },
  ] },
]

export function Logo({ light = false, small = false }: { light?: boolean; small?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className={cx('grid place-items-center rounded-2xl bg-momo-500 text-white shadow-[0_8px_20px_-8px_rgba(242,113,28,.9)]', small ? 'h-9 w-9' : 'h-11 w-11')}>
        <svg viewBox="0 0 40 40" className={small ? 'h-6 w-6' : 'h-7 w-7'}>
          <path d="M5 26 C4 15 12 8 20 7.5 C28 8 36 15 35 26 C31 31 9 31 5 26Z" fill="#fff4ea" />
          <path d="M20 8 C18 15 14 20 9 23 M20 8 C20 16 20 21 20 27 M20 8 C22 15 26 20 31 23" stroke="#d9590b" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <circle cx="20" cy="8" r="2.6" fill="#fff4ea" />
        </svg>
      </div>
      <div className="leading-none">
        <div className={cx('font-display font-bold tracking-tight', small ? 'text-base' : 'text-lg', light ? 'text-cream-50' : 'text-forest-900')}>GOOD MOMO CO.</div>
        <div className={cx('mt-1 text-[10px] font-semibold uppercase tracking-[.2em]', light ? 'text-momo-300' : 'text-momo-600')}>Est. 2024 · POS</div>
      </div>
    </div>
  )
}

export function useMounted() {
  const [m, setM] = useState(false)
  useEffect(() => setM(true), [])
  return m
}

/** Keeps every open tab (POS, kitchen screen, QR menu) on the same data. */
export function useLiveSync() {
  useEffect(() => {
    const on = (e: StorageEvent) => { if (e.key === 'goodmomo-pos-v1') useStore.persist.rehydrate() }
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [])
}

export function Toasts() {
  const toasts = useStore((s) => s.toasts)
  const dismiss = useStore((s) => s.dismiss)
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(92vw,380px)] flex-col gap-2">
      {toasts.map((t) => (
        <button key={t.id} onClick={() => dismiss(t.id)} className={cx('pointer-events-auto animate-slidein rounded-2xl px-4 py-3 text-left text-sm font-semibold shadow-lift', t.tone === 'ok' ? 'bg-forest-800 text-cream-50' : t.tone === 'warn' ? 'bg-momo-500 text-white' : 'bg-rose-600 text-white')}>
          {t.text}
        </button>
      ))}
    </div>
  )
}

export default function AppShell({ children }: { children: ReactNode }) {
  const mounted = useMounted()
  const router = useRouter()
  const path = usePathname()
  const me = useMe()
  const seeded = useStore((s) => s.seeded)
  const seed = useStore((s) => s.seed)
  const logout = useStore((s) => s.logout)
  const settings = useStore((s) => s.settings)
  const orders = useStore((s) => s.orders)
  const [open, setOpen] = useState(false)
  const [now, setNow] = useState<Date | null>(null)
  useLiveSync()
  useHubBridge(mounted && !!me && seeded && me.role !== 'inventory')

  useEffect(() => { if (mounted && !seeded) seed() }, [mounted, seeded, seed])
  useEffect(() => { if (mounted && !me) router.replace('/login') }, [mounted, me, router])
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t) }, [])
  useEffect(() => setOpen(false), [path])

  // Ready notifications for the counter, and a bell for new QR orders
  const seen = useRef<Map<string, string> | null>(null)
  useEffect(() => {
    if (!mounted) return
    const prev = seen.current
    const next = new Map(orders.slice(0, 80).map((o) => [o.id, o.status]))
    if (prev && me && me.role !== 'kitchen') {
      for (const o of orders.slice(0, 80)) {
        const was = prev.get(o.id)
        if (o.status === 'ready' && was && was !== 'ready') { useStore.getState().toast(`🔔 Order #${o.no} is READY for pickup`, 'warn'); beep() }
        if (!was && o.source === 'qr') { useStore.getState().toast(`New QR order #${o.no} from ${o.tableId ? useStore.getState().tables.find((t) => t.id === o.tableId)?.name : 'guest'}`); beep() }
      }
    }
    seen.current = next
  }, [orders, mounted, me])

  if (!mounted || !me) return <div className="grid min-h-screen place-items-center bg-forest-900"><div className="h-10 w-10 animate-spin rounded-full border-4 border-momo-500 border-t-transparent" /></div>

  const pageId = path.split('/')[1] || 'dashboard'
  const allowed = canSee(me.role, pageId)
  const readyCount = orders.filter((o) => o.status === 'ready').length
  const liveCount = orders.filter((o) => ['new', 'accepted', 'preparing'].includes(o.status)).length

  const side = (
    <aside className="flex h-full w-72 flex-col bg-forest-900 text-cream-100">
      <div className="flex items-center justify-between px-5 pb-4 pt-5">
        <Logo light />
        <button className="lg:hidden rounded-lg p-2 hover:bg-forest-800" onClick={() => setOpen(false)}><X size={18} /></button>
      </div>
      <div className="mx-4 mb-3 flex items-center gap-2 rounded-xl bg-forest-800/70 px-3 py-2 text-xs">
        <Store size={14} className="text-momo-300" />
        <span className="font-semibold">{settings.branch}</span>
        <span className="ml-auto flex items-center gap-1 text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />Live</span>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {NAV.map((g) => {
          const items = g.items.filter((i) => canSee(me.role, i.id))
          if (!items.length) return null
          return (
            <div key={g.group}>
              <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[.2em] text-cream-100/40">{g.group}</div>
              {items.map((i) => {
                const active = pageId === i.id
                const Icon = i.icon
                return (
                  <Link key={i.id} href={i.href} className={cx('group mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition', active ? 'bg-momo-500 text-white shadow-[0_10px_24px_-12px_rgba(242,113,28,.9)]' : 'text-cream-100/75 hover:bg-forest-800 hover:text-white')}>
                    <Icon size={18} />
                    {i.label}
                    {i.id === 'kitchen' && liveCount > 0 && <span className={cx('ml-auto rounded-full px-2 text-[11px]', active ? 'bg-white/25' : 'bg-momo-500 text-white')}>{liveCount}</span>}
                    {i.id === 'orders' && readyCount > 0 && <span className="ml-auto rounded-full bg-emerald-500 px-2 text-[11px] text-white">{readyCount} ready</span>}
                  </Link>
                )
              })}
            </div>
          )
        })}
        <div>
          <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[.2em] text-cream-100/40">Customer</div>
          <a href="/qr?table=t-1" target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-cream-100/75 hover:bg-forest-800 hover:text-white">
            <QrCode size={18} /> QR Digital Menu ↗
          </a>
        </div>
      </nav>
      <div className="border-t border-forest-800 p-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-momo-500 font-bold text-white">{me.name[0]}</div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{me.name}</div>
            <div className="text-[11px] uppercase tracking-wider text-momo-300">{me.role}</div>
          </div>
          <button title="Log out" onClick={() => { logout(); router.replace('/login') }} className="rounded-lg p-2 text-cream-100/70 hover:bg-forest-800 hover:text-white"><LogOut size={18} /></button>
        </div>
      </div>
    </aside>
  )

  return (
    <div className="flex min-h-screen bg-cream-100">
      <div className="sticky top-0 hidden h-screen lg:block">{side}</div>
      {open && (
        <div className="fixed inset-0 z-40 flex lg:hidden" onClick={() => setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="animate-slidein">{side}</div>
          <div className="flex-1 bg-forest-950/50" />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-cream-300/70 bg-cream-100/85 px-4 backdrop-blur-md lg:px-8">
          <button className="rounded-xl p-2 hover:bg-cream-200 lg:hidden" onClick={() => setOpen(true)}><MenuIcon size={20} /></button>
          <div className="lg:hidden"><Logo small /></div>
          <div className="ml-auto flex items-center gap-2 text-sm">
            <span className="hidden rounded-xl bg-white px-3 py-1.5 font-semibold text-forest-800 shadow-sm sm:inline">
              {now?.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · {now?.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </span>
            <Link href="/orders" className="relative rounded-xl bg-white p-2 shadow-sm hover:bg-cream-50" title="Ready orders">
              <Bell size={18} />
              {readyCount > 0 && <span className="pulse-ring absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-momo-500 px-1 text-[10px] font-bold text-white">{readyCount}</span>}
            </Link>
            {canSee(me.role, 'pos') && pageId !== 'pos' && <Link href="/pos" className="hidden rounded-xl bg-momo-500 px-4 py-2 font-semibold text-white shadow-[0_8px_18px_-8px_rgba(242,113,28,.8)] hover:bg-momo-600 sm:inline">+ New bill</Link>}
          </div>
        </header>
        <main className={cx('flex-1', pageId === 'pos' ? '' : 'px-4 py-6 lg:px-8 lg:py-8')}>
          {allowed ? children : (
            <div className="mx-auto mt-20 max-w-md rounded-3xl bg-white p-10 text-center shadow-card">
              <div className="font-display text-2xl font-semibold">No access</div>
              <p className="mt-2 text-sm text-forest-700/70">Your role ({me.role}) can’t open this page. Ask the owner to change your permissions.</p>
            </div>
          )}
        </main>
      </div>
      <Toasts />
    </div>
  )
}
