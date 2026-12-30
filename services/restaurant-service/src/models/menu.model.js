const pool = require("../config/db");

async function getMenuByRestaurant(id) {
    const result = await pool.query(
        `SELECT * FROM menu_items
         WHERE restaurant_id = $1
         ORDER BY id`,
        [id]
    );

    return result.rows;
}

async function createMenuItem(restaurantId, data) {
    const {
        name,
        description,
        price_in_paise,
        category
    } = data;

    const result = await pool.query(
        `INSERT INTO menu_items
         (restaurant_id, name, description, price_in_paise, category)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [
            restaurantId,
            name,
            description,
            price_in_paise,
            category
        ]
    );

    return result.rows[0];
}

async function updateMenuItem(id, data) {
    const {
        name,
        description,
        price_in_paise,
        category
    } = data;

    const result = await pool.query(
        `UPDATE menu_items
         SET name = COALESCE($1, name),
             description = COALESCE($2, description),
             price_in_paise = COALESCE($3, price_in_paise),
             category = COALESCE($4, category)
         WHERE id = $5
         RETURNING *`,
        [name, description, price_in_paise, category, id]
    );

    return result.rows[0];
}

async function updateAvailability(id, isAvailable) {
    const result = await pool.query(
        `UPDATE menu_items
         SET is_available = $1
         WHERE id = $2
         RETURNING *`,
        [isAvailable, id]
    );

    return result.rows[0];
}

async function getMenuItemsByIds(restaurantId, itemIds) {
    const result = await pool.query(
        `SELECT * FROM menu_items
         WHERE restaurant_id = $1
         AND id = ANY($2::int[])`,
        [restaurantId, itemIds]
    );

    return result.rows;
}

module.exports = {
    getMenuByRestaurant,
    createMenuItem,
    updateMenuItem,
    updateAvailability,
    getMenuItemsByIds
};