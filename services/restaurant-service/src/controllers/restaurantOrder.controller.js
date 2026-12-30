const RestaurantOrder = require("../models/restaurantOrder.model");
const Restaurant = require("../models/restaurant.model");
const OrderService = require("../services/order.service");

const allowedTransitions = {
    PENDING: ["ACCEPTED", "REJECTED"],
    ACCEPTED: ["PREPARING"],
    PREPARING: ["READY_FOR_PICKUP"],
    REJECTED: [],
    READY_FOR_PICKUP: []
};

function isValidId(id) {
    return Number.isInteger(id) && id > 0 && id <= 2147483647;
}

async function receiveOrder(req, res) {
    try {
        const { order_id, restaurant_id, items } = req.body;

        if (
            typeof order_id !== "string" ||
            !order_id.trim() ||
            order_id.length > 100 ||
            !isValidId(restaurant_id) ||
            !Array.isArray(items) ||
            items.length === 0 ||
            items.some(item =>
                !item ||
                !isValidId(item.menu_item_id) ||
                typeof item.name !== "string" ||
                !Number.isInteger(item.quantity) ||
                item.quantity <= 0 ||
                item.quantity > 100
            )
        ) {
            return res.status(400).json({
                message: "Invalid order details"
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

        const order = await RestaurantOrder.createOrder(req.body);

        if (!order) {
            return res.status(409).json({
                message: "Order already received"
            });
        }

        res.status(201).json(order);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Failed to receive order"
        });
    }
}

async function getRestaurantOrders(req, res) {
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

        const orders = await RestaurantOrder.getOrdersByRestaurant(id);

        res.status(200).json(orders);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Failed to fetch restaurant orders"
        });
    }
}

async function changeOrderStatus(req, res) {

    try {

        const id = Number(req.params.id);

        const { status } = req.body || {};

        if (!isValidId(id) || typeof status !== "string") {

            return res.status(400).json({
                message: "Invalid order ID or status"
            });
        }

        const order = await RestaurantOrder.getOrderById(id);

        if (!order) {

            return res.status(404).json({
                message: "Order not found"
            });
        }

        let updatedOrder = order;


        // Same status is allowed for notification retries

        if (order.status !== status) {

            const allowed =
                allowedTransitions[order.status] || [];

            if (!allowed.includes(status)) {

                return res.status(409).json({
                    message:
                        `Cannot change ${order.status} to ${status}`
                });
            }


            // Synchronize current state before advancing

            if (order.status !== "PENDING") {

                try {

                    await OrderService.notifyOrderStatus(
                        order.order_id,
                        order.status
                    );

                } catch (error) {

                    return res.status(503).json({
                        message:
                            "Previous status synchronization failed"
                    });
                }
            }


            updatedOrder =
                await RestaurantOrder.updateOrderStatus(
                    id,
                    order.status,
                    status
                );

            if (!updatedOrder) {

                return res.status(409).json({
                    message: "Order status has changed"
                });
            }
        }


        // Notify Order Service

        if (updatedOrder.status !== "PENDING") {

            try {

                await OrderService.notifyOrderStatus(
                    updatedOrder.order_id,
                    updatedOrder.status
                );

            } catch (error) {

                console.error(error.message);

                return res.status(503).json({
                    message:
                        "Restaurant status saved, synchronization failed",
                    order: updatedOrder
                });
            }
        }

        res.status(200).json(updatedOrder); 

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Failed to update order status"
        });
    }
}

module.exports = {
    receiveOrder,
    getRestaurantOrders,
    changeOrderStatus
};