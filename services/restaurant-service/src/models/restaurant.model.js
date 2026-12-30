const pool = require("../config/db");

async function getAllRestaurants() {

    const result = await pool.query(
        "SELECT * FROM restaurants"
    );

    return result.rows;
}

async function getRestaurantById(rest_id) {

    const res = await pool.query(
        "SELECT * FROM restaurants WHERE id = $1", // parameterized query -> $1 (placeholder for sql queries)
        [rest_id]
    );

    return res.rows[0];
}

async function getRestaurantMenu(id) {

    const res = await pool.query(
        "SELECT * FROM menu_items WHERE restaurant_id = $1",
        [id]
    );

    return res.rows;
}

async function createRestaurant(data) {
    const {
        name,
        description,
        cuisine,
        address,
        latitude,
        longitude
    } = data;

    const result = await pool.query(
        `INSERT INTO restaurants
        (name, description, cuisine, address, latitude, longitude)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *`,
        [name, description, cuisine, address, latitude, longitude]
    );

    return result.rows[0];
}

async function updateRestaurantStatus(id, isOpen) {
    const result = await pool.query(
        `UPDATE restaurants
         SET is_open = $1
         WHERE id = $2
         RETURNING *`,
        [isOpen, id]
    );

    return result.rows[0];
}

module.exports = {
    getAllRestaurants,
    getRestaurantById,
    createRestaurant,
    updateRestaurantStatus
};