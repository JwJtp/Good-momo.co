'use client'
import { Input, cx } from './ui'

export const PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: 'month', label: 'This month' },
  { id: 'custom', label: 'Custom' },
]

export function RangePicker({ preset, setPreset, custom, setCustom }: { preset: string; setPreset: (p: string) => void; custom: { from: string; to: string }; setCustom: (c: { from: string; to: string }) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-white p-1 shadow-sm">
        {PRESETS.map((p) => (
          <button key={p.id} onClick={() => setPreset(p.id)} className={cx('rounded-xl px-3 py-1.5 text-xs font-semibold', preset === p.id ? 'bg-forest-800 text-white' : 'text-forest-700 hover:bg-cream-100')}>{p.label}</button>
        ))}
      </div>
      {preset === 'custom' && (
        <div className="flex items-center gap-1">
          <Input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className="h-9 w-40" />
          <span className="text-xs">to</span>
          <Input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className="h-9 w-40" />
        </div>
      )}
    </div>
  )
}
