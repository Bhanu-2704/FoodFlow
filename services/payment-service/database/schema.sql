CREATE TABLE IF NOT EXISTS payments (

    id UUID PRIMARY KEY,

    order_id UUID NOT NULL UNIQUE,

    amount_in_paise INTEGER NOT NULL
        CHECK (amount_in_paise > 0),

    status VARCHAR(20) NOT NULL
        DEFAULT 'PENDING'
        CHECK (
            status IN (
                'PENDING',
                'COMPLETED',
                'FAILED',
                'REFUNDED'
            )
        ),

    payment_method VARCHAR(20) NOT NULL
        CHECK (
            payment_method IN (
                'UPI',
                'CARD',
                'NET_BANKING'
            )
        ),

    transaction_id VARCHAR(100) UNIQUE,

    created_at TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    refunded_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_payments_status
ON payments(status);