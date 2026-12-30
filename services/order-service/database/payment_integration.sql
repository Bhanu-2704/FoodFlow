BEGIN;

ALTER TABLE orders
DROP CONSTRAINT IF EXISTS orders_status_check;

ALTER TABLE orders
ADD CONSTRAINT orders_status_check
CHECK (
    status IN (
        'PENDING',
        'PAYMENT_PENDING',
        'PAYMENT_COMPLETED',
        'PAYMENT_FAILED',
        'RESTAURANT_ACCEPTED',
        'PREPARING',
        'READY_FOR_PICKUP',
        'RIDER_ASSIGNED',
        'OUT_FOR_DELIVERY',
        'DELIVERED',
        'REFUND_PENDING',
        'CANCELLED'
    )
);

ALTER TABLE orders
ADD COLUMN IF NOT EXISTS payment_method VARCHAR(20);

ALTER TABLE orders
ADD COLUMN IF NOT EXISTS simulate_payment_failure
BOOLEAN NOT NULL DEFAULT FALSE;

COMMIT;