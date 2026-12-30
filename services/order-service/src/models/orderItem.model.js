const pool = require("../config/db");

async function createOrderItems(client, orderId, items) {

    const createdItems = [];

    for (const item of items) {

        const result = await client.query(
            `INSERT INTO order_items
            (
                order_id,
                menu_item_id,
                item_name,
                quantity,
                price_in_paise
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *`,

            [
                orderId,
                item.menu_item_id,
                item.name,
                item.quantity,
                item.price_in_paise
            ]
        );

        createdItems.push(result.rows[0]);
    }

    return createdItems;
}


async function getItemsByOrderId(orderId) {

    const result = await pool.query(
        `SELECT * FROM order_items
         WHERE order_id = $1
         ORDER BY id`,
        [orderId]
    );

    return result.rows;
}


module.exports = {
    createOrderItems,
    getItemsByOrderId
};