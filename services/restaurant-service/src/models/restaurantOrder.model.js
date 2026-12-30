const pool = require("../config/db");

async function createOrder(data) {
    const { order_id, restaurant_id, items } = data;

    const result = await pool.query(
        `INSERT INTO restaurant_orders
         (order_id, restaurant_id, items)
         VALUES ($1, $2, $3)
         ON CONFLICT (order_id) DO NOTHING
         RETURNING *`,
        [order_id, restaurant_id, JSON.stringify(items)]
    );

    return result.rows[0];
}

async function getOrdersByRestaurant(restaurantId) {
    const result = await pool.query(
        `SELECT * FROM restaurant_orders
         WHERE restaurant_id = $1
         ORDER BY created_at DESC`,
        [restaurantId]
    );

    return result.rows;
}

async function getOrderById(id) {
    const result = await pool.query(
        "SELECT * FROM restaurant_orders WHERE id = $1",
        [id]
    );

    return result.rows[0];
}

async function updateOrderStatus(id, oldStatus, newStatus) {
    const result = await pool.query(
        `UPDATE restaurant_orders
         SET status = $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 AND status = $3
         RETURNING *`,
        [newStatus, id, oldStatus]
    );

    return result.rows[0];
}

module.exports = {
    createOrder,
    getOrdersByRestaurant,
    getOrderById,
    updateOrderStatus
};