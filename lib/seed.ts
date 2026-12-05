import type {
  Category, Customer, Expense, Ingredient, Order, Product, Settings, Staff, StockMove, Supplier, Table, Coupon, CartLine,
} from './types'
import { calcTotals, round2 } from './utils'

/* Sample prices: the menu image was not readable here, so every price below is a
 * placeholder to confirm with the owner before going live. All are editable in Menu. */

export const DOUGH: Record<string, string> = {
  Aata: '#E9CF9E',
  Ragi: '#9C6B57',
  Jowar: '#F1E6CF',
  Bajra: '#B9AE8E',
  Oats: '#DCC69A',
}

export const settingsSeed: Settings = {
  businessName: 'GOOD MOMO CO.',
  tagline: 'Healthy millet momos · Est. 2024',
  gstin: '29ABCDE1234F1Z5',
  address: 'Indiranagar, Bengaluru 560038',
  phone: '+91 98765 43210',
  taxRate: 5,
  deductOn: 'completed',
  receiptFooter: 'Thank you! Eat good, feel good. 🥟',
  branch: 'Indiranagar',
  branches: ['Indiranagar', 'Koramangala'],
  openTime: '11:00',
  closeTime: '23:00',
  pointsPer100: 5,
  whatsapp: false,
  dailyTarget: 25000,
}

export const categoriesSeed: Category[] = [
  { id: 'c-veg', name: 'Veg Momos', sort: 1, color: '#2f7d58' },
  { id: 'c-paneer', name: 'Paneer Momos', sort: 2, color: '#c99a2e' },
  { id: 'c-chicken', name: 'Chicken Momos', sort: 3, color: '#c2410c' },
  { id: 'c-exotic', name: 'Exotic Momos', sort: 4, color: '#7c3aed' },
  { id: 'c-addon', name: 'Add-ons', sort: 5, color: '#dc2626' },
  { id: 'c-bev', name: 'Beverages', sort: 6, color: '#0891b2' },
]

export const suppliersSeed: Supplier[] = [
  { id: 's-1', name: 'Shree Millets & Flours', phone: '+91 90000 11111', items: 'Aata, Ragi, Jowar, Bajra, Oats flour' },
  { id: 's-2', name: 'FreshFarm Dairy', phone: '+91 90000 22222', items: 'Paneer, Cheese' },
  { id: 's-3', name: 'Royal Meats', phone: '+91 90000 33333', items: 'Chicken, Mutton' },
  { id: 's-4', name: 'Green Basket Veg', phone: '+91 90000 44444', items: 'Vegetables, Mint, Lime, Mushroom' },
  { id: 's-5', name: 'PackRight', phone: '+91 90000 55555', items: 'Boxes, cups, bags' },
]

const ing = (id: string, name: string, unit: string, group: string, costPerUnit: number, stock: number, reorderLevel: number, supplierId: string, expiryDays?: number): Ingredient => ({
  id, name, unit, group, costPerUnit, stock, reorderLevel, supplierId,
  expiry: expiryDays ? new Date(Date.now() + expiryDays * 864e5).toISOString().slice(0, 10) : undefined,
})

