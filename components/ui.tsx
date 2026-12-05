'use client'
import { X } from 'lucide-react'
import { ReactNode, forwardRef, useEffect } from 'react'

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')

/** Base classes, minus any width / height / background the caller overrides. */
const GROUPS = [/^w-/, /^h-/, /^bg-/, /^p-/, /^min-h-/]
export function tw(base: string, extra?: string) {
  if (!extra) return base
  const ex = extra.split(/\s+/)
  const drop = GROUPS.filter((g) => ex.some((c) => g.test(c)))
  return [...base.split(/\s+/).filter((c) => !drop.some((g) => g.test(c))), ...ex].join(' ')
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={tw('rounded-2xl border border-cream-300/70 bg-white shadow-card', className)}>{children}</div>
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'primary' | 'dark' | 'ghost' | 'soft' | 'danger'; size?: 'sm' | 'md' | 'lg' }
export function Btn({ tone = 'primary', size = 'md', className = '', ...p }: BtnProps) {
  const t = {
    primary: 'bg-momo-500 text-white hover:bg-momo-600 shadow-[0_8px_18px_-8px_rgba(242,113,28,.8)]',
    dark: 'bg-forest-800 text-white hover:bg-forest-700',
    ghost: 'bg-transparent text-forest-800 hover:bg-forest-50 border border-cream-300',
    soft: 'bg-forest-50 text-forest-800 hover:bg-forest-100',
    danger: 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200',
  }[tone]
  const s = { sm: 'h-8 px-3 text-xs', md: 'h-10 px-4 text-sm', lg: 'h-12 px-6 text-base' }[size]
  return <button {...p} className={cx('inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition active:scale-[.98] disabled:opacity-40 disabled:pointer-events-none', t, s, className)} />
}

export function Field({ label, children, hint, className = '' }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-forest-700/70">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-forest-700/60">{hint}</span>}
    </label>
  )
}

export const inputCls = 'h-10 w-full rounded-xl border border-cream-300 bg-cream-50 px-3 text-sm text-forest-900 outline-none transition focus:border-momo-400 focus:bg-white focus:ring-4 focus:ring-momo-100'

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input(p, ref) {
  return <input ref={ref} {...p} className={tw(inputCls, p.className)} />
})
export function Select(p: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={tw(inputCls, p.className)} />
}
export function Textarea(p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...p} className={tw(tw(inputCls, 'h-auto min-h-[80px] py-2'), p.className)} />
}

export function Modal({ open, onClose, title, children, wide, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean | 'xl'; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-forest-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4 animate-fade" onMouseDown={onClose}>
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className={cx('flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-3xl bg-cream-50 shadow-lift sm:rounded-3xl animate-pop', wide === 'xl' ? 'sm:max-w-5xl' : wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}
      >
        <div className="flex items-center justify-between border-b border-cream-300 px-6 py-4">
          <h3 className="font-display text-xl font-semibold text-forest-900">{title}</h3>
          <button onClick={onClose} className="rounded-full p-2 text-forest-700 hover:bg-cream-200" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-cream-300 bg-white px-6 py-4">{footer}</div>}
      </div>
    </div>
  )
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-forest-900">{title}</h1>
        {sub && <p className="mt-1 text-sm text-forest-700/70">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

export function Badge({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold', className || 'bg-cream-200 text-forest-800')}>{children}</span>
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: ReactNode }[] }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-cream-200/80 p-1">
      {items.map((i) => (
        <button key={i.id} onClick={() => onChange(i.id)} className={cx('rounded-xl px-4 py-2 text-sm font-semibold transition', value === i.id ? 'bg-white text-forest-900 shadow-sm' : 'text-forest-700/70 hover:text-forest-900')}>
          {i.label}
        </button>
      ))}
    </div>
  )
}

export function Stat({ label, value, sub, icon, tone = 'forest' }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; tone?: 'forest' | 'momo' | 'rose' | 'sky' }) {
  const bg = { forest: 'bg-forest-50 text-forest-700', momo: 'bg-momo-50 text-momo-600', rose: 'bg-rose-50 text-rose-600', sky: 'bg-sky-50 text-sky-700' }[tone]
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-forest-700/60">{label}</span>
        {icon && <span className={cx('rounded-xl p-2', bg)}>{icon}</span>}
      </div>
      <div className="mt-2 font-display text-[28px] font-semibold leading-none text-forest-900">{value}</div>
      {sub && <div className="mt-2 text-xs text-forest-700/70">{sub}</div>}
    </Card>
  )
}

export function Empty({ title, sub, icon }: { title: string; sub?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      <div className="mb-3 rounded-2xl bg-cream-200 p-4 text-forest-700">{icon}</div>
      <div className="font-semibold text-forest-900">{title}</div>
      {sub && <div className="mt-1 max-w-xs text-sm text-forest-700/60">{sub}</div>}
    </div>
  )
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="inline-flex items-center gap-2 text-sm text-forest-800">
      <span className={cx('relative h-6 w-11 rounded-full transition', on ? 'bg-forest-600' : 'bg-cream-300')}>
        <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition', on ? 'left-[22px]' : 'left-0.5')} />
      </span>
      {label}
    </button>
  )
}
