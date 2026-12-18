# How an order travels through FoodFlow

Start in [the coordinator](../services/order-service/src/orders.ts). It owns customer-visible state. A kitchen ticket has its own id and stores the shared orderId. A payment and a delivery also reference orderId. No foreign key crosses database boundaries.

| Container | Internal port | Owned records |
| --- | --- | --- |
| restaurant | 3001 | Restaurant, MenuItem, RestaurantOrder |
| order | 3002 | Order, OrderItem |
| payment | 3003 | Payment |
| delivery | 3004 | Rider, Delivery |

## Request sequence

1. Nginx strips the public API prefix. The Order Service sends item ids and quantities to Restaurant at `POST /internal/menu/validate`. Restaurant checks opening status, item ownership and availability. Order multiplies stored prices by quantities and saves snapshots with the delivery and pickup addresses.
2. Payment begins on a separate customer action. Order conditionally sets paymentStarted and calls `POST /internal/payments`. A completed charge moves the order to PAYMENT_COMPLETED. Only then does Order post a ticket to `/internal/restaurant-orders`.
3. Kitchen actions call `PATCH /internal/orders/:id/restaurant-status`. Order validates the transition. Ready food triggers `POST /internal/deliveries/assign`. The kitchen records its own status after the coordinator responds.
4. Delivery selects the first available rider by id. A conditional update and delivery insert share a PostgreSQL transaction. A conflicting claim can fail, even when another rider is free. No automatic dispatch loop runs.
5. Pickup and completion call `PATCH /internal/orders/:id/delivery-status`. Order checks the delivery id and current status. Delivery updates the trip and releases the rider on completion in one local transaction.

The two directions of communication happen on different user actions. For example, Restaurant never calls Order while receiving a new ticket. A rejection calls Order and then Payment. A customer cancellation starts at Order and calls Restaurant to close the ticket before requesting a refund.

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> PAYMENT_FAILED
    PENDING --> CANCELLED: before charge
    PENDING --> PAYMENT_COMPLETED
    PAYMENT_COMPLETED --> REFUND_PENDING: reject or cancel
    REFUND_PENDING --> CANCELLED: refund confirmed
    PAYMENT_COMPLETED --> RESTAURANT_ACCEPTED
    RESTAURANT_ACCEPTED --> PREPARING
    PREPARING --> READY_FOR_PICKUP
    READY_FOR_PICKUP --> RIDER_ASSIGNED
    RIDER_ASSIGNED --> OUT_FOR_DELIVERY
    OUT_FOR_DELIVERY --> DELIVERED
```

## Failure cases

- An explicit failed charge produces PAYMENT_FAILED. A timeout leaves PENDING with paymentStarted set. The service blocks resubmission because a payment might already exist. Check `GET /api/payments/order/:orderId` and container logs before making any manual corrections.
- Refunds use `POST /internal/payments/:id/refund`. Payment changes only COMPLETED records to REFUNDED. Order stays REFUND_PENDING until confirmation. A timeout may leave the payment refunded while the order still needs review.
- When no rider is available the order stays READY_FOR_PICKUP. A user can trigger `POST /api/orders/:id/assign` once a rider is online.
- Each database commits independently. A crash or lost response after one write can leave a paid order without a ticket, a stale kitchen ticket or an assigned delivery missing from Order. A customer cancellation still attempts a refund if kitchen cancellation fails. Review the logs and affected records. There is no background repair or cross-service rollback.
- Order uses a four-second timeout per upstream call. Restaurant and Delivery allow ten seconds for the coordinator. The browser allows fifteen seconds. Polling repeats reads only.
- Database credentials limit each service to its own application database. The internal Docker network is trusted. Anyone with local gateway access can operate all demo roles.

## Study path

Read the Compose file and gateway routes, then compare the four Prisma schemas. Follow order creation into restaurant validation, payment and the kitchen callback. Trace allocation and completion in the delivery module. Finish with the gateway tests and the frontend API client.