export const ingredientsSeed: Ingredient[] = [
  ing('i-aata', 'Wheat flour (Aata)', 'g', 'Flour', 0.045, 18000, 5000, 's-1', 60),
  ing('i-ragi', 'Ragi flour', 'g', 'Flour', 0.08, 9000, 3000, 's-1', 45),
  ing('i-jowar', 'Jowar flour', 'g', 'Flour', 0.07, 8000, 3000, 's-1', 45),
  ing('i-bajra', 'Bajra flour', 'g', 'Flour', 0.065, 2400, 3000, 's-1', 40),
  ing('i-oats', 'Oats flour', 'g', 'Flour', 0.12, 6000, 2500, 's-1', 50),
  ing('i-vegfill', 'Mixed veg filling', 'g', 'Vegetables', 0.12, 14000, 4000, 's-4', 2),
  ing('i-paneer', 'Paneer', 'g', 'Dairy', 0.42, 6000, 2500, 's-2', 4),
  ing('i-chicken', 'Chicken mince', 'g', 'Meat', 0.28, 9000, 3000, 's-3', 2),
  ing('i-mutton', 'Mutton mince', 'g', 'Meat', 0.75, 1800, 1500, 's-3', 2),
  ing('i-cheese', 'Mozzarella cheese', 'g', 'Dairy', 0.55, 3500, 1500, 's-2', 20),
  ing('i-corn', 'Sweet corn', 'g', 'Vegetables', 0.15, 4000, 1500, 's-4', 5),
  ing('i-mushroom', 'Mushroom', 'g', 'Vegetables', 0.25, 2500, 1000, 's-4', 3),
  ing('i-spice', 'Momo spice mix', 'g', 'Spices', 0.4, 3000, 800, 's-4', 90),
  ing('i-oil', 'Cooking oil', 'ml', 'Pantry', 0.14, 12000, 3000, 's-4', 120),
  ing('i-chillysauce', 'Chilly base sauce', 'ml', 'Sauces', 0.2, 6000, 2000, 's-4', 7),
  ing('i-tomatosauce', 'Tomato base sauce', 'ml', 'Sauces', 0.15, 5000, 2000, 's-4', 7),
  ing('i-peanutsauce', 'Peanut base sauce', 'ml', 'Sauces', 0.35, 1200, 1500, 's-4', 7),
  ing('i-lime', 'Lime', 'pc', 'Fruits', 4, 220, 60, 's-4', 7),
  ing('i-soda', 'Soda', 'ml', 'Beverage base', 0.03, 30000, 8000, 's-4', 180),
  ing('i-mango', 'Raw mango pulp', 'g', 'Fruits', 0.1, 5000, 1500, 's-4', 10),
  ing('i-sugar', 'Sugar syrup', 'ml', 'Pantry', 0.05, 8000, 2000, 's-4', 60),
  ing('i-mint', 'Mint leaves', 'g', 'Vegetables', 0.3, 900, 300, 's-4', 3),
  ing('i-cucumber', 'Cucumber', 'g', 'Vegetables', 0.06, 4000, 1000, 's-4', 5),
  ing('i-greens', 'Spinach & greens', 'g', 'Vegetables', 0.12, 3000, 1000, 's-4', 3),
  ing('i-box', 'Momo box', 'pc', 'Packaging', 6, 900, 250, 's-5'),
  ing('i-dipcup', 'Dip cup', 'pc', 'Packaging', 1.5, 1400, 400, 's-5'),
  ing('i-cup', 'Cup + lid', 'pc', 'Packaging', 4, 600, 200, 's-5'),
  ing('i-bag', 'Carry bag', 'pc', 'Packaging', 3, 500, 200, 's-5'),
]

const FLOUR_ID: Record<string, string> = { Aata: 'i-aata', Ragi: 'i-ragi', Jowar: 'i-jowar', Bajra: 'i-bajra', Oats: 'i-oats' }

const now = new Date().toISOString()

function product(o: Partial<Product> & { id: string; name: string; categoryId: string; price: number }): Product {
  return {
    description: '',
    subcategory: '',
    diet: 'veg',
    portion: '8 pcs',
    pieces: 8,
    prepTime: 10,
    images: [],
    recipe: [],
    addonIds: ['p-chillybase', 'p-tomatobase', 'p-peanutbase'],
    variants: [
      { name: 'Steamed', price: 0 },
      { name: 'Pan-fried', price: 20 },
      { name: 'Tandoori', price: 40 },
    ],
    available: true,
    soldOut: false,
    featured: false,
    status: 'published',
    launchDate: '2024-06-01',
    createdAt: now,
    priceHistory: [{ at: '2024-06-01T10:00:00.000Z', price: o.price }],
    history: [{ at: now, by: 'System', note: 'Created from opening menu' }],
    art: { kind: 'momo' },
    ...o,
  } as Product
}

const momoRecipe = (flour: string, fill: { id: string; qty: number }[]) => [
  { ingredientId: FLOUR_ID[flour], qty: 120 },
  ...fill.map((f) => ({ ingredientId: f.id, qty: f.qty })),
  { ingredientId: 'i-spice', qty: 4 },
  { ingredientId: 'i-oil', qty: 5 },
  { ingredientId: 'i-chillysauce', qty: 30 },
  { ingredientId: 'i-box', qty: 1 },
  { ingredientId: 'i-dipcup', qty: 1 },
]

