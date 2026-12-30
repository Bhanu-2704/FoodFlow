const Restaurant = require("../models/restaurant.model");

async function getRestaurants(req, res) {
    try {
        const restaurants = await Restaurant.getAllRestaurants();

        res.status(200).json(restaurants);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Failed to fetch restaurants"
        });
    }
}

async function getRestaurant(req, res) {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0 || id > 2147483647) {
            return res.status(400).json({
                message: "Invalid restaurant ID"
            });
        }

        const restaurant = await Restaurant.getRestaurantById(id);

        if (!restaurant) {
            return res.status(404).json({
                message: "Restaurant not found"
            });
        }

        res.status(200).json(restaurant);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Failed to fetch restaurant"
        });
    }
}

async function addRestaurant(req, res) {
    try {
        const { name, address, latitude, longitude } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.length > 100 ||
            typeof address !== "string" ||
            !address.trim()
        ) {
            return res.status(400).json({
                message: "Valid name and address are required"
            });
        }

        if (
            (latitude != null &&
                (!Number.isFinite(latitude) || Math.abs(latitude) > 90)) ||
            (longitude != null &&
                (!Number.isFinite(longitude) || Math.abs(longitude) > 180))
        ) {
            return res.status(400).json({
                message: "Invalid coordinates"
            });
        }

        const restaurant = await Restaurant.createRestaurant(req.body);

        res.status(201).json(restaurant);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Failed to create restaurant"
        });
    }
}

async function changeRestaurantStatus(req, res) {
    try {
        const id = Number(req.params.id);
        const { is_open } = req.body;

        if (
            !Number.isInteger(id) ||
            id <= 0 ||
            id > 2147483647 ||
            typeof is_open !== "boolean"
        ) {
            return res.status(400).json({
                message: "Invalid restaurant ID or status"
            });
        }

        const restaurant = await Restaurant.updateRestaurantStatus(
            id,
            is_open
        );

        if (!restaurant) {
            return res.status(404).json({
                message: "Restaurant not found"
            });
        }

        res.status(200).json(restaurant);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Failed to update restaurant status"
        });
    }
}

module.exports = {
    getRestaurants,
    getRestaurant,
    addRestaurant,
    changeRestaurantStatus
};