'use client'
import { useEffect, useState } from 'react'
import { ImagePlus, Plus, Trash2, X } from 'lucide-react'
import { useStore } from '@/lib/store'
import type { Product } from '@/lib/types'
import { fmtDateTime, inr, recipeCost, resizeImage, uid } from '@/lib/utils'
import { DietDot, FoodArt } from './FoodArt'
import { Btn, Field, Input, Modal, Select, Tabs, Textarea, Toggle, cx } from './ui'

export function blankProduct(categoryId: string): Product {
  const now = new Date().toISOString()
  return {
    id: uid('p-'), name: '', description: '', categoryId, subcategory: '', diet: 'veg', price: 0, portion: '8 pcs', pieces: 8, prepTime: 10,
    images: [], recipe: [], addonIds: ['p-chillybase', 'p-tomatobase', 'p-peanutbase'],
    variants: [{ name: 'Steamed', price: 0 }, { name: 'Pan-fried', price: 20 }, { name: 'Tandoori', price: 40 }],
    available: true, soldOut: false, featured: false, status: 'published', launchDate: now.slice(0, 10), createdAt: now,
    priceHistory: [], history: [], art: { kind: 'momo', dough: '#E9CF9E', fill: '#6fae4f' },
  }
}

export function ProductEditor({ product, onClose, initialTab = 'basics' }: { product: Product | null; onClose: () => void; initialTab?: 'basics' | 'options' | 'recipe' | 'publish' | 'history' }) {
  const categories = useStore((s) => s.categories)
  const products = useStore((s) => s.products)
  const ingredients = useStore((s) => s.ingredients)
  const saveProduct = useStore((s) => s.saveProduct)
  const toast = useStore((s) => s.toast)
  const [p, setP] = useState<Product | null>(product)
  const [tab, setTab] = useState<'basics' | 'options' | 'recipe' | 'publish' | 'history'>('basics')
  useEffect(() => { setP(product); setTab(initialTab) }, [product?.id])
  if (!product || !p) return null
  const isNew = !products.some((x) => x.id === p.id)
  const cost = recipeCost(p, ingredients)
  const gp = p.price - cost
  const margin = p.price ? (gp / p.price) * 100 : 0
  const addonChoices = products.filter((x) => x.categoryId === 'c-addon' || x.subcategory.toLowerCase() === 'dip')
  const set = (patch: Partial<Product>) => setP({ ...p, ...patch })

  const save = () => {
    if (!p.name.trim()) { toast('Give the product a name', 'warn'); setTab('basics'); return }
    if (!(p.price > 0)) { toast('Set a selling price', 'warn'); setTab('basics'); return }
    saveProduct({ ...p, priceHistory: p.priceHistory.length ? p.priceHistory : [{ at: new Date().toISOString(), price: p.price }] })
    toast(isNew ? `${p.name} added — live in POS & QR menu${p.publishAt && new Date(p.publishAt) > new Date() ? ' on ' + fmtDateTime(p.publishAt) : ''}` : `${p.name} saved`)
    onClose()
  }

  return (
    <Modal open onClose={onClose} wide="xl" title={isNew ? 'Add product' : `Edit · ${product.name}`} footer={
      <>
        <div className="mr-auto hidden text-sm sm:block">
          Cost/plate <b>{inr(cost, true)}</b> · Gross profit <b className={gp >= 0 ? 'text-emerald-700' : 'text-rose-600'}>{inr(gp, true)}</b> · Margin <b>{margin.toFixed(0)}%</b>
        </div>
        <Btn tone="ghost" onClick={onClose}>Cancel</Btn>
        <Btn onClick={save}>{isNew ? 'Publish product' : 'Save changes'}</Btn>
      </>
    }>
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <div>
          <div className="aspect-square overflow-hidden rounded-3xl bg-gradient-to-br from-cream-100 to-cream-200">
            <FoodArt p={p} className="h-full w-full p-4" />
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {p.images.map((img, i) => (
              <div key={i} className="group relative aspect-square overflow-hidden rounded-xl">
                <img src={img} className="h-full w-full object-cover" alt="" />
                <button onClick={() => set({ images: p.images.filter((_, j) => j !== i) })} className="absolute right-1 top-1 hidden rounded-full bg-white p-0.5 group-hover:block"><X size={12} /></button>
                {i === 0 && <span className="absolute bottom-0 left-0 right-0 bg-forest-900/70 text-center text-[9px] font-bold text-white">COVER</span>}
              </div>
            ))}
            <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed border-cream-300 text-forest-700/60 hover:border-momo-400 hover:text-momo-600">
              <ImagePlus size={20} />
              <input type="file" accept="image/*" multiple className="hidden" onChange={async (e) => {
                const files = Array.from(e.target.files || [])
                const imgs = await Promise.all(files.slice(0, 6).map((f) => resizeImage(f)))
                set({ images: [...p.images, ...imgs].slice(0, 6) })
              }} />
            </label>
          </div>
          <p className="mt-2 text-[11px] text-forest-700/60">Upload up to 6 photos. The first is the cover. Without photos, an illustration is used.</p>
          {!p.images.length && p.art.kind === 'momo' && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Field label="Wrapper colour"><Input type="color" value={p.art.dough || '#E9CF9E'} onChange={(e) => set({ art: { ...p.art, dough: e.target.value } })} className="h-9 p-1" /></Field>
              <Field label="Filling colour"><Input type="color" value={p.art.fill || '#6fae4f'} onChange={(e) => set({ art: { ...p.art, fill: e.target.value } })} className="h-9 p-1" /></Field>
            </div>
          )}
          {!p.images.length && p.art.kind !== 'momo' && (
            <Field label="Colour" className="mt-3"><Input type="color" value={p.art.liquid || '#bfe8c4'} onChange={(e) => set({ art: { ...p.art, liquid: e.target.value } })} className="h-9 p-1" /></Field>
          )}
        </div>

        <div>
          <Tabs value={tab} onChange={(v) => setTab(v as any)} items={[{ id: 'basics', label: 'Basics' }, { id: 'options', label: 'Options & add-ons' }, { id: 'recipe', label: `Recipe (${p.recipe.length})` }, { id: 'publish', label: 'Publishing' }, ...(!isNew ? [{ id: 'history' as const, label: 'History' }] : [])]} />
          <div className="mt-5">
            {tab === 'basics' && (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                <Field label="Product name" className="col-span-2"><Input autoFocus value={p.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Schezwan Paneer Ragi" /></Field>
                <Field label="Diet">
                  <div className="flex gap-2">
                    {(['veg', 'egg', 'nonveg'] as const).map((d) => (
                      <button key={d} type="button" onClick={() => set({ diet: d })} className={cx('flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 py-2 text-xs font-semibold capitalize', p.diet === d ? 'border-momo-500 bg-momo-50' : 'border-cream-300 bg-white')}><DietDot diet={d} />{d === 'nonveg' ? 'Non-veg' : d}</button>
                    ))}
                  </div>
                </Field>
                <Field label="Category">
                  <Select value={p.categoryId} onChange={(e) => {
                    const kind = e.target.value === 'c-bev' ? 'drink' : e.target.value === 'c-addon' ? 'dip' : 'momo'
                    set({ categoryId: e.target.value, art: { ...p.art, kind } })
                  }}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
                </Field>
                <Field label="Subcategory"><Input value={p.subcategory} onChange={(e) => set({ subcategory: e.target.value })} placeholder="e.g. Ragi wrapper" /></Field>
                <Field label="Selling price (₹)"><Input type="number" min={0} value={p.price || ''} onChange={(e) => set({ price: Number(e.target.value) })} /></Field>
                <Field label="Portion size"><Input value={p.portion} onChange={(e) => set({ portion: e.target.value })} /></Field>
                <Field label="Pieces per plate"><Input type="number" value={p.pieces} onChange={(e) => set({ pieces: Number(e.target.value) })} /></Field>
                <Field label="Prep time (min)"><Input type="number" value={p.prepTime} onChange={(e) => set({ prepTime: Number(e.target.value) })} /></Field>
                <Field label="Description" className="col-span-2 md:col-span-3"><Textarea value={p.description} onChange={(e) => set({ description: e.target.value })} placeholder="Shown on the QR menu" /></Field>
                <div className="col-span-2 flex flex-wrap gap-6 md:col-span-3">
                  <Toggle on={p.available} onChange={(v) => set({ available: v })} label="Available" />
                  <Toggle on={p.soldOut} onChange={(v) => set({ soldOut: v })} label="Sold out today" />
                  <Toggle on={p.featured} onChange={(v) => set({ featured: v })} label="Featured" />
                </div>
              </div>
            )}

            {tab === 'options' && (
              <div className="space-y-6">
                <div>
                  <div className="mb-2 text-sm font-semibold">Variants / styles <span className="font-normal text-forest-700/60">(extra price over base)</span></div>
                  {p.variants.map((v, i) => (
                    <div key={i} className="mb-2 flex gap-2">
                      <Input value={v.name} onChange={(e) => set({ variants: p.variants.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                      <Input type="number" className="w-32" value={v.price} onChange={(e) => set({ variants: p.variants.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)) })} />
                      <Btn tone="danger" onClick={() => set({ variants: p.variants.filter((_, j) => j !== i) })}><Trash2 size={14} /></Btn>
                    </div>
                  ))}
                  <Btn tone="soft" size="sm" onClick={() => set({ variants: [...p.variants, { name: 'New style', price: 0 }] })}><Plus size={14} /> Add variant</Btn>
                </div>
                <div>
                  <div className="mb-2 text-sm font-semibold">Add-ons & dips offered with this item</div>
                  <div className="flex flex-wrap gap-2">
                    {addonChoices.filter((a) => a.id !== p.id).map((a) => {
                      const on = p.addonIds.includes(a.id)
                      return <button key={a.id} onClick={() => set({ addonIds: on ? p.addonIds.filter((x) => x !== a.id) : [...p.addonIds, a.id] })} className={cx('rounded-xl border-2 px-3 py-2 text-sm font-semibold', on ? 'border-momo-500 bg-momo-50' : 'border-cream-300 bg-white')}>{a.name} · {inr(a.price)}</button>
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === 'recipe' && (
              <div>
                <p className="mb-3 text-sm text-forest-700/70">Ingredients for <b>one plate</b>. Stock is deducted by this recipe when an order completes, and cost per plate updates live.</p>
                <div className="space-y-2">
                  {p.recipe.map((r, i) => {
                    const ing = ingredients.find((x) => x.id === r.ingredientId)
                    return (
                      <div key={i} className="grid grid-cols-[1fr_110px_90px_40px] items-center gap-2">
                        <Select value={r.ingredientId} onChange={(e) => set({ recipe: p.recipe.map((x, j) => (j === i ? { ...x, ingredientId: e.target.value } : x)) })}>
                          {ingredients.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.group})</option>)}
                        </Select>
                        <div className="relative"><Input type="number" step="any" value={r.qty} onChange={(e) => set({ recipe: p.recipe.map((x, j) => (j === i ? { ...x, qty: Number(e.target.value) } : x)) })} /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-forest-700/50">{ing?.unit}</span></div>
                        <span className="text-right text-sm font-semibold">{inr((ing?.costPerUnit || 0) * r.qty, true)}</span>
                        <Btn tone="danger" size="sm" onClick={() => set({ recipe: p.recipe.filter((_, j) => j !== i) })}><Trash2 size={14} /></Btn>
                      </div>
                    )
                  })}
                </div>
                <Btn tone="soft" size="sm" className="mt-3" onClick={() => set({ recipe: [...p.recipe, { ingredientId: ingredients[0].id, qty: 0 }] })}><Plus size={14} /> Add ingredient</Btn>
                <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
                  {[['Cost / plate', inr(cost, true)], ['Selling price', inr(p.price)], ['Gross profit', inr(gp, true)], ['Margin', margin.toFixed(1) + '%']].map(([k, v]) => (
                    <div key={k} className="rounded-2xl bg-forest-50 p-3"><div className="text-[11px] font-semibold uppercase tracking-wider text-forest-700/60">{k}</div><div className="font-display text-xl font-semibold">{v}</div></div>
                  ))}
                </div>
                {margin < 55 && p.price > 0 && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Food cost is {(100 - margin).toFixed(0)}% of price. Most quick-service brands aim for 30–35%. Consider a price of about {inr(Math.ceil(cost / 0.33 / 10) * 10)}.</p>}
              </div>
            )}

            {tab === 'publish' && (
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Status">
                  <Select value={p.status} onChange={(e) => set({ status: e.target.value as any })}>
                    <option value="published">Published</option><option value="draft">Draft (hidden)</option><option value="archived">Archived</option>
                  </Select>
                </Field>
                <Field label="Launch date"><Input type="date" value={p.launchDate} onChange={(e) => set({ launchDate: e.target.value })} /></Field>
                <Field label="Scheduled publish (optional)" hint="Leave empty to publish immediately. Scheduled items appear in POS, QR menu and reports automatically at this time." className="md:col-span-2">
                  <div className="flex gap-2">
                    <Input type="datetime-local" value={p.publishAt ? p.publishAt.slice(0, 16) : ''} onChange={(e) => set({ publishAt: e.target.value ? new Date(e.target.value).toISOString() : undefined, status: 'published' })} />
                    {p.publishAt && <Btn tone="ghost" onClick={() => set({ publishAt: undefined })}>Publish now</Btn>}
                  </div>
                </Field>
              </div>
            )}

            {tab === 'history' && (
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <div className="mb-2 text-sm font-semibold">Price history</div>
                  {[...p.priceHistory].reverse().map((h, i) => <div key={i} className="flex justify-between border-b border-cream-200 py-1.5 text-sm"><span>{fmtDateTime(h.at)}</span><b>{inr(h.price)}</b></div>)}
                </div>
                <div>
                  <div className="mb-2 text-sm font-semibold">Change log</div>
                  {[...p.history].reverse().slice(0, 20).map((h, i) => <div key={i} className="border-b border-cream-200 py-1.5 text-sm"><div>{h.note}</div><div className="text-xs text-forest-700/60">{fmtDateTime(h.at)} · {h.by}</div></div>)}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}
