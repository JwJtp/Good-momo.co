export type Role = 'owner' | 'manager' | 'cashier' | 'kitchen' | 'inventory'
export type Diet = 'veg' | 'nonveg' | 'egg'

export interface Category {
  id: string
  name: string
  sort: number
  color: string
}

export interface Variant {
  name: string
  price: number // extra over the base price
}

export interface RecipeLine {
  ingredientId: string
  qty: number
}

export interface ProductArt {
  kind: 'momo' | 'drink' | 'dip'
  dough?: string
  fill?: string
  liquid?: string
}

export interface Product {
  id: string
  name: string
  description: string
  categoryId: string
  subcategory: string
  diet: Diet
  price: number
  portion: string
  pieces: number
  prepTime: number
  images: string[]
  recipe: RecipeLine[]
  addonIds: string[]
  variants: Variant[]
  available: boolean
  soldOut: boolean
  featured: boolean
  status: 'draft' | 'published' | 'archived'
  launchDate: string
  publishAt?: string
  createdAt: string
  priceHistory: { at: string; price: number }[]
  history: { at: string; by: string; note: string }[]
  art: ProductArt
}

export interface Ingredient {
  id: string
  name: string
  unit: string
  group: string
  costPerUnit: number
  stock: number
  reorderLevel: number
  supplierId?: string
  expiry?: string
}

export interface StockMove {
  id: string
  ingredientId: string
  qty: number
  type: 'opening' | 'purchase' | 'adjust' | 'consume' | 'waste' | 'transfer'
  note: string
  at: string
  by: string
}

export interface Supplier {
  id: string
  name: string
  phone: string
  items: string
}

export interface PurchaseOrder {
  id: string
  no: number
  supplierId: string
  lines: { ingredientId: string; qty: number; cost: number }[]
  status: 'draft' | 'ordered' | 'received'
  at: string
  note?: string
}

export interface CartLine {
  key: string
  productId: string
  name: string
  basePrice: number
  price: number // unit price including variant + add-ons
  qty: number
  variant?: string
  addons: { id: string; name: string; price: number }[]
  note?: string
}

export type PayMethod = 'cash' | 'upi' | 'card'
export interface Payment {
  method: PayMethod
  amount: number
  ref?: string
}

export type OrderStatus = 'new' | 'accepted' | 'preparing' | 'ready' | 'completed' | 'cancelled'
export type OrderType = 'dinein' | 'takeaway' | 'delivery' | 'qr' | 'online'

export interface Order {
  id: string
  no: number
  type: OrderType
  tableId?: string
  customerId?: string
  customerName?: string
  phone?: string
  address?: string
  pickupAt?: string
  lines: CartLine[]
  subtotal: number
  discount: number
  discountNote?: string
  tax: number
  roundOff: number
  total: number
  payments: Payment[]
  payStatus: 'unpaid' | 'paid' | 'refunded'
  status: OrderStatus
  createdAt: string
  updatedAt: string
  timeline: { status: string; at: string }[]
  source: 'pos' | 'qr'
  staffId?: string
  deducted: boolean
  cogs: number
  refund?: { amount: number; reason: string; at: string }
  cancelReason?: string
  note?: string
  sample?: boolean
  hubId?: string
}

export interface Table {
  id: string
  name: string
  seats: number
  area: string
}

export interface Reservation {
  id: string
  tableId: string
  name: string
  phone: string
  at: string
  guests: number
}

export interface Customer {
  id: string
  name: string
  phone: string
  points: number
  totalSpent: number
  visits: number
  birthday?: string
  notes: string
  optIn: boolean
  createdAt: string
  feedback?: { rating: number; text: string; at: string }[]
  sample?: boolean
}

export interface Staff {
  id: string
  name: string
  role: Role
  pin: string
  phone: string
  active: boolean
  maxDiscount: number
  canRefund: boolean
}

export interface Attendance {
  id: string
  staffId: string
  in: string
  out?: string
}

export interface Expense {
  id: string
  category: string
  amount: number
  note: string
  at: string
  sample?: boolean
}

export interface Coupon {
  code: string
  type: 'pct' | 'flat'
  value: number
  active: boolean
  note: string
}

export interface Audit {
  id: string
  at: string
  by: string
  action: string
  detail: string
}

export interface Settings {
  businessName: string
  tagline: string
  gstin: string
  address: string
  phone: string
  taxRate: number
  deductOn: 'completed' | 'paid'
  receiptFooter: string
  branch: string
  branches: string[]
  openTime: string
  closeTime: string
  pointsPer100: number
  whatsapp: boolean
  dailyTarget: number
}
