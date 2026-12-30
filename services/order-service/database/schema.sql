CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY,

    customer_id VARCHAR(100) NOT NULL,

    restaurant_id INTEGER NOT NULL
        CHECK (restaurant_id > 0),

    total_amount_in_paise INTEGER NOT NULL
        CHECK (total_amount_in_paise > 0),

    delivery_address TEXT NOT NULL,

    status VARCHAR(30) NOT NULL DEFAULT 'PENDING'
        CHECK (
            status IN (
                'PENDING',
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
        ),

    payment_id VARCHAR(100),

    delivery_id VARCHAR(100),

    created_at TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,

    order_id UUID NOT NULL
        REFERENCES orders(id)
        ON DELETE CASCADE,

    menu_item_id INTEGER NOT NULL
        CHECK (menu_item_id > 0),

    item_name VARCHAR(100) NOT NULL,

    quantity INTEGER NOT NULL
        CHECK (quantity BETWEEN 1 AND 100),

    price_in_paise INTEGER NOT NULL
        CHECK (price_in_paise > 0),

    UNIQUE (order_id, menu_item_id)
);


CREATE INDEX IF NOT EXISTS idx_orders_customer
ON orders(customer_id);

CREATE INDEX IF NOT EXISTS idx_orders_restaurant
ON orders(restaurant_id);

CREATE INDEX IF NOT EXISTS idx_orders_status
ON orders(status);

CREATE INDEX IF NOT EXISTS idx_order_items_order
ON order_items(order_id);