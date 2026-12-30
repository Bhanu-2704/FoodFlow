const pool = require("../config/db");


async function createPayment(client, data) {

    const {
        id,
        order_id,
        amount_in_paise,
        payment_method
    } = data;

    const result = await client.query(
        `INSERT INTO payments
        (
            id,
            order_id,
            amount_in_paise,
            payment_method
        )
        VALUES ($1, $2, $3, $4)

        ON CONFLICT (order_id) DO NOTHING

        RETURNING *`,

        [
            id,
            order_id,
            amount_in_paise,
            payment_method
        ]
    );

    return result.rows[0];
}


async function getPaymentById(id) {

    const result = await pool.query(
        `SELECT * FROM payments
         WHERE id = $1`,
        [id]
    );

    return result.rows[0];
}


async function getPaymentByOrderId(orderId, client = pool) {

    const result = await client.query(
        `SELECT * FROM payments
         WHERE order_id = $1`,
        [orderId]
    );

    return result.rows[0];
}


async function completePayment(client, id, transactionId) {

    const result = await client.query(
        `UPDATE payments

         SET status = 'COMPLETED',
             transaction_id = $1,
             updated_at = CURRENT_TIMESTAMP

         WHERE id = $2
         AND status = 'PENDING'

         RETURNING *`,

        [transactionId, id]
    );

    return result.rows[0];
}


async function failPayment(client, id) {

    const result = await client.query(
        `UPDATE payments

         SET status = 'FAILED',
             updated_at = CURRENT_TIMESTAMP

         WHERE id = $1
         AND status = 'PENDING'

         RETURNING *`,

        [id]
    );

    return result.rows[0];
}


async function refundPayment(id) {

    const result = await pool.query(
        `UPDATE payments

         SET status = 'REFUNDED',
             refunded_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP

         WHERE id = $1
         AND status = 'COMPLETED'

         RETURNING *`,

        [id]
    );

    return result.rows[0];
}


module.exports = {
    createPayment,
    getPaymentById,
    getPaymentByOrderId,
    completePayment,
    failPayment,
    refundPayment
};