const flours = ['Aata', 'Ragi', 'Jowar', 'Bajra', 'Oats']
const flourBlurb: Record<string, string> = {
  Aata: 'classic whole-wheat wrapper',
  Ragi: 'calcium-rich finger-millet wrapper',
  Jowar: 'gluten-light sorghum wrapper',
  Bajra: 'iron-rich pearl-millet wrapper',
  Oats: 'high-fibre oats wrapper',
}

function family(cat: string, label: string, diet: 'veg' | 'nonveg', base: number, fill: { id: string; qty: number }[], fillColor: string, idp: string) {
  return flours.map((f, i) =>
    product({
      id: `p-${idp}-${f.toLowerCase()}`,
      name: `${label} ${f}`,
      categoryId: cat,
      subcategory: f + ' wrapper',
      diet,
      price: base + (i === 0 ? 0 : i === 4 ? 20 : 10),
      description: `${label} filling in a ${flourBlurb[f]}. Served with chilly base dip.`,
      recipe: momoRecipe(f, fill),
      featured: i === 1,
      art: { kind: 'momo', dough: DOUGH[f], fill: fillColor },
    }),
  )
}

export const productsSeed: Product[] = [
  ...family('c-veg', 'Veg', 'veg', 99, [{ id: 'i-vegfill', qty: 140 }], '#6fae4f', 'veg'),
  ...family('c-paneer', 'Paneer', 'veg', 129, [{ id: 'i-paneer', qty: 90 }, { id: 'i-vegfill', qty: 50 }], '#f4ecd8', 'paneer'),
  ...family('c-chicken', 'Chicken', 'nonveg', 139, [{ id: 'i-chicken', qty: 130 }], '#d39a74', 'chicken'),
  product({ id: 'p-vegexotic', name: 'Veg Exotic', categoryId: 'c-exotic', subcategory: 'Signature', price: 149, description: 'Garden-fresh exotic veggies with herbs.', recipe: momoRecipe('Aata', [{ id: 'i-vegfill', qty: 100 }, { id: 'i-mushroom', qty: 40 }]), art: { kind: 'momo', dough: '#cfe3b8', fill: '#4f8a3a' } }),
  product({ id: 'p-cheesecorn', name: 'Cheese Corn', categoryId: 'c-exotic', subcategory: 'Signature', price: 159, featured: true, description: 'Molten mozzarella with sweet corn.', recipe: momoRecipe('Aata', [{ id: 'i-cheese', qty: 60 }, { id: 'i-corn', qty: 70 }]), art: { kind: 'momo', dough: '#f6e3a6', fill: '#f2c230' } }),
  product({ id: 'p-mushcheese', name: 'Mushroom Cheese', categoryId: 'c-exotic', subcategory: 'Signature', price: 169, description: 'Sautéed mushroom with cheese pull.', recipe: momoRecipe('Aata', [{ id: 'i-mushroom', qty: 80 }, { id: 'i-cheese', qty: 50 }]), art: { kind: 'momo', dough: '#ead9bf', fill: '#8a6a4a' } }),
  product({ id: 'p-chickencheese', name: 'Chicken Cheese', categoryId: 'c-exotic', subcategory: 'Signature', diet: 'nonveg', price: 179, featured: true, description: 'Juicy chicken with a cheesy core.', recipe: momoRecipe('Aata', [{ id: 'i-chicken', qty: 100 }, { id: 'i-cheese', qty: 40 }]), art: { kind: 'momo', dough: '#f3dfb4', fill: '#e1a15a' } }),
  product({ id: 'p-lemonchicken', name: 'Lemon Chicken', categoryId: 'c-exotic', subcategory: 'Signature', diet: 'nonveg', price: 179, description: 'Zesty lemon-herb chicken.', recipe: [...momoRecipe('Aata', [{ id: 'i-chicken', qty: 120 }]), { ingredientId: 'i-lime', qty: 0.5 }], art: { kind: 'momo', dough: '#f4ecb8', fill: '#cfd94a' } }),
  product({ id: 'p-mutton', name: 'Mutton Momo', categoryId: 'c-exotic', subcategory: 'Signature', diet: 'nonveg', price: 219, prepTime: 14, description: 'Slow-spiced mutton mince, Himalayan style.', recipe: momoRecipe('Aata', [{ id: 'i-mutton', qty: 120 }]), art: { kind: 'momo', dough: '#e6cfa6', fill: '#8b3a2b' } }),
  product({ id: 'p-chillybase', name: 'Chilly Base', categoryId: 'c-addon', subcategory: 'Dip', price: 20, portion: '40 ml', pieces: 1, prepTime: 1, addonIds: [], variants: [], description: 'Fiery red chilli-garlic dip.', recipe: [{ ingredientId: 'i-chillysauce', qty: 40 }, { ingredientId: 'i-dipcup', qty: 1 }], art: { kind: 'dip', liquid: '#d6331f' } }),
  product({ id: 'p-tomatobase', name: 'Tomato Base', categoryId: 'c-addon', subcategory: 'Dip', price: 20, portion: '40 ml', pieces: 1, prepTime: 1, addonIds: [], variants: [], description: 'Smoky roasted tomato chutney.', recipe: [{ ingredientId: 'i-tomatosauce', qty: 40 }, { ingredientId: 'i-dipcup', qty: 1 }], art: { kind: 'dip', liquid: '#ef5b2a' } }),
  product({ id: 'p-peanutbase', name: 'Peanut Base', categoryId: 'c-addon', subcategory: 'Dip', price: 30, portion: '40 ml', pieces: 1, prepTime: 1, addonIds: [], variants: [], description: 'Creamy sesame-peanut sauce.', recipe: [{ ingredientId: 'i-peanutsauce', qty: 40 }, { ingredientId: 'i-dipcup', qty: 1 }], art: { kind: 'dip', liquid: '#b97a3a' } }),
  ...[
    ['p-limesoda', 'Lime Soda', 59, '#d8f0a8', [{ ingredientId: 'i-lime', qty: 1 }, { ingredientId: 'i-soda', qty: 250 }, { ingredientId: 'i-sugar', qty: 20 }]],
    ['p-aampanna', 'Aam Panna', 69, '#e9d24a', [{ ingredientId: 'i-mango', qty: 80 }, { ingredientId: 'i-sugar', qty: 25 }, { ingredientId: 'i-mint', qty: 2 }]],
    ['p-nimbupani', 'Nimbu Pani', 49, '#f1f2b8', [{ ingredientId: 'i-lime', qty: 1 }, { ingredientId: 'i-sugar', qty: 20 }]],
    ['p-cucumint', 'Cucumber Mint Cooler', 79, '#bfe8c4', [{ ingredientId: 'i-cucumber', qty: 90 }, { ingredientId: 'i-mint', qty: 4 }, { ingredientId: 'i-lime', qty: 0.5 }, { ingredientId: 'i-soda', qty: 150 }]],
    ['p-greendetox', 'Green Detox', 89, '#7fbf55', [{ ingredientId: 'i-greens', qty: 80 }, { ingredientId: 'i-cucumber', qty: 60 }, { ingredientId: 'i-lime', qty: 0.5 }, { ingredientId: 'i-mint', qty: 3 }]],
  ].map(([id, name, price, color, recipe]: any) =>
    product({ id, name, categoryId: 'c-bev', subcategory: 'Cooler', price, portion: '300 ml', pieces: 1, prepTime: 3, addonIds: [], variants: [{ name: 'Regular', price: 0 }, { name: 'Large', price: 30 }], featured: id === 'p-cucumint', description: 'Fresh-made, no preservatives.', recipe: [...recipe, { ingredientId: 'i-cup', qty: 1 }], art: { kind: 'drink', liquid: color } }),
  ),
]

