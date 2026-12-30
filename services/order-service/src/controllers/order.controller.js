const OrderService = require("../services/order.service");


async function placeOrder(req, res, next) {

    try {

        const order = await OrderService.placeOrder(req.body);

        res.status(201).json(order);

    } catch (error) {

        next(error);
    }
}


async function getOrders(req, res, next) {

    try {

        const orders = await OrderService.getAllOrders();

        res.status(200).json(orders);

    } catch (error) {

        next(error);
    }
}


async function getOrder(req, res, next) {

    try {

        const order = await OrderService.getOrderDetails(
            req.params.id
        );

        res.status(200).json(order);

    } catch (error) {

        next(error);
    }
}


async function getCustomerOrders(req, res, next) {

    try {

        const orders = await OrderService.getCustomerOrders(
            req.params.customerId
        );

        res.status(200).json(orders);

    } catch (error) {

        next(error);
    }
}


async function cancelOrder(req, res, next) {

    try {

        const order = await OrderService.cancelOrder(
            req.params.id
        );

        res.status(200).json(order);

    } catch (error) {

        next(error);
    }
}

async function payOrder(req, res, next) {

    try {

        const order = await OrderService.payOrder(
            req.params.id,
            req.body
        );

        res.status(200).json(order);

    } catch (error) {

        next(error);
    }
}

async function updateRestaurantStatus(req, res, next) {

    try {

        const order =
            await OrderService.handleRestaurantStatus(
                req.params.id,
                req.body?.status
            );

        res.status(200).json(order);

    } catch (error) {

        next(error);
    }
}

module.exports = {
    placeOrder,
    getOrders,
    getOrder,
    getCustomerOrders,
    cancelOrder,
    payOrder,
    updateRestaurantStatus
};