import { NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'

/**
 * A small relay so customers' phones can order from the QR menu.
 *
 *   counter device ──publishes menu──▶ hub ◀──reads menu── customer phone
 *   counter device ◀──claims orders── hub ◀──posts order── customer phone
 *   counter device ──pushes status──▶ hub ──status──▶ customer phone
 *
 * Stored as one JSON file under .data/. Run with `npm start` on the counter PC
 * (or any Node host with a writable disk). Serverless hosts with read-only or
 * per-instance disks need the Postgres backend described in the README.
 */
export const dynamic = 'force-dynamic'

const FILE = path.join(process.cwd(), '.data', 'hub.json')
type Hub = {
  menu: any
  menuAt: string
  inbox: { id: string; at: string; claimedBy?: string; order: any }[]
  status: Record<string, { status: string; no?: number; at: string }>
}

let cache: Hub | null = null
let chain: Promise<unknown> = Promise.resolve()

async function load(): Promise<Hub> {
  if (cache) return cache
  try {
    cache = JSON.parse(await fs.readFile(FILE, 'utf8'))
  } catch {
    cache = { menu: null, menuAt: '', inbox: [], status: {} }
  }
  return cache!
}
async function persist(h: Hub) {
  await fs.mkdir(path.dirname(FILE), { recursive: true })
  await fs.writeFile(FILE, JSON.stringify(h))
}
/** Serialise writes so two phones ordering at once can't overwrite each other. */
function locked<T>(fn: (h: Hub) => Promise<T> | T): Promise<T> {
  const run = chain.then(async () => {
    const h = await load()
    const out = await fn(h)
    // keep the inbox and status map small
    const cutoff = Date.now() - 2 * 864e5
    h.inbox = h.inbox.filter((x) => new Date(x.at).getTime() > cutoff)
    for (const [k, v] of Object.entries(h.status)) if (new Date(v.at).getTime() < cutoff) delete h.status[k]
    await persist(h)
    return out
  })
  chain = run.catch(() => {})
  return run
}

export async function GET(req: Request) {
  const url = new URL(req.url)
  const h = await load()
  const id = url.searchParams.get('order')
  if (id) return NextResponse.json({ status: h.status[id] || null, queued: h.inbox.some((x) => x.id === id && !x.claimedBy) })
  if (url.searchParams.get('inbox')) return NextResponse.json({ inbox: h.inbox.filter((x) => !x.claimedBy) })
  return NextResponse.json({ menu: h.menu, menuAt: h.menuAt })
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body.kind !== 'string') return NextResponse.json({ error: 'bad request' }, { status: 400 })

  if (body.kind === 'menu') {
    await locked((h) => { h.menu = body.data; h.menuAt = new Date().toISOString() })
    return NextResponse.json({ ok: true })
  }
  if (body.kind === 'order') {
    const o = body.data
    if (!o || typeof o.id !== 'string' || !Array.isArray(o.lines) || !o.lines.length || o.lines.length > 40) return NextResponse.json({ error: 'invalid order' }, { status: 400 })
    const dup = await locked((h) => {
      if (h.inbox.some((x) => x.id === o.id)) return true // duplicate-order protection (retries)
      h.inbox.push({ id: o.id, at: new Date().toISOString(), order: o })
      h.status[o.id] = { status: 'sent', at: new Date().toISOString() }
      return false
    })
    return NextResponse.json({ ok: true, duplicate: dup })
  }
  if (body.kind === 'claim') {
    const ok = await locked((h) => {
      const x = h.inbox.find((i) => i.id === body.id)
      if (!x || x.claimedBy) return false
      x.claimedBy = String(body.device || 'pos')
      return true
    })
    return NextResponse.json({ ok })
  }
  if (body.kind === 'status') {
    await locked((h) => { h.status[body.id] = { status: String(body.status), no: body.no, at: new Date().toISOString() } })
    return NextResponse.json({ ok: true })
  }
  return NextResponse.json({ error: 'unknown kind' }, { status: 400 })
}
