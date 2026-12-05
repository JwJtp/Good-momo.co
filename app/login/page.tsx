'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Delete, ShieldCheck, Zap, LineChart, ChefHat } from 'lucide-react'
import { useStore } from '@/lib/store'
import { GlassMomoHero } from '@/components/brand'
import { Logo, useMounted } from '@/components/AppShell'
import { cx } from '@/components/ui'

const ROLES = [
  { pin: '1111', role: 'Owner', note: 'Everything' },
  { pin: '2222', role: 'Manager', note: 'Ops & reports' },
  { pin: '3333', role: 'Cashier', note: 'POS & tables' },
  { pin: '4444', role: 'Kitchen', note: 'KDS only' },
  { pin: '5555', role: 'Inventory', note: 'Stock & recipes' },
]

export default function Login() {
  const mounted = useMounted()
  const router = useRouter()
  const login = useStore((s) => s.login)
  const seeded = useStore((s) => s.seeded)
  const seed = useStore((s) => s.seed)
  const [pin, setPin] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => { if (mounted && !seeded) seed() }, [mounted, seeded, seed])

  const go = (p: string) => {
    const u = login(p)
    if (!u) { setErr('That PIN didn’t match an active staff member.'); setPin(''); return }
    router.replace(u.role === 'kitchen' ? '/kitchen' : u.role === 'cashier' ? '/pos' : u.role === 'inventory' ? '/inventory' : '/dashboard')
  }
  const press = (d: string) => {
    setErr('')
    const next = (pin + d).slice(0, 4)
    setPin(next)
    if (next.length === 4) setTimeout(() => go(next), 120)
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key)
      if (e.key === 'Backspace') setPin((p) => p.slice(0, -1))
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <section className="relative hidden overflow-hidden bg-forest-900 lg:block">
        {mounted && <GlassMomoHero className="absolute inset-0" />}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-8">
          <Logo light />
          <span className="rounded-full border border-cream-100/20 bg-forest-950/40 px-3 py-1 text-xs font-semibold text-cream-100/80 backdrop-blur">Restaurant OS</span>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-950/90 via-forest-950/40 to-transparent p-10 pt-24">
          <p className="max-w-md font-display text-3xl font-semibold leading-tight text-cream-50">Fast billing. Sharp costing. <span className="text-momo-400">More profit on every plate.</span></p>
          <div className="mt-6 grid max-w-lg grid-cols-3 gap-3 text-xs text-cream-100/80">
            {[[Zap, '3-tap billing'], [ChefHat, 'Live kitchen'], [LineChart, 'Real-time P&L']].map(([I, t]: any) => (
              <div key={t} className="flex items-center gap-2 rounded-xl border border-cream-100/10 bg-forest-950/40 px-3 py-2 backdrop-blur"><I size={14} className="text-momo-400" />{t}</div>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-col items-center justify-center bg-cream-100 px-6 py-10">
        <div className="mb-8 lg:hidden"><Logo /></div>
        <div className="w-full max-w-sm">
          <h1 className="font-display text-3xl font-semibold text-forest-900">Sign in to your counter</h1>
          <p className="mt-1 text-sm text-forest-700/70">Enter your 4-digit staff PIN.</p>

          <div className="my-7 flex justify-center gap-3">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={cx('h-4 w-4 rounded-full border-2 transition', pin.length > i ? 'scale-110 border-momo-500 bg-momo-500' : 'border-forest-700/30')} />
            ))}
          </div>
          {err && <p className="-mt-3 mb-4 text-center text-sm font-semibold text-rose-600">{err}</p>}

          <div className="grid grid-cols-3 gap-3">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((d, i) =>
              d === '' ? <span key={i} /> : (
                <button key={i} onClick={() => (d === 'del' ? setPin((p) => p.slice(0, -1)) : press(d))} className="grid h-16 place-items-center rounded-2xl bg-white text-2xl font-semibold text-forest-900 shadow-card transition hover:bg-forest-50 active:scale-95">
                  {d === 'del' ? <Delete size={22} /> : d}
                </button>
              ),
            )}
          </div>

          <div className="mt-8 rounded-2xl border border-dashed border-cream-300 bg-white/60 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-forest-700/70"><ShieldCheck size={14} /> Demo logins</div>
            <div className="grid grid-cols-2 gap-2">
              {ROLES.map((r) => (
                <button key={r.pin} onClick={() => go(r.pin)} className="rounded-xl bg-cream-100 px-3 py-2 text-left transition hover:bg-momo-50">
                  <div className="text-sm font-semibold text-forest-900">{r.role} <span className="font-mono text-momo-600">{r.pin}</span></div>
                  <div className="text-[11px] text-forest-700/60">{r.note}</div>
                </button>
              ))}
            </div>
          </div>
          <a href="/qr?table=t-1" className="mt-5 block text-center text-sm font-semibold text-momo-600 hover:underline">Open the customer QR menu →</a>
        </div>
      </section>
    </div>
  )
}
