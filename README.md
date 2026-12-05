# GOOD MOMO CO. — Restaurant POS & Management

A Next.js 14 + TypeScript + Tailwind app for GOOD MOMO CO. It has these screens:
- Owner dashboard
- POS billing
- Kitchen display (KDS)
- Menu and launch scheduler
- Recipes and food costing
- Inventory, purchase orders and suppliers
- Tables
- Customers and loyalty
- Staff, attendance and audit log
- Expenses
- Reports, P&L and reconciliation
- AI insights
- Settings
- A customer QR menu

## Run it

```bash
npm install
npm run build
npm start          # http://localhost:3000
```

For development, run `npm run dev`.

Demo PINs:

| Role | PIN |
|---|---|
| Owner | 1111 |
| Manager | 2222 |
| Cashier | 3333 |
| Kitchen | 4444 |
| Inventory | 5555 |

Change these in **Staff** before going live.

## Test the full order lifecycle

1. Log in as Owner. Open **POS**, add items, press **Charge** and pay with Cash, UPI, Card or Split. A receipt opens that you can print, save as PDF or send on WhatsApp.
2. Open **Kitchen Display** in a second tab or on a second monitor. The ticket appears. Move it through **Accept → Start cooking → Mark ready**. The POS tab gets a "READY" toast and a beep.
3. Press **Handed over**. Ingredients are deducted by recipe (see **Inventory → Movements**).
4. **Dashboard** and **Reports** update straight away.

**QR ordering from a phone:** on the same Wi-Fi, a phone opens `http://<counter-pc-ip>:3000/qr?table=t-3`. QR codes for every table are in **Settings → QR codes**.

## Adding ~20 products every 15 days (no developer needed)

To add products one at a time, go to **Menu → Add product**. Each product has:
- Name, photos (up to 6), category and diet
- Price, portion, pieces and prep time
- Variants and add-ons
- Recipe (cost per plate and margin are calculated live)
- Status and scheduled publish time

To add many at once, go to **Menu → Bulk upload**. Download the CSV template, fill it in Excel, save it as CSV and upload it.

The **Launch scheduler** tab shows what goes live this 15-day cycle.

Published products appear automatically in POS, the QR menu, reports and insights. Scheduled products appear at their publish time.

## Where the three Originkit components are

| Component | File | Where it is used |
|---|---|---|
| Liquid Glass Cluster | `components/originkit/LiquidGlassCluster.tsx` | Login hero. A glass momo turns over the text "GOOD MOMO CO." (`components/brand.tsx → GlassMomoHero`) |
| Clay Robot | `components/originkit/ClayRobot.tsx` | Dashboard welcome. The robot holds a signboard on a pole, and the sign rotates business messages (`RobotWelcome`). New `banner` prop. |
| Momo Avalanche | `components/originkit/MomoAvalanche.tsx` | QR menu header and the "Payment received" screen. Momos, dips, chillies, limes and coolers pour in. Tap to make them jump. |

The original Marble Avalanche raytraces glass spheres with WebGPU. The momo version keeps its behaviour: pour, pile, pointer push, press burst, and sleep when settled. It is redrawn in Canvas 2D so it runs on any cashier tablet without WebGPU.

## How data works in this build

- **Staff screens:** all data lives in the browser (`localStorage`, key `goodmomo-pos-v1`). Tabs on the same computer sync live, so a POS tab and a KDS tab work as one system. It keeps working offline.
- **QR phones:** these talk to the counter through `/api/hub`, a small relay saved to `.data/hub.json`.
  - The counter publishes the menu.
  - Phones post orders. Retries are de-duplicated by order id.
  - Exactly one counter tab claims each order. Prices are rebuilt from the counter's menu, so they can't be tampered with.
  - Status changes flow back to the phone.
- **Backups:** download one from **Settings → Data & backup**.
- **Sample data:** the first run loads 3 weeks of sample orders, marked "demo". Remove them in **Settings → Data & backup → Remove sample data** before going live.

## Before production (important)

This build is a complete working front end with a local data layer. For a multi-device, multi-branch restaurant, do the following.

1. **Central database.** Replace the zustand store actions in `lib/store.ts` with API routes backed by PostgreSQL (Prisma or Drizzle). The actions already match the operations you need:
   - `placeOrder`, `setStatus`, `payOrder`, `refundOrder`
   - `moveStock`, `saveProduct`, `receivePO`
   - and the rest of the store actions

   Keep `localStorage` as an offline queue that syncs, with the order id as an idempotency key.
2. **Real authentication.** PIN login here is client-side only and fine for a demo. Use hashed PINs or passwords, server sessions, and permission checks on every API route.
3. **Image storage.** Product photos are resized and stored inline. Move them to S3, R2 or Supabase Storage.
4. **WhatsApp Business API.** The app currently opens `wa.me` links with consent and opt-out text. Automated sending needs Meta Business API credentials on the server.
5. **Thermal printing.** Receipts print at 80 mm via the browser print dialog. For silent printing, use a print agent such as QZ Tray, or an ESC/POS bridge.
6. **Prices.** All menu prices are **sample values**. Verify every price and GST rate with the owner.
