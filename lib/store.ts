'use client'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type {
  Attendance, Audit, CartLine, Category, Coupon, Customer, Expense, Ingredient, Order, OrderStatus, OrderType, Payment,
  Product, PurchaseOrder, Reservation, Settings, Staff, StockMove, Supplier, Table,
} from './types'
import {
  buildSampleHistory, categoriesSeed, couponsSeed, ingredientsSeed, openingMoves, productsSeed, settingsSeed, staffSeed,
  suppliersSeed, tablesSeed,
} from './seed'
import { calcTotals, lineCost, needsFor, round2, uid } from './utils'

export interface Toast { id: string; text: string; tone: 'ok' | 'warn' | 'err' }

export interface NewOrder {
  type: OrderType
  lines: CartLine[]
  discount: { type: 'pct' | 'flat'; value: number }
  discountNote?: string
  tableId?: string
  customerName?: string
  phone?: string
  address?: string
  pickupAt?: string
  note?: string
  payments?: Payment[]
  source?: 'pos' | 'qr'
  redeemPoints?: number
  hubId?: string
}

interface State {
  seeded: boolean
  userId: string | null
  settings: Settings
  categories: Category[]
  products: Product[]
  ingredients: Ingredient[]
  moves: StockMove[]
  suppliers: Supplier[]
  pos: PurchaseOrder[]
  orders: Order[]
  nextOrderNo: number
  tables: Table[]
  reservations: Reservation[]
  customers: Customer[]
  staff: Staff[]
  attendance: Attendance[]
  expenses: Expense[]
  coupons: Coupon[]
  audit: Audit[]
  toasts: Toast[]

  seed: () => void
  resetAll: () => void
  clearSample: () => void
  toast: (text: string, tone?: Toast['tone']) => void
  dismiss: (id: string) => void
  login: (pin: string) => Staff | null
  logout: () => void
  log: (action: string, detail: string) => void

  saveProduct: (p: Product, note?: string) => void
  deleteProduct: (id: string) => string
  duplicateProduct: (id: string) => void
  bulkPrice: (ids: string[], mode: 'pct' | 'flat', value: number) => void
  importProducts: (rows: Partial<Product>[]) => number
  saveCategory: (c: Category) => void
  deleteCategory: (id: string) => boolean

  saveIngredient: (i: Ingredient) => void
  moveStock: (ingredientId: string, qty: number, type: StockMove['type'], note: string) => void
  saveSupplier: (s: Supplier) => void
  savePO: (po: PurchaseOrder) => void
  receivePO: (id: string) => void

  placeOrder: (o: NewOrder) => Order
  setStatus: (id: string, s: OrderStatus) => void
  payOrder: (id: string, payments: Payment[]) => void
  cancelOrder: (id: string, reason: string) => void
  refundOrder: (id: string, amount: number, reason: string) => void
  moveTable: (orderId: string, tableId: string) => void
  mergeOrders: (targetId: string, sourceId: string) => void
  splitOrder: (id: string, keys: string[]) => Order | null

  saveTable: (t: Table) => void
  deleteTable: (id: string) => void
  saveReservation: (r: Reservation) => void
  deleteReservation: (id: string) => void
  saveCustomer: (c: Customer) => void
  saveStaff: (s: Staff) => void
  clock: (staffId: string) => void
  saveExpense: (e: Expense) => void
  deleteExpense: (id: string) => void
  saveCoupon: (c: Coupon) => void
  saveSettings: (s: Partial<Settings>) => void
  importBackup: (json: string) => boolean
}

const nowIso = () => new Date().toISOString()

