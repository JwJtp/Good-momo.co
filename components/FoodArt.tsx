'use client'
import type { Product } from '@/lib/types'

/** Illustrated stand-in for a product photo: a pleated momo, a dip cup or a cooler glass. */
export function FoodArt({ p, className = '' }: { p: Pick<Product, 'art' | 'images' | 'name'>; className?: string }) {
  if (p.images?.[0]) return <img src={p.images[0]} alt={p.name} className={`h-full w-full object-cover ${className}`} />
  const a = p.art || { kind: 'momo' }
  const id = (p.name || 'x').replace(/[^a-z0-9]/gi, '')
  if (a.kind === 'drink') {
    const c = a.liquid || '#bfe8c4'
    return (
      <svg viewBox="0 0 120 120" className={className}>
        <defs>
          <linearGradient id={`lq${id}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={c} stopOpacity=".95" /><stop offset="1" stopColor={c} /></linearGradient>
        </defs>
        <ellipse cx="60" cy="104" rx="30" ry="5" fill="#0d2a1c" opacity=".12" />
        <path d="M38 30 L82 30 L76 100 Q60 106 44 100 Z" fill="#ffffff" opacity=".55" stroke="#0d2a1c" strokeOpacity=".15" />
        <path d="M41 46 L79 46 L75 98 Q60 103 45 98 Z" fill={`url(#lq${id})`} />
        <circle cx="52" cy="62" r="3" fill="#fff" opacity=".6" /><circle cx="64" cy="76" r="2" fill="#fff" opacity=".6" /><circle cx="58" cy="86" r="2.5" fill="#fff" opacity=".5" />
        <path d="M70 46 Q84 40 86 24" stroke="#f2711c" strokeWidth="4" fill="none" strokeLinecap="round" />
        <circle cx="46" cy="44" r="9" fill="#c6e27a" stroke="#8fb33c" strokeWidth="2" />
        <path d="M46 35 V53 M37 44 H55 M40 38 L52 50 M52 38 L40 50" stroke="#8fb33c" strokeWidth="1" />
        <path d="M66 38 q6 -10 14 -6 q-4 8 -14 6z" fill="#3f9a52" />
      </svg>
    )
  }
  if (a.kind === 'dip') {
    const c = a.liquid || '#d6331f'
    return (
      <svg viewBox="0 0 120 120" className={className}>
        <ellipse cx="60" cy="96" rx="36" ry="7" fill="#0d2a1c" opacity=".12" />
        <path d="M26 56 L94 56 L86 92 Q60 100 34 92 Z" fill="#fffaf1" stroke="#0d2a1c" strokeOpacity=".12" />
        <ellipse cx="60" cy="56" rx="34" ry="10" fill="#fff" stroke="#0d2a1c" strokeOpacity=".12" />
        <ellipse cx="60" cy="57" rx="29" ry="7.5" fill={c} />
        <path d="M44 55 q8 -5 16 0 t16 0" stroke="#fff" strokeOpacity=".45" strokeWidth="2" fill="none" />
        <circle cx="52" cy="58" r="1.5" fill="#fff6" /><circle cx="69" cy="56" r="1.2" fill="#2f7d58" /><circle cx="61" cy="59" r="1.2" fill="#2f7d58" />
      </svg>
    )
  }
  const dough = a.dough || '#efd9ae'
  const fill = a.fill || '#6fae4f'
  return (
    <svg viewBox="0 0 120 120" className={className}>
      <defs>
        <radialGradient id={`dg${id}`} cx=".4" cy=".35" r=".8"><stop offset="0" stopColor="#fff" stopOpacity=".7" /><stop offset=".45" stopColor={dough} /><stop offset="1" stopColor={dough} stopOpacity=".85" /></radialGradient>
      </defs>
      <ellipse cx="60" cy="98" rx="44" ry="8" fill="#0d2a1c" opacity=".13" />
      {/* back momo */}
      <g transform="translate(26 18) scale(.62)" opacity=".95">
        <path d="M14 78 C10 44 34 22 60 20 C86 22 110 44 106 78 C96 92 24 92 14 78Z" fill={`url(#dg${id})`} stroke="#0d2a1c" strokeOpacity=".1" />
        <path d="M60 20 C56 40 46 56 30 66 M60 20 C64 40 74 56 90 66 M60 20 C60 44 60 60 60 72" stroke="#0d2a1c" strokeOpacity=".14" strokeWidth="2" fill="none" />
      </g>
      {/* front momo */}
      <g transform="translate(14 26)">
        <path d="M6 64 C2 34 26 10 52 8 C78 10 100 34 96 64 C86 80 16 80 6 64Z" fill={`url(#dg${id})`} stroke="#0d2a1c" strokeOpacity=".12" />
        <path d="M52 8 C46 26 34 40 18 50 M52 8 C50 28 44 46 34 60 M52 8 C54 28 60 46 70 60 M52 8 C58 26 70 40 86 50" stroke="#0d2a1c" strokeOpacity=".16" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <circle cx="52" cy="9" r="5" fill={dough} stroke="#0d2a1c" strokeOpacity=".15" />
        <ellipse cx="34" cy="34" rx="8" ry="4" fill="#fff" opacity=".35" transform="rotate(-30 34 34)" />
        <path d="M28 70 q24 6 48 0" stroke={fill} strokeWidth="3" strokeOpacity=".5" fill="none" strokeLinecap="round" />
      </g>
      <circle cx="98" cy="30" r="3" fill="#2f7d58" /><circle cx="104" cy="38" r="2" fill="#2f7d58" opacity=".7" />
    </svg>
  )
}

export function DietDot({ diet }: { diet: string }) {
  const c = diet === 'veg' ? '#16a34a' : diet === 'egg' ? '#eab308' : '#b91c1c'
  return (
    <span className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] border-2 bg-white" style={{ borderColor: c }} title={diet}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />
    </span>
  )
}
