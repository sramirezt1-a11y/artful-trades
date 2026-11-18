<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## AYNI architecture rules
- Roles live only in `user_roles` and are checked via `has_role()` security-definer function — avoids privilege escalation and RLS recursion.
- Signup data (role, name, phone, workshop) is passed as auth metadata and materialized by the `handle_new_user` trigger; admin role can never be self-assigned — keeps writes server-side.
- Role-gated pages wrap content in `ProtectedRoute` and set `ssr: false` — session lives in browser storage.
- Form rules live in `src/lib/validation.ts` with tests in `src/test/validation.test.ts` — single source for client validation.
- UBIGEO lives in `ubigeo_departments/provinces/districts` keyed by INEI codes; `addresses` uses composite FKs (district+province, province+department) so the database rejects mismatched combinations.
- One default address per user is enforced by a partial unique index; switching goes through `set_default_address()` and deleting the default promotes the newest remaining address via trigger.
- Profile email is not client-updatable (column-level UPDATE grant on full_name/phone/avatar_url only).
- Buyer area is the `/mi-cuenta` layout route (sidebar + Outlet) with child routes per section.
- Workshop location reuses UBIGEO via composite FKs on `artisan_workshops`; the UI reuses `UbigeoSelects` and `LocationDetailFields` — one cascade implementation for every location form.
- Public artisan info is read only through the `public_artisans` view (no street address, phone or email) — keeps private workshop data behind owner RLS.
- Products: `status` is draft/published only; "Agotado" is derived from published + stock 0 (`productState`) — avoids a state that drifts from stock.
- Product images live in the private `product-images` bucket under `{user_id}/`, shown via signed URLs — workspace blocks public buckets.
- Categories/subcategories are DB tables; materials come from a fixed grouped list in `src/lib/materials.ts`, a product stores any free combination in `products.materials` (text[], GIN-indexed, catalog filters with `contains`) and `products.material` keeps only the first for compatibility — never a category or a technique.
- Orders and per-artisan fulfillment snapshots use `orders`/`order_items`; client reads are party-scoped. New checkout RPCs validate pickup in America/Lima, charge only delivery lines and preserve legacy orders.
- Sales metrics are computed from `order_items` by pure functions in `src/lib/sales.ts` (tested), cancelled orders excluded — no stored aggregates to drift.
- Artisan photo path lives in `profiles.avatar_url` inside the existing `product-images` bucket under `{user_id}/`; story, socials and video link are optional columns on `artisan_workshops`, exposed publicly only via `public_artisans`.
- Workshop covers live in `artisan_workshops.cover_image_path` in the existing private image bucket and are exposed by `public_artisans`; the editor has one visual profile using `WorkshopCover` and existing forms, not a duplicate preview. `canEditWorkshop` guards owner-artisan edits while existing owner RLS enforces persisted writes.
- Checkout runs in the database: `quote_cart()` prices shipping from `shipping_rates` (zone by province/department vs product origin + weight) and `create_order()` snapshots address/totals from the cart — clients never send prices.
- Payment uses service-only `mark_order_paid()`. New fulfillment statuses advance per artisan; aggregate status follows the slowest workshop, pickup requires ready before delivered. Events and in-app pickup alerts reuse `order_status_events`; overdue alerts derive on read without cron.
- Card and Yape data are entered only in Mercado Pago SDK fields that return a one-time token; tracking UI is shown only for paid orders — AYNI never handles card data, and pending orders stay internal.
- Installment amounts shown in checkout come from the pure demo split in `src/lib/installments.ts` (integer cents, last installment absorbs the rounding difference, no interest) — it must be replaced by the installments the gateway returns once Mercado Pago is connected, so it stays clearly labelled as demostrativo.

- Cart items are removed only by `mark_order_paid()` (just the products of that order); `create_order()` leaves the cart intact — an unpaid or failed checkout never loses the buyer's cart.
- Home page content (featured pieces, categories, artisans) is read live from products/categories/public_artisans — never seeded or hardcoded, so it tracks what artisans publish.
- AYNI commission (10% of product lines only, never shipping) is computed per order line in integer cents by `commissionTotals`/`lineCommission` in `src/lib/sales.ts` and shown via `MoneyBreakdown` — one formula for summary, sales and order detail.
- Follows in artisan_follows (notify flag); a trigger on products publishing writes notifications rows for followers with notify — notifications come only from real publications.
- Make sync uses service-only per-order/artisan outbox keys and atomic claims. Private enabled_at gates new paid orders; versioned cron requests prevent older deployments sending incomplete payloads. State queries require sent events — protects contacts and keeps checkout independent.
- Demo checkout availability is determined on the server from a strict localhost/Lovable-preview hostname allowlist; preview demo purchases bypass payment-field collection, while published sites retain the real-payment gate.
- Artisan order notifications are created by a database trigger only when a demo order moves from pending to paid; owner-scoped RLS and unique order-item keys prevent cross-artisan access and duplicate alerts.
- Make shared-secret authentication accepts MAKE_API_KEY_NEW and the legacy MAKE_API_KEY via x-make-apikey with timing-safe comparisons — allows key rotation without changing outbound or cron authentication.
- Make dispatch resolves buyer email server-side from Auth using orders.buyer_id, never payload input — prevents contact spoofing without altering checkout.
- Abandoned carts are a service-only snapshot in `abandoned_carts`, maintained by triggers on `cart_items` and on `orders.paid_at` (→ comprado); Make reads them via `make_abandoned_carts()` — cart code and checkout stay untouched.