function freshData() {
  const hist = buildSampleHistory(productsSeed, ingredientsSeed, settingsSeed.taxRate)
  return {
    seeded: true,
    settings: settingsSeed,
    categories: categoriesSeed,
    products: productsSeed,
    ingredients: ingredientsSeed,
    moves: openingMoves(ingredientsSeed),
    suppliers: suppliersSeed,
    pos: [] as PurchaseOrder[],
    orders: hist.orders,
    nextOrderNo: hist.nextNo,
    tables: tablesSeed,
    reservations: [] as Reservation[],
    customers: hist.customers,
    staff: staffSeed,
    attendance: [] as Attendance[],
    expenses: hist.expenses,
    coupons: couponsSeed,
    audit: [] as Audit[],
  }
}

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const me = () => get().staff.find((s) => s.id === get().userId)?.name || 'Guest'
      const log = (action: string, detail: string) =>
        set((s) => ({ audit: [{ id: uid('a'), at: nowIso(), by: me(), action, detail }, ...s.audit].slice(0, 600) }))

      /** Recipe-based stock deduction for one order. */
      const deduct = (o: Order, sign = -1, why = 'Order') => {
        const need = needsFor(o.lines, get().products)
        const moves: StockMove[] = []
        set((s) => ({
          ingredients: s.ingredients.map((i) => {
            const q = need.get(i.id)
            if (!q) return i
            moves.push({ id: uid('m'), ingredientId: i.id, qty: sign * q, type: sign < 0 ? 'consume' : 'adjust', note: `${why} #${o.no}`, at: nowIso(), by: me() })
            return { ...i, stock: round2(i.stock + sign * q) }
          }),
        }))
        set((s) => ({ moves: [...moves, ...s.moves].slice(0, 4000) }))
        const low = get().ingredients.filter((i) => i.stock <= i.reorderLevel && need.has(i.id))
        if (sign < 0 && low.length) get().toast(`Low stock: ${low.slice(0, 3).map((l) => l.name).join(', ')}`, 'warn')
      }

      const patchOrder = (id: string, fn: (o: Order) => Order) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...fn(o), updatedAt: nowIso() } : o)) }))

      return {
        ...freshData(),
        seeded: false,
        userId: null,
        toasts: [],

        seed: () => set({ ...freshData() }),
        resetAll: () => { set({ ...freshData(), userId: get().userId }); get().toast('All data reset to the demo menu') },
        clearSample: () => {
          set((s) => ({
            orders: s.orders.filter((o) => !o.sample),
            expenses: s.expenses.filter((e) => !e.sample),
            customers: s.customers.filter((c) => !c.sample),
          }))
          log('Data', 'Cleared sample orders, expenses and customers')
          get().toast('Sample data removed — only real records remain')
        },
        toast: (text, tone = 'ok') => {
          const id = uid('t')
          set((s) => ({ toasts: [...s.toasts, { id, text, tone }] }))
          setTimeout(() => get().dismiss(id), 3800)
        },
        dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
        login: (pin) => {
          const u = get().staff.find((s) => s.pin === pin && s.active)
          if (u) { set({ userId: u.id }); log('Login', u.name) }
          return u || null
        },
        logout: () => { log('Logout', me()); set({ userId: null }) },
        log,

        saveProduct: (p, note) => {
          const prev = get().products.find((x) => x.id === p.id)
          let next = { ...p }
          if (prev && prev.price !== p.price) next.priceHistory = [...(p.priceHistory || []), { at: nowIso(), price: p.price }]
          next.history = [...(p.history || []), { at: nowIso(), by: me(), note: note || (prev ? 'Edited' : 'Created') }]
          set((s) => ({ products: prev ? s.products.map((x) => (x.id === p.id ? next : x)) : [...s.products, next] }))
          log(prev ? 'Product edited' : 'Product added', p.name)
        },
        deleteProduct: (id) => {
          const p = get().products.find((x) => x.id === id)
          if (!p) return 'missing'
          const used = get().orders.some((o) => o.lines.some((l) => l.productId === id))
          if (used) {
            set((s) => ({ products: s.products.map((x) => (x.id === id ? { ...x, status: 'archived', available: false } : x)) }))
            log('Product archived', `${p.name} (has order history, kept for reports)`)
            return 'archived'
          }
          set((s) => ({ products: s.products.filter((x) => x.id !== id) }))
          log('Product deleted', p.name)
          return 'deleted'
        },
        duplicateProduct: (id) => {
          const p = get().products.find((x) => x.id === id)
          if (!p) return
          const copy: Product = { ...p, id: uid('p-'), name: p.name + ' (copy)', status: 'draft', featured: false, createdAt: nowIso(), priceHistory: [{ at: nowIso(), price: p.price }], history: [] }
          get().saveProduct(copy, `Duplicated from ${p.name}`)
        },
        bulkPrice: (ids, mode, value) => {
          set((s) => ({
            products: s.products.map((p) => {
              if (!ids.includes(p.id)) return p
              const price = Math.max(0, Math.round(mode === 'pct' ? p.price * (1 + value / 100) : p.price + value))
              return { ...p, price, priceHistory: [...p.priceHistory, { at: nowIso(), price }], history: [...p.history, { at: nowIso(), by: me(), note: `Bulk price ${p.price} → ${price}` }] }
            }),
          }))
          log('Bulk price update', `${ids.length} products, ${mode === 'pct' ? value + '%' : '₹' + value}`)
        },
        importProducts: (rows) => {
          let n = 0
          for (const r of rows) {
            if (!r.name || !r.price) continue
            const p: Product = {
              id: uid('p-'), description: '', subcategory: '', diet: 'veg', portion: '8 pcs', pieces: 8, prepTime: 10, images: [], recipe: [],
              addonIds: ['p-chillybase', 'p-tomatobase', 'p-peanutbase'], variants: [{ name: 'Steamed', price: 0 }, { name: 'Pan-fried', price: 20 }],
              available: true, soldOut: false, featured: false, status: 'published', launchDate: nowIso().slice(0, 10), createdAt: nowIso(),
              priceHistory: [{ at: nowIso(), price: r.price }], history: [{ at: nowIso(), by: me(), note: 'Bulk import' }], art: { kind: 'momo' },
              categoryId: get().categories[0].id,
              ...r,
            } as Product
            set((s) => ({ products: [...s.products, p] }))
            n++
          }
          log('Bulk import', `${n} products`)
          return n
        },
        saveCategory: (c) => set((s) => ({ categories: s.categories.some((x) => x.id === c.id) ? s.categories.map((x) => (x.id === c.id ? c : x)) : [...s.categories, c] })),
        deleteCategory: (id) => {
          if (get().products.some((p) => p.categoryId === id && p.status !== 'archived')) return false
          set((s) => ({ categories: s.categories.filter((c) => c.id !== id) }))
          return true
        },

        saveIngredient: (i) => {
          const exists = get().ingredients.some((x) => x.id === i.id)
          set((s) => ({ ingredients: exists ? s.ingredients.map((x) => (x.id === i.id ? i : x)) : [...s.ingredients, i] }))
          log(exists ? 'Ingredient edited' : 'Ingredient added', i.name)
        },
        moveStock: (ingredientId, qty, type, note) => {
          set((s) => ({
            ingredients: s.ingredients.map((i) => (i.id === ingredientId ? { ...i, stock: round2(i.stock + qty) } : i)),
            moves: [{ id: uid('m'), ingredientId, qty, type, note, at: nowIso(), by: me() }, ...s.moves],
          }))
          const i = get().ingredients.find((x) => x.id === ingredientId)
          log('Stock ' + type, `${i?.name}: ${qty > 0 ? '+' : ''}${qty} ${i?.unit}${note ? ' — ' + note : ''}`)
        },
        saveSupplier: (sp) => set((s) => ({ suppliers: s.suppliers.some((x) => x.id === sp.id) ? s.suppliers.map((x) => (x.id === sp.id ? sp : x)) : [...s.suppliers, sp] })),
        savePO: (po) => {
          const exists = get().pos.some((x) => x.id === po.id)
          set((s) => ({ pos: exists ? s.pos.map((x) => (x.id === po.id ? po : x)) : [po, ...s.pos] }))
          log(exists ? 'PO updated' : 'PO created', `PO-${po.no}`)
        },
        receivePO: (id) => {
          const po = get().pos.find((p) => p.id === id)
          if (!po || po.status === 'received') return
          for (const l of po.lines) {
            get().moveStock(l.ingredientId, l.qty, 'purchase', `PO-${po.no}`)
            if (l.cost > 0) set((s) => ({ ingredients: s.ingredients.map((i) => (i.id === l.ingredientId ? { ...i, costPerUnit: round2(l.cost / l.qty * 1000) / 1000 } : i)) }))
          }
          const amount = po.lines.reduce((s, l) => s + l.cost, 0)
          if (amount) get().saveExpense({ id: uid('e'), category: 'Raw materials', amount, note: `PO-${po.no} received`, at: nowIso() })
          set((s) => ({ pos: s.pos.map((p) => (p.id === id ? { ...p, status: 'received' } : p)) }))
          get().toast(`PO-${po.no} received — stock updated`)
        },

        placeOrder: (o) => {
          const st = get()
          const t = calcTotals(o.lines, o.discount, st.settings.taxRate)
          let discount = t.discount
          let total = t.total
          let tax = t.tax
          let roundOff = t.roundOff
          let customerId: string | undefined
          let customerName = o.customerName
          if (o.phone) {
            let c = st.customers.find((x) => x.phone === o.phone)
            if (!c) {
              c = { id: uid('cu-'), name: o.customerName || 'Guest', phone: o.phone, points: 0, totalSpent: 0, visits: 0, notes: '', optIn: false, createdAt: nowIso() }
              set((s) => ({ customers: [...s.customers, c!] }))
            }
            customerId = c.id
            customerName = customerName || c.name
            if (o.redeemPoints && o.redeemPoints > 0 && c.points >= o.redeemPoints) {
              const value = Math.floor(o.redeemPoints / 2)
              const t2 = calcTotals(o.lines, { type: 'flat', value: discount + value }, st.settings.taxRate)
              discount = t2.discount; tax = t2.tax; total = t2.total; roundOff = t2.roundOff
              set((s) => ({ customers: s.customers.map((x) => (x.id === c!.id ? { ...x, points: x.points - o.redeemPoints! } : x)) }))
            }
          }
          const payments = o.payments || []
          const paid = payments.reduce((s, p) => s + p.amount, 0) >= total - 0.5
          const cogs = round2(o.lines.reduce((s, l) => s + lineCost(l, st.products, st.ingredients), 0))
          const order: Order = {
            id: uid('o-'),
            no: st.nextOrderNo,
            type: o.type,
            tableId: o.tableId,
            customerId,
            customerName,
            phone: o.phone,
            address: o.address,
            pickupAt: o.pickupAt,
            lines: o.lines,
            subtotal: t.subtotal,
            discount,
            discountNote: o.discountNote,
            tax,
            roundOff,
            total,
            payments,
            payStatus: paid && payments.length ? 'paid' : 'unpaid',
            status: 'new',
            createdAt: nowIso(),
            updatedAt: nowIso(),
            timeline: [{ status: 'new', at: nowIso() }],
            source: o.source || 'pos',
            staffId: st.userId || undefined,
            deducted: false,
            cogs,
            note: o.note,
            hubId: o.hubId,
          }
          set((s) => ({ orders: [order, ...s.orders], nextOrderNo: s.nextOrderNo + 1 }))
          if (order.payStatus === 'paid') afterPaid(order)
          log('Order placed', `#${order.no} ${order.type} ₹${total}`)
          return order
        },
        setStatus: (id, status) => {
          patchOrder(id, (o) => ({ ...o, status, timeline: [...o.timeline, { status, at: nowIso() }] }))
          const o = get().orders.find((x) => x.id === id)!
          if (status === 'completed' && get().settings.deductOn === 'completed' && !o.deducted) {
            deduct(o)
            patchOrder(id, (x) => ({ ...x, deducted: true }))
          }
          log('Order status', `#${o.no} → ${status}`)
        },
        payOrder: (id, payments) => {
          patchOrder(id, (o) => {
            const all = [...o.payments, ...payments]
            const paid = all.reduce((s, p) => s + p.amount, 0) >= o.total - 0.5
            return { ...o, payments: all, payStatus: paid ? 'paid' : 'unpaid' }
          })
          const o = get().orders.find((x) => x.id === id)!
          if (o.payStatus === 'paid') afterPaid(o)
          log('Payment', `#${o.no} ${payments.map((p) => p.method + ' ₹' + p.amount).join(' + ')}`)
        },
        cancelOrder: (id, reason) => {
          const o = get().orders.find((x) => x.id === id)!
          if (o.deducted) deduct(o, +1, 'Cancelled, stock returned')
          patchOrder(id, (x) => ({ ...x, status: 'cancelled', cancelReason: reason, deducted: false, timeline: [...x.timeline, { status: 'cancelled', at: nowIso() }] }))
          log('Order cancelled', `#${o.no}: ${reason}`)
        },
        refundOrder: (id, amount, reason) => {
          patchOrder(id, (o) => ({ ...o, payStatus: amount >= o.total ? 'refunded' : o.payStatus, refund: { amount, reason, at: nowIso() } }))
          const o = get().orders.find((x) => x.id === id)!
          log('Refund', `#${o.no} ₹${amount}: ${reason}`)
        },
        moveTable: (orderId, tableId) => {
          patchOrder(orderId, (o) => ({ ...o, tableId }))
          log('Table transfer', `Order moved to ${get().tables.find((t) => t.id === tableId)?.name}`)
        },
        mergeOrders: (targetId, sourceId) => {
          const src = get().orders.find((o) => o.id === sourceId)!
          const tgt = get().orders.find((o) => o.id === targetId)!
          const lines = [...tgt.lines, ...src.lines]
          const t = calcTotals(lines, { type: 'flat', value: tgt.discount + src.discount }, get().settings.taxRate)
          patchOrder(targetId, (o) => ({ ...o, lines, subtotal: t.subtotal, discount: t.discount, tax: t.tax, roundOff: t.roundOff, total: t.total, cogs: o.cogs + src.cogs, payStatus: 'unpaid' }))
          patchOrder(sourceId, (o) => ({ ...o, status: 'cancelled', cancelReason: `Merged into #${tgt.no}`, timeline: [...o.timeline, { status: 'cancelled', at: nowIso() }] }))
          log('Bills merged', `#${src.no} → #${tgt.no}`)
        },

        splitOrder: (id, keys) => {
          const o = get().orders.find((x) => x.id === id)
          if (!o || !keys.length || keys.length >= o.lines.length) return null
          const moved = o.lines.filter((l) => keys.includes(l.key))
          const kept = o.lines.filter((l) => !keys.includes(l.key))
          const rate = get().settings.taxRate
          const t = calcTotals(kept, { type: 'flat', value: o.discount }, rate)
          const st = get()
          const cogsMoved = round2(moved.reduce((s, l) => s + lineCost(l, st.products, st.ingredients), 0))
          patchOrder(id, (x) => ({ ...x, lines: kept, subtotal: t.subtotal, discount: t.discount, tax: t.tax, roundOff: t.roundOff, total: t.total, cogs: round2(x.cogs - cogsMoved) }))
          const t2 = calcTotals(moved, { type: 'pct', value: 0 }, rate)
          const n: Order = { ...o, id: uid('o-'), no: st.nextOrderNo, lines: moved, subtotal: t2.subtotal, discount: 0, tax: t2.tax, roundOff: t2.roundOff, total: t2.total, payments: [], payStatus: 'unpaid', cogs: cogsMoved, createdAt: nowIso(), updatedAt: nowIso(), timeline: [...o.timeline, { status: 'split', at: nowIso() }], sample: false }
          set((s) => ({ orders: [n, ...s.orders], nextOrderNo: s.nextOrderNo + 1 }))
          log('Bill split', `#${o.no} → new bill #${n.no}`)
          return n
        },

        saveTable: (t) => set((s) => ({ tables: s.tables.some((x) => x.id === t.id) ? s.tables.map((x) => (x.id === t.id ? t : x)) : [...s.tables, t] })),
        deleteTable: (id) => set((s) => ({ tables: s.tables.filter((t) => t.id !== id) })),
        saveReservation: (r) => set((s) => ({ reservations: s.reservations.some((x) => x.id === r.id) ? s.reservations.map((x) => (x.id === r.id ? r : x)) : [...s.reservations, r] })),
        deleteReservation: (id) => set((s) => ({ reservations: s.reservations.filter((r) => r.id !== id) })),
        saveCustomer: (c) => set((s) => ({ customers: s.customers.some((x) => x.id === c.id) ? s.customers.map((x) => (x.id === c.id ? c : x)) : [...s.customers, c] })),
        saveStaff: (u) => {
          set((s) => ({ staff: s.staff.some((x) => x.id === u.id) ? s.staff.map((x) => (x.id === u.id ? u : x)) : [...s.staff, u] }))
          log('Staff saved', `${u.name} (${u.role})`)
        },
        clock: (staffId) => {
          const open = get().attendance.find((a) => a.staffId === staffId && !a.out)
          if (open) set((s) => ({ attendance: s.attendance.map((a) => (a.id === open.id ? { ...a, out: nowIso() } : a)) }))
          else set((s) => ({ attendance: [{ id: uid('at'), staffId, in: nowIso() }, ...s.attendance] }))
          log(open ? 'Clock out' : 'Clock in', get().staff.find((x) => x.id === staffId)?.name || '')
        },
        saveExpense: (e) => {
          set((s) => ({ expenses: s.expenses.some((x) => x.id === e.id) ? s.expenses.map((x) => (x.id === e.id ? e : x)) : [e, ...s.expenses] }))
          log('Expense', `${e.category} ₹${e.amount}`)
        },
        deleteExpense: (id) => set((s) => ({ expenses: s.expenses.filter((e) => e.id !== id) })),
        saveCoupon: (c) => set((s) => ({ coupons: s.coupons.some((x) => x.code === c.code) ? s.coupons.map((x) => (x.code === c.code ? c : x)) : [...s.coupons, c] })),
        saveSettings: (p) => { set((s) => ({ settings: { ...s.settings, ...p } })); log('Settings', Object.keys(p).join(', ')) },
        importBackup: (json) => {
          try {
            const d = JSON.parse(json)
            if (!d.products || !d.orders) return false
            set({ ...d, toasts: [] })
            return true
          } catch { return false }
        },
      }

      function afterPaid(o: Order) {
        const st = get()
        if (o.customerId) {
          const pts = Math.floor((o.total / 100) * st.settings.pointsPer100)
          set((s) => ({ customers: s.customers.map((c) => (c.id === o.customerId ? { ...c, points: c.points + pts, totalSpent: c.totalSpent + o.total, visits: c.visits + 1 } : c)) }))
        }
        if (st.settings.deductOn === 'paid' && !o.deducted) {
          deduct(o)
          set((s) => ({ orders: s.orders.map((x) => (x.id === o.id ? { ...x, deducted: true } : x)) }))
        }
      }
    },
    {
      name: 'goodmomo-pos-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => {
        const { toasts, ...rest } = s as any
        return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== 'function')) as any
      },
    },
  ),
)

export const useMe = () => useStore((s) => s.staff.find((u) => u.id === s.userId) || null)

export const ROLE_PAGES: Record<string, string[]> = {
  owner: ['*'],
  manager: ['dashboard', 'pos', 'orders', 'kitchen', 'tables', 'menu', 'recipes', 'inventory', 'customers', 'staff', 'expenses', 'reports', 'insights', 'settings'],
  cashier: ['pos', 'orders', 'tables', 'customers', 'kitchen'],
  kitchen: ['kitchen', 'orders'],
  inventory: ['inventory', 'recipes', 'menu'],
}

export const canSee = (role: string | undefined, page: string) => {
  if (!role) return false
  const list = ROLE_PAGES[role] || []
  return list.includes('*') || list.includes(page)
}
