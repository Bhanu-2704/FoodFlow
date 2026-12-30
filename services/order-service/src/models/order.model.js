const pool = require("../config/db");

async function createOrder(client, data) {

    const {
        id,
        customer_id,
        restaurant_id,
        total_amount_in_paise,
        delivery_address
    } = data;

    const result = await client.query(
        `INSERT INTO orders
        (
            id,
            customer_id,
            restaurant_id,
            total_amount_in_paise,
            delivery_address
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *`,

        [
            id,
            customer_id,
            restaurant_id,
            total_amount_in_paise,
            delivery_address
        ]
    );

    return result.rows[0];
}


async function getAllOrders() {

    const result = await pool.query(
        `SELECT * FROM orders
         ORDER BY created_at DESC`
    );

    return result.rows;
}


async function getOrderById(id) {

    const result = await pool.query(
        `SELECT * FROM orders
         WHERE id = $1`,
        [id]
    );

    return result.rows[0];
}


async function getOrdersByCustomer(customerId) {

    const result = await pool.query(
        `SELECT * FROM orders
         WHERE customer_id = $1
         ORDER BY created_at DESC`,
        [customerId]
    );

    return result.rows;
}


async function updateOrderStatus(id, oldStatus, newStatus) {

    const result = await pool.query(
        `UPDATE orders
         SET status = $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2
         AND status = $3
         RETURNING *`,

        [newStatus, id, oldStatus]
    );

    return result.rows[0];
}

async function beginPayment(
    id,
    paymentMethod,
    simulateFailure
) {

    const result = await pool.query(
        `UPDATE orders

         SET status = 'PAYMENT_PENDING',
             payment_method = $1,
             simulate_payment_failure = $2,
             updated_at = CURRENT_TIMESTAMP

         WHERE id = $3
         AND status = 'PENDING'

         RETURNING *`,

        [paymentMethod, simulateFailure, id]
    );

    return result.rows[0];
}


async function savePaymentResult(
    id,
    paymentId,
    newStatus
) {

    const result = await pool.query(
        `UPDATE orders

         SET payment_id = $1,
             status = $2,
             updated_at = CURRENT_TIMESTAMP

         WHERE id = $3
         AND status = 'PAYMENT_PENDING'

         RETURNING *`,

        [paymentId, newStatus, id]
    );

    return result.rows[0];
}


module.exports = {
    createOrder,
    getAllOrders,
    getOrderById,
    getOrdersByCustomer,
    updateOrderStatus,
    beginPayment,
    savePaymentResult
};