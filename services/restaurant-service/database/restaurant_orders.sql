CREATE TABLE IF NOT EXISTS restaurant_orders (
    id SERIAL PRIMARY KEY,

    order_id VARCHAR(100) NOT NULL UNIQUE,

    restaurant_id INTEGER NOT NULL
        REFERENCES restaurants(id),

    items JSONB NOT NULL,

    status VARCHAR(30) NOT NULL DEFAULT 'PENDING'
        CHECK (
            status IN (
                'PENDING',
                'ACCEPTED',
                'REJECTED',
                'PREPARING',
                'READY_FOR_PICKUP'
            )
        ),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_restaurant_orders
ON restaurant_orders(restaurant_id);