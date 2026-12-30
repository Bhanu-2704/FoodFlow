const Menu = require("../models/menu.model");
const Restaurant = require("../models/restaurant.model");

function isValidId(id) {
    return Number.isInteger(id) && id > 0 && id <= 2147483647;
}

function isValidPrice(price) {
    return Number.isInteger(price) &&
        price > 0 &&
        price <= 2147483647;
}

async function getMenu(req, res) {
    try {
        const id = Number(req.params.id);

        if (!isValidId(id)) {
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

        const menu = await Menu.getMenuByRestaurant(id);

        res.status(200).json({ restaurant, menu });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Failed to fetch menu"
        });
    }
}

async function addMenuItem(req, res) {
    try {
        const restaurantId = Number(req.params.id);
        const { name, price_in_paise } = req.body;

        if (
            !isValidId(restaurantId) ||
            typeof name !== "string" ||
            !name.trim() ||
            name.length > 100 ||
            !isValidPrice(price_in_paise)
        ) {
            return res.status(400).json({
                message: "Invalid restaurant, item name or price"
            });
        }

        const restaurant = await Restaurant.getRestaurantById(
            restaurantId
        );

        if (!restaurant) {
            return res.status(404).json({
                message: "Restaurant not found"
            });
        }

        const item = await Menu.createMenuItem(
            restaurantId,
            req.body
        );

        res.status(201).json(item);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Failed to add menu item"
        });
    }
}

async function editMenuItem(req, res) {
    try {
        const id = Number(req.params.id);
        const { name, price_in_paise } = req.body;

        if (
            !isValidId(id) ||
            (name !== undefined &&
                (typeof name !== "string" ||
                 !name.trim() ||
                 name.length > 100)) ||
            (price_in_paise !== undefined &&
                !isValidPrice(price_in_paise))
        ) {
            return res.status(400).json({
                message: "Invalid menu item details"
            });
        }

        const item = await Menu.updateMenuItem(id, req.body);

        if (!item) {
            return res.status(404).json({
                message: "Menu item not found"
            });
        }

        res.status(200).json(item);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Failed to update menu item"
        });
    }
}

async function changeAvailability(req, res) {
    try {
        const id = Number(req.params.id);
        const { is_available } = req.body;

        if (
            !isValidId(id) ||
            typeof is_available !== "boolean"
        ) {
            return res.status(400).json({
                message: "Invalid item ID or availability"
            });
        }

        const item = await Menu.updateAvailability(
            id,
            is_available
        );

        if (!item) {
            return res.status(404).json({
                message: "Menu item not found"
            });
        }

        res.status(200).json(item);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Failed to update availability"
        });
    }
}

async function validateMenu(req, res) {
    try {
        const { restaurant_id, items } = req.body;

        if (
            !isValidId(restaurant_id) ||
            !Array.isArray(items) ||
            items.length === 0 ||
            items.length > 100
        ) {
            return res.status(400).json({
                message: "Invalid restaurant or items"
            });
        }

        const restaurant = await Restaurant.getRestaurantById(
            restaurant_id
        );

        if (!restaurant) {
            return res.status(404).json({
                message: "Restaurant not found"
            });
        }

        if (!restaurant.is_open) {
            return res.status(409).json({
                message: "Restaurant is currently closed"
            });
        }

        for (const item of items) {
            if (
                !item ||
                !isValidId(item.menu_item_id) ||
                !Number.isInteger(item.quantity) ||
                item.quantity <= 0 ||
                item.quantity > 100
            ) {
                return res.status(400).json({
                    message: "Invalid menu item or quantity"
                });
            }
        }

        const itemIds = items.map(item => item.menu_item_id);

        if (new Set(itemIds).size !== itemIds.length) {
            return res.status(400).json({
                message: "Duplicate menu items"
            });
        }

        const menuItems = await Menu.getMenuItemsByIds(
            restaurant_id,
            itemIds
        );

        const validatedItems = [];
        let total = 0;

        for (const item of items) {
            const menuItem = menuItems.find(
                m => m.id === item.menu_item_id
            );

            if (!menuItem || !menuItem.is_available) {
                return res.status(409).json({
                    message: `Item ${item.menu_item_id} is unavailable`
                });
            }

            const subtotal =
                menuItem.price_in_paise * item.quantity;

            total += subtotal;

            validatedItems.push({
                menu_item_id: menuItem.id,
                name: menuItem.name,
                quantity: item.quantity,
                price_in_paise: menuItem.price_in_paise,
                subtotal_in_paise: subtotal
            });
        }

        if (total > 2147483647) {
            return res.status(400).json({
                message: "Order amount exceeds supported limit"
            });
        }

        res.status(200).json({
            restaurant_id,
            items: validatedItems,
            total_amount_in_paise: total
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Menu validation failed"
        });
    }
}

module.exports = {
    getMenu,
    addMenuItem,
    editMenuItem,
    changeAvailability,
    validateMenu
};