export const tablesSeed: Table[] = Array.from({ length: 10 }, (_, i) => ({
  id: `t-${i + 1}`,
  name: `T${i + 1}`,
  seats: i < 6 ? 2 : 4,
  area: i < 6 ? 'Indoor' : 'Patio',
}))

export const staffSeed: Staff[] = [
  { id: 'u-owner', name: 'Owner', role: 'owner', pin: '1111', phone: '', active: true, maxDiscount: 100, canRefund: true },
  { id: 'u-manager', name: 'Rahul (Manager)', role: 'manager', pin: '2222', phone: '', active: true, maxDiscount: 25, canRefund: true },
  { id: 'u-cashier', name: 'Priya (Cashier)', role: 'cashier', pin: '3333', phone: '', active: true, maxDiscount: 10, canRefund: false },
  { id: 'u-kitchen', name: 'Tenzing (Kitchen)', role: 'kitchen', pin: '4444', phone: '', active: true, maxDiscount: 0, canRefund: false },
  { id: 'u-inventory', name: 'Arjun (Inventory)', role: 'inventory', pin: '5555', phone: '', active: true, maxDiscount: 0, canRefund: false },
]

export const couponsSeed: Coupon[] = [
  { code: 'WELCOME10', type: 'pct', value: 10, active: true, note: 'First order' },
  { code: 'MOMO50', type: 'flat', value: 50, active: true, note: 'On orders above ₹300' },
]

