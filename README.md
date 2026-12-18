FoodFlow is a food delivery application built using microservices. Customers can browse restaurants, order food and track deliveries. Four independent services manage restaurants, orders, simulated payments and delivery partners.

## 1. About the project

FoodFlow is a local teaching project. Follow one order across four Express applications and see how HTTP requests connect separate databases. All roles are available to anyone using the app. Use fictional addresses and demo credentials only.

## 2. Features

- Browse five Bengaluru restaurants and twenty seeded dishes. Filter by cuisine and search by name.
- Adjust a single restaurant's cart, place an order, simulate payment, cancel eligible orders and track progress.
- Change opening status, edit menus, toggle availability and process kitchen tickets.
- Select one of eight riders, go online or offline, pick up food and complete deliveries.

## 3. Architecture

```mermaid
flowchart TD
    UI[React on 5173] --> G[Nginx on 8080]
    G --> R[Restaurant]
    G --> O[Order]
    G --> P[Payment]
    G --> D[Delivery]
    O <-->|REST| R
    O -->|REST| P
    O <-->|REST| D
    subgraph PostgreSQL
      RD[(restaurant_db)]
      OD[(order_db)]
      PD[(payment_db)]
      DD[(delivery_db)]
    end
    R --> RD
    O --> OD
    P --> PD
    D --> DD
```

Only the frontend and gateway publish host ports, both on loopback. Each API connects to its own database with a dedicated role. [Architecture notes](docs/architecture.md) explain the request sequence, transaction boundaries and failure states.

## 4. Technology stack

Node.js 22, TypeScript, Express 5, Zod, native fetch, Prisma 6.19.3, PostgreSQL 17, React 19, React Router 7, Vite 7, plain CSS, Nginx and Docker Compose. Each app has its own npm lockfile. Images run natively on Apple Silicon.

## 5. Project structure

```text
frontend/                     React pages, API client and local artwork
gateway/nginx.conf            Public routes
infrastructure/postgres/      Database initialization
services/
  restaurant-service/         Menus, restaurant seed and kitchen tickets
  order-service/              Order lifecycle and HTTP coordination
  payment-service/            Simulated charges and refunds
  delivery-service/           Rider seed, assignments and trips
tests/flow.test.mjs           Gateway integration tests
docs/architecture.md          Request flow and failure handling
docker-compose.yml            Container configuration and health checks
```

Inside each service, start with `src/server.ts` for routes, `src/http.ts` for configuration, Prisma and error handling, and `prisma/` for schema and migrations.

## 6. Prerequisites

Install Git and Docker Desktop with Compose v2 or later. Start Docker Desktop. Leave ports 5173 and 8080 free. The first build needs internet access. Node 22 and npm are included in the images. Install Node 22 locally only to run the host test command.

## 7. How to run the application

No remote is configured. To clone this local repository on the original Mac, run the following from an empty directory outside the source tree. On another machine, substitute your own repository location. Skip these two commands inside an existing checkout.

```sh
git clone /Users/bhanupratap/Documents/FoodFlow FoodFlow
cd FoodFlow
```

From the project root on first setup, run

```sh
cp .env.example .env
docker compose up --build -d --wait
docker compose ps
```

Use one checkout at a time. The project name is `foodflow`. Keep your existing `.env` on subsequent starts. Compose supplies the service URLs and credentials. The service-level examples document container settings and require no copying. The sample passwords are for local development only. Use URL-safe values if changing them before first boot.

PostgreSQL runs `init.sql` on a fresh data volume. Each API runs `prisma migrate deploy` before listening. Restaurant and delivery seeds run automatically and preserve existing records. Changing passwords in the file alone does not update an initialized volume. To rerun seeds manually, use

```sh
docker compose exec restaurant node dist/seed.js
docker compose exec delivery node dist/seed.js
```

Open [FoodFlow](http://localhost:5173) and check [gateway health](http://localhost:8080/health). Use the exact localhost origin for browser access. To follow an order, run

```sh
docker compose logs -f order restaurant payment delivery
```

Press Ctrl+C to leave the logs. Stop the application and keep the named PostgreSQL volume with

```sh
docker compose down
```

Rebuild with the startup command after source changes. Source code is copied into the images.

## 8. How to use the application

1. Choose **Customer** in **Demo role**. The initials menu switches between three demo customers. Open Forno Pizza, add a Margherita, enter a fictional address and choose **Place order**.
2. In **My orders**, select **Simulate successful payment**. Note the short order number.
3. Switch to **Restaurant**, select Forno Pizza, then choose **Accept**, **Start preparing** and **Ready for pickup**. Use the Menu tab to add or edit dishes.
4. Return to **Customer → My orders** to see the assigned name. With fresh seeds, Aarav Patel is first. If no one is available, bring a rider online and use **Retry assignment** in My orders.
5. Switch to **Delivery partner**, select that rider, choose **Mark picked up**, then **Mark delivered**. Return to **My orders** to see the final state. Open pages refresh every five seconds.

Try **Simulate failure** on another order. No kitchen ticket appears. For a refund, pay successfully and choose **Reject** on a new ticket or cancel from My orders before acceptance.

## 9. API overview

Use the base URL `http://localhost:8080/api`. Send JSON with `Content-Type: application/json`. Paths below omit the prefix.

| Service | Public routes |
| --- | --- |
| Restaurant | GET /restaurants, /restaurants/:id, /restaurants/:id/orders · GET or POST /restaurants/:id/menu · PATCH /menu-items/:id, /restaurants/:id/status, /restaurant-orders/:id/status |
| Order | GET or POST /orders · GET /orders/:id, /orders/customer/:customerId · POST /orders/:id/pay, /orders/:id/cancel, /orders/:id/assign |
| Payment | GET /payments/:id, /payments/order/:orderId |
| Delivery | GET /riders, /deliveries/:id, /deliveries/rider/:riderId · PATCH /riders/:id/availability, /riders/:id/location, /deliveries/:id/status |

```sh
curl http://localhost:8080/api/restaurants
curl -H 'Content-Type: application/json' -d '{"customerId":"Priya-Sharma","restaurantId":"01-pizza","deliveryAddress":"12 Demo Road","items":[{"menuItemId":"01-pizza-0","quantity":2}]}' http://localhost:8080/api/orders
```

Use the returned order id for payment. Send `{}` for success or `{"simulateFailure":true}` for failure in development. All prices use integer paise. The gateway excludes `/internal` routes. Each API also has a container-only `GET /health` database probe.

## 10. Testing

With the stack running, run the Node 22 integration tests from the repository root. No test packages are required.

```sh
node --test tests/*.test.mjs
```

Use the seeded demo with Forno Pizza open, the first two pizzas available and at least one free rider. Run alone. Tests create persistent orders under the integration customer and temporarily change restaurant and rider settings. They cover totals, validation, payment outcomes, refunds, transitions, delivery, rider exhaustion and gateway isolation.

## 11. Current limitations

There is no authentication, authorization, real payment processing or live GPS. The cart lasts for the current menu page. Catalog availability is checked at order creation. HTTP failures can leave services out of sync. Pending charges and refunds need manual investigation. Rider allocation uses a local transaction and first-available selection. Concurrent allocation safety needs further work. See the [failure cases](docs/architecture.md#failure-cases).

## 12. Future improvements

Later phases could add reliable event delivery, reconciliation, stronger idempotency, concurrent allocation safeguards, geospatial selection, authentication and real-time updates. These are outside this version.
