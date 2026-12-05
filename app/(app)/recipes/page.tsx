'use client'
import { Fragment, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useStore } from '@/lib/store'
import type { Product } from '@/lib/types'
import { inr, recipeCost } from '@/lib/utils'
import { DietDot } from '@/components/FoodArt'
import { Badge, Btn, Card, PageHeader, Select, Stat, cx } from '@/components/ui'
import { ProductEditor } from '@/components/ProductEditor'

export default function Recipes() {
  const products = useStore((s) => s.products)
  const ingredients = useStore((s) => s.ingredients)
  const categories = useStore((s) => s.categories)
  const settings = useStore((s) => s.settings)
  const saveSettings = useStore((s) => s.saveSettings)
  const [open, setOpen] = useState<string | null>(null)
  const [edit, setEdit] = useState<Product | null>(null)
  const [sort, setSort] = useState('margin')

  const rows = useMemo(() => products.filter((p) => p.status !== 'archived').map((p) => {
    const cost = recipeCost(p, ingredients)
    return { p, cost, gp: p.price - cost, margin: p.price ? ((p.price - cost) / p.price) * 100 : 0 }
  }).sort((a, b) => (sort === 'margin' ? a.margin - b.margin : sort === 'gp' ? b.gp - a.gp : a.p.name.localeCompare(b.p.name))), [products, ingredients, sort])

  const avgFood = rows.length ? rows.reduce((s, r) => s + (100 - r.margin), 0) / rows.length : 0
  const missing = rows.filter((r) => !r.p.recipe.length)

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader title="Recipes & food costing" sub="Define ingredient quantities per plate. Cost, gross profit and margin are calculated live from current ingredient prices.">
        <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-52"><option value="margin">Lowest margin first</option><option value="gp">Highest profit / plate</option><option value="name">Name</option></Select>
      </PageHeader>
      <div className="mb-5 grid gap-4 md:grid-cols-4">
        <Stat label="Avg food cost" value={avgFood.toFixed(1) + '%'} sub="Target: 30–35% of price" tone={avgFood > 38 ? 'rose' : 'forest'} />
        <Stat label="Best margin" value={rows.length ? rows[rows.length - 1].p.name : '—'} sub={rows.length ? rows.reduce((a, b) => (a.margin > b.margin ? a : b)).margin.toFixed(0) + '% margin' : ''} />
        <Stat label="Recipes missing" value={missing.length} tone={missing.length ? 'momo' : 'forest'} sub="Products without ingredient lines" />
        <Card className="p-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-forest-700/60">Stock deduction policy</div>
          <Select className="mt-2" value={settings.deductOn} onChange={(e) => saveSettings({ deductOn: e.target.value as any })}>
            <option value="completed">When order is completed</option>
            <option value="paid">When payment is received</option>
          </Select>
        </Card>
      </div>
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-cream-100 text-left text-xs uppercase tracking-wider text-forest-700/70">
            <tr>{['', 'Product', 'Category', 'Price', 'Cost / plate', 'Gross profit', 'Margin', ''].map((h, i) => <th key={i} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map(({ p, cost, gp, margin }) => (
              <Fragment key={p.id}>
                <tr key={p.id} className="cursor-pointer border-t border-cream-200 hover:bg-cream-50" onClick={() => setOpen(open === p.id ? null : p.id)}>
                  <td className="w-8 px-4">{open === p.id ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</td>
                  <td className="px-4 py-3 font-semibold"><span className="flex items-center gap-2"><DietDot diet={p.diet} />{p.name}</span></td>
                  <td className="px-4 py-3">{categories.find((c) => c.id === p.categoryId)?.name}</td>
                  <td className="px-4 py-3">{inr(p.price)}</td>
                  <td className="px-4 py-3">{p.recipe.length ? inr(cost, true) : <Badge className="bg-amber-50 text-amber-700">No recipe</Badge>}</td>
                  <td className="px-4 py-3 font-semibold">{inr(gp, true)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-cream-200"><div className={cx('h-full rounded-full', margin >= 65 ? 'bg-emerald-500' : margin >= 50 ? 'bg-amber-500' : 'bg-rose-500')} style={{ width: Math.max(0, Math.min(100, margin)) + '%' }} /></div>
                      <span className="font-semibold">{margin.toFixed(0)}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right"><Btn tone="soft" size="sm" onClick={(e) => { e.stopPropagation(); setEdit(p) }}>Edit recipe</Btn></td>
                </tr>
                {open === p.id && (
                  <tr key={p.id + 'x'} className="bg-cream-50">
                    <td />
                    <td colSpan={7} className="px-4 pb-4">
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {p.recipe.map((r, i) => {
                          const ing = ingredients.find((x) => x.id === r.ingredientId)
                          const c = (ing?.costPerUnit || 0) * r.qty
                          return (
                            <div key={i} className="flex items-center justify-between rounded-xl bg-white px-3 py-2">
                              <span>{ing?.name} <span className="text-forest-700/60">· {r.qty} {ing?.unit}</span></span>
                              <span className="font-semibold">{inr(c, true)} <span className="text-xs text-forest-700/50">({cost ? Math.round((c / cost) * 100) : 0}%)</span></span>
                            </div>
                          )
                        })}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </Card>
      <ProductEditor product={edit} onClose={() => setEdit(null)} initialTab="recipe" />
    </div>
  )
}
