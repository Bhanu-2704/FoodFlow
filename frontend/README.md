# FoodFlow web

FoodFlow is a local portfolio demonstration of food ordering across independent Restaurant, Order and Payment APIs. Payments are simulated. No authentication, authorization or service-to-service security is implemented. Keep the stack on loopback and enter fictional data. Any local visitor can change roles and access records.

## Configuration

Use Node 22.13+ or a newer supported release, npm and Docker Compose v2 with Docker running. Tested with Node 26.10.0. Run commands from the repository root.

1. Keep existing service environments. If missing, copy each implemented service’s `.env.example` to `.env` in its own folder under `services/`. Match DB_HOST (127.0.0.1), DB_PORT (5434), DB_USER, DB_PASSWORD and DB_NAME to the existing PostgreSQL instance. Keep credentials out of frontend files.
2. Set Restaurant PORT to 3001 and ORDER_SERVICE_URL to http://127.0.0.1:3002. Set Order PORT to 3002 and RESTAURANT_SERVICE_URL and PAYMENT_SERVICE_URL to http://127.0.0.1:3001 and http://127.0.0.1:3003 respectively. Set Payment PORT to 3003.
3. For a **new** installation only, run `npm run db:up`. Compose creates restaurant_db on a new volume. Using a PostgreSQL client with the Compose database owner, create order_db and payment_db if absent. Apply the SQL below manually to the corresponding empty databases, in the listed order. Existing installations should inspect their schema before applying changes. Startup checks connectivity only.

| Database | Files relative to the corresponding service's database directory |
|---|---|
| restaurant_db | schema.sql, restaurant_orders.sql, optionally seed.sql once on a fresh database |
| order_db | schema.sql, payment_integration.sql |
| payment_db | schema.sql |

## Install and start

```sh
npm run setup
npm run dev
```

Setup uses npm ci in the three service directories and frontend. Dev starts foodflow-postgres without recreating it, waits for Compose health, then checks each service’s readiness before starting Vite. Existing healthy FoodFlow services are reused and keep their own logs. Ctrl+C stops processes started by the launcher. PostgreSQL stays running. Use `npm run db:down` to stop it without deleting volumes. Individual scripts are `dev:restaurant`, `dev:order`, `dev:payment` and `dev:frontend`. If readiness fails, check the service log, its environment, database ownership, and port conflicts.

Open [localhost:5173](http://localhost:5173). The **Demo session** menu switches portals. Customer ID, operator selection and a single shared browser cart persist in localStorage. Switching IDs only changes the active customer. Clear the cart before handing the browser to another person.

## Walkthrough

1. At / choose a demo customer ID, filter restaurants, open a menu, add food and refresh. The cart estimate uses integer paise. Checkout sends IDs, quantities and address. The payment screen shows the server total. Check /orders before resubmitting an interrupted checkout.
2. Choose UPI, Card or Net banking. No banking details are accepted. Use Developer demo controls on a separate order to simulate failure. Payment failures stop before restaurant forwarding.
3. In another tab open /restaurant/orders and choose the same restaurant. Match the global UUID, accept, start preparing and mark ready. Watch /orders/:id refresh every four seconds. The current flow stops at pickup. Restaurant status actions use the local numeric ID. Manage prices and availability under Menu, and opening status under Settings.
4. Reject a different paid order and confirm. Watch the refund and cancellation in /admin/demo by entering its UUID. Retry sync resends a saved kitchen status after a service outage. If the backend timed out after payment, the client checks order and payment state. PAYMENT_PENDING retries reuse the stored method and simulation flag. A paid order missing at the restaurant requires operator intervention. The current pay handler returns early for PAYMENT_COMPLETED and offers no public redelivery endpoint.
5. Use /admin for eight-second health checks, readiness and observed HTTP round trips. Architecture shows design relationships with live badges. Orders supports filtering, sorting and pagination. Open an order ID for the payment inspector. Analytics looks up each order’s payment on demand because no bulk API exists. Gross includes refunded charges, net excludes them. Missing expected payments suppress monetary totals. This approach suits small demo databases.
6. /rider describes planned work only.

## Implementation and proxy

React 19 with Vite, JavaScript, React Router, Tailwind 4, a shadcn-style Radix Slot/CVA button, DM Sans, Lucide, Sonner and a lazy Recharts distribution chart. The entry and navigation are in src/main.jsx. Feature screens live in src/pages. Shared UI and currency formatting are in src/components. Zustand persistence lives in src/stores. src/api centralizes Axios, error messages, TanStack Query caching, invalidation and retry policy. Requests time out after 15 seconds by default. Safe reads can retry once on network or server errors. Writes never retry automatically.

Vite strips each prefix and checks paths and HTTP methods before forwarding. Optional frontend/.env overrides are listed in .env.example. Restart Vite after changing them.

| Prefix | Default upstream | Browser operations |
|---|---|---|
| /api/restaurant | RESTAURANT_URL on 3001 | Restaurant list and details, menu reads and writes, availability, opening status, kitchen orders and transitions |
| /api/order | ORDER_URL on 3002 | List, customer history, details, create, pay and cancel |
| /api/payment | PAYMENT_URL on 3003 | Read payment by UUID or order UUID |

All three expose health and ready reads through the proxy. Internal paths are excluded. A static build needs a separate reverse proxy with equivalent restrictions. Future Nginx can keep these prefixes. Delivery will need a fourth API, live assignments, expanded tracking and updates to the pickup polling boundary. Redis geospatial indexing, Kafka events and a transactional outbox are planned only.

Food photos are illustrative and bundled in public under the [Unsplash license](https://unsplash.com/license). photos.txt maps filenames to images.unsplash.com/photo- identifiers. Unmatched entries use the hero photo.

## Verification

```sh
npm run build --prefix frontend
# Run in another terminal while npm run dev is active
npm test --prefix frontend
```

Tests use Playwright with installed Google Chrome. Run only against an idle local demo with an open restaurant and an available item. Each complete run leaves three FLOW-TEST- customer orders. It temporarily disables one available item and closes the selected restaurant, restoring each in a finally block. Verify both settings manually if interrupted. Tests check desktop and mobile discovery, cart persistence, checkout, duplicate payment responses, preparation, tracking, lost response recovery, refunds, failed payment isolation, availability guards, health, analytics, payment inspection, network error presentation and blocked proxy routes. The lost-response test discards a real completed response. The discovery failure test aborts a browser request. Neither stops a backend service.