const firstNames = ['Aarav', 'Diya', 'Kabir', 'Ananya', 'Rohan', 'Meera', 'Vikram', 'Sneha', 'Arjun', 'Isha', 'Karan', 'Pooja', 'Nikhil', 'Riya', 'Sahil', 'Tanvi', 'Aditya', 'Neha', 'Varun', 'Kavya', 'Yash', 'Simran', 'Dev', 'Aisha', 'Manav']

/* ---------- sample history (flagged `sample`, removable from Settings) ---------- */

function rng(seed: number) {
  let t = seed >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let e = t
    e = Math.imul(e ^ (e >>> 15), e | 1)
    e ^= e + Math.imul(e ^ (e >>> 7), e | 61)
    return ((e ^ (e >>> 14)) >>> 0) / 4294967296
  }
}

export function buildSampleHistory(products: Product[], ingredients: Ingredient[], taxRate: number) {
  const r = rng(2024)
  const sellable = products.filter((p) => p.categoryId !== 'c-addon')
  const weights = sellable.map((p) => (p.featured ? 3 : 1) * (p.categoryId === 'c-bev' ? 0.8 : 1.2) * (p.name.includes('Bajra') ? 0.3 : 1))
  const pickP = () => {
    let x = r() * weights.reduce((a, b) => a + b, 0)
    for (let i = 0; i < sellable.length; i++) { x -= weights[i]; if (x < 0) return sellable[i] }
    return sellable[0]
  }
  const costOf = (pid: string) => {
    const p = products.find((x) => x.id === pid)!
    return p.recipe.reduce((s, l) => s + (ingredients.find((i) => i.id === l.ingredientId)?.costPerUnit || 0) * l.qty, 0)
  }
  const customers: Customer[] = firstNames.map((n, i) => ({
    id: `cu-${i}`,
    name: `${n} ${['S', 'K', 'R', 'M', 'P'][i % 5]}.`,
    phone: `98${String(45000000 + i * 137911).slice(0, 8)}`,
    points: 0,
    totalSpent: 0,
    visits: 0,
    notes: i % 4 === 0 ? 'Prefers extra spicy' : '',
    optIn: i % 3 !== 0,
    createdAt: new Date(Date.now() - 40 * 864e5).toISOString(),
    birthday: i % 6 === 0 ? `1995-${String((i % 12) + 1).padStart(2, '0')}-14` : undefined,
    sample: true,
  }))
  const orders: Order[] = []
  const expenses: Expense[] = []
  let no = 1
  const hours = [11, 12, 13, 13, 14, 15, 16, 17, 18, 19, 19, 20, 20, 21, 21, 22]
  const nowMs = Date.now()
  for (let d = 20; d >= 0; d--) {
    const day = new Date()
    day.setDate(day.getDate() - d)
    const weekend = day.getDay() === 0 || day.getDay() === 6
    const count = Math.round((weekend ? 46 : 32) + r() * 14)
    for (let k = 0; k < count; k++) {
      const at = new Date(day)
      at.setHours(hours[Math.floor(r() * hours.length)], Math.floor(r() * 60), 0, 0)
      if (at.getTime() > nowMs - 20 * 60000) continue // today: only what has already happened
      const n = 1 + Math.floor(r() * 3)
      const lines: CartLine[] = []
      for (let j = 0; j < n; j++) {
        const p = pickP()
        const v = p.variants.length ? p.variants[r() < 0.7 ? 0 : Math.min(p.variants.length - 1, 1 + Math.floor(r() * 2))] : undefined
        const dipId = ['p-chillybase', 'p-tomatobase', 'p-peanutbase'][Math.floor(r() * 3)]
        const addons = p.categoryId !== 'c-bev' && r() < 0.35 ? products.filter((x) => x.id === dipId) : []
        const price = p.price + (v?.price || 0) + addons.reduce((s, a) => s + a.price, 0)
        lines.push({ key: `${p.id}-${j}`, productId: p.id, name: p.name, basePrice: p.price, price, qty: r() < 0.8 ? 1 : 2, variant: v?.name, addons: addons.map((a) => ({ id: a.id, name: a.name, price: a.price })) })
      }
      const t = calcTotals(lines, { type: 'pct', value: r() < 0.08 ? 10 : 0 }, taxRate)
      const roll = r()
      const method = roll < 0.58 ? 'upi' : roll < 0.85 ? 'cash' : 'card'
      const cancelled = r() < 0.025
      const typeRoll = r()
      const type = typeRoll < 0.45 ? 'dinein' : typeRoll < 0.8 ? 'takeaway' : typeRoll < 0.92 ? 'qr' : 'delivery'
      const cust = r() < 0.4 ? customers[Math.floor(r() * customers.length)] : undefined
      if (cust && !cancelled) {
        cust.visits++
        cust.totalSpent += t.total
        cust.points += Math.floor((t.total / 100) * 5)
      }
      const iso = at.toISOString()
      orders.push({
        id: `o-s${no}`,
        no: no++,
        type: type as any,
        tableId: type === 'dinein' ? `t-${1 + Math.floor(r() * 10)}` : undefined,
        customerId: cust?.id,
        customerName: cust?.name,
        phone: cust?.phone,
        lines,
        subtotal: t.subtotal,
        discount: t.discount,
        tax: t.tax,
        roundOff: t.roundOff,
        total: t.total,
        payments: cancelled ? [] : [{ method: method as any, amount: t.total }],
        payStatus: cancelled ? 'unpaid' : 'paid',
        status: cancelled ? 'cancelled' : 'completed',
        createdAt: iso,
        updatedAt: iso,
        timeline: [{ status: cancelled ? 'cancelled' : 'completed', at: iso }],
        source: type === 'qr' ? 'qr' : 'pos',
        deducted: true,
        cogs: round2(lines.reduce((s, l) => s + (costOf(l.productId) + l.addons.reduce((a, x) => a + costOf(x.id), 0)) * l.qty, 0)),
        sample: true,
      })
    }
    const dayIso = new Date(day.setHours(10, 0, 0, 0)).toISOString()
    expenses.push({ id: `e-s${d}a`, category: 'Raw materials', amount: Math.round(3800 + r() * 2200), note: 'Daily vegetables & meat', at: dayIso, sample: true })
    if (d % 3 === 0) expenses.push({ id: `e-s${d}b`, category: 'Packaging', amount: Math.round(900 + r() * 600), note: 'Boxes & cups', at: dayIso, sample: true })
    if (d % 7 === 0) expenses.push({ id: `e-s${d}c`, category: 'Marketing', amount: 1500, note: 'Instagram promotion', at: dayIso, sample: true })
    expenses.push({ id: `e-s${d}d`, category: 'Delivery', amount: Math.round(250 + r() * 300), note: 'Rider payouts', at: dayIso, sample: true })
  }
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(9, 0, 0, 0)
  const ms = monthStart.toISOString()
  expenses.push(
    { id: 'e-rent', category: 'Rent', amount: 45000, note: 'Monthly rent', at: ms, sample: true },
    { id: 'e-sal', category: 'Salaries', amount: 68000, note: 'Staff salaries', at: ms, sample: true },
    { id: 'e-elec', category: 'Electricity', amount: 7400, note: 'BESCOM bill', at: ms, sample: true },
    { id: 'e-water', category: 'Water', amount: 1200, note: 'Water cans + BWSSB', at: ms, sample: true },
    { id: 'e-maint', category: 'Maintenance', amount: 2500, note: 'Steamer servicing', at: ms, sample: true },
  )
  return { orders, expenses, customers, nextNo: no }
}

export function openingMoves(ingredients: Ingredient[]): StockMove[] {
  return ingredients.map((i) => ({ id: `m-open-${i.id}`, ingredientId: i.id, qty: i.stock, type: 'opening', note: 'Opening stock', at: new Date(Date.now() - 21 * 864e5).toISOString(), by: 'System' }))
}
