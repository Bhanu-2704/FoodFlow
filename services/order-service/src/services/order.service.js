const { randomUUID } = require("crypto");

const pool = require("../config/db");

const Order = require("../models/order.model");
const OrderItem = require("../models/orderItem.model");
const PaymentService = require("./payment.service");

const RestaurantService = require("./restaurant.service");

const AppError = require("../utils/AppError");

const {
    ORDER_STATUS,
    canTransition
} = require("../utils/orderStatus");


function isValidId(id) {

    return Number.isInteger(id) &&
        id > 0 &&
        id <= 2147483647;
}


function isValidUUID(id) {

    return typeof id === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}


function validateOrderData(data) {

    if (!data || typeof data !== "object") {
        throw new AppError("Invalid request body", 400);
    }

    const {
        customer_id,
        restaurant_id,
        delivery_address,
        items
    } = data;

    if (
        typeof customer_id !== "string" ||
        !customer_id.trim() ||
        customer_id.length > 100
    ) {
        throw new AppError("Invalid customer ID", 400);
    }

    if (!isValidId(restaurant_id)) {
        throw new AppError("Invalid restaurant ID", 400);
    }

    if (
        typeof delivery_address !== "string" ||
        !delivery_address.trim() ||
        delivery_address.length > 1000
    ) {
        throw new AppError("Invalid delivery address", 400);
    }

    if (
        !Array.isArray(items) ||
        items.length === 0 ||
        items.length > 100
    ) {
        throw new AppError("Invalid order items", 400);
    }

    for (const item of items) {

        if (
            !item ||
            !isValidId(item.menu_item_id) ||
            !Number.isInteger(item.quantity) ||
            item.quantity <= 0 ||
            item.quantity > 100
        ) {
            throw new AppError(
                "Invalid menu item or quantity",
                400
            );
        }
    }

    const itemIds = items.map(item => item.menu_item_id);

    if (new Set(itemIds).size !== itemIds.length) {

        throw new AppError("Duplicate menu items", 400);
    }
}


async function placeOrder(data) {

    // 1. Validate customer request

    validateOrderData(data);


    // 2. Get verified menu prices from Restaurant Service

    const validatedMenu = await RestaurantService.validateMenu(
        data.restaurant_id,
        data.items.map(item => ({
            menu_item_id: item.menu_item_id,
            quantity: item.quantity
        }))
    );


    // 3. Validate the upstream response

    if (
        !validatedMenu ||
        validatedMenu.restaurant_id !== data.restaurant_id ||
        !Array.isArray(validatedMenu.items) ||
        validatedMenu.items.length !== data.items.length
    ) {
        throw new AppError(
            "Invalid response from Restaurant Service",
            502
        );
    }

    const requestedItems = new Map(
        data.items.map(item => [
            item.menu_item_id,
            item.quantity
        ])
    );

    let calculatedTotal = 0;

    for (const item of validatedMenu.items) {

        if (
            !item ||
            !requestedItems.has(item.menu_item_id) ||
            requestedItems.get(item.menu_item_id) !== item.quantity ||
            typeof item.name !== "string" ||
            !item.name.trim() ||
            item.name.length > 100 ||
            !isValidId(item.price_in_paise)
        ) {
            throw new AppError(
                "Invalid verified menu item",
                502
            );
        }

        calculatedTotal += item.price_in_paise * item.quantity;

        requestedItems.delete(item.menu_item_id);
    }

    if (
        requestedItems.size !== 0 ||
        !isValidId(calculatedTotal) ||
        calculatedTotal !== validatedMenu.total_amount_in_paise
    ) {
        throw new AppError(
            "Invalid order total from Restaurant Service",
            502
        );
    }


    // 4. Generate unique order ID

    const orderId = randomUUID();


    // 5. Obtain a dedicated database connection

    const client = await pool.connect();

    try {

        // 6. Start transaction

        await client.query("BEGIN");


        // 7. Insert order

        const order = await Order.createOrder(
            client,
            {
                id: orderId,
                customer_id: data.customer_id.trim(),
                restaurant_id: data.restaurant_id,
                delivery_address: data.delivery_address.trim(),
                total_amount_in_paise: calculatedTotal
            }
        );


        // 8. Insert order items

        const orderItems = await OrderItem.createOrderItems(
            client,
            orderId,
            validatedMenu.items
        );


        // 9. Commit transaction

        await client.query("COMMIT");


        // 10. Return complete order

        return {
            ...order,
            items: orderItems
        };

    } catch (error) {

        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            console.error("Rollback failed:", rollbackError);
        }

        throw error;

    } finally {

        client.release();
    }
}


async function getAllOrders() {

    return await Order.getAllOrders();
}


async function getOrderDetails(id) {

    if (!isValidUUID(id)) {
        throw new AppError("Invalid order ID", 400);
    }

    const order = await Order.getOrderById(id);

    if (!order) {
        throw new AppError("Order not found", 404);
    }

    const items = await OrderItem.getItemsByOrderId(id);

    return {
        ...order,
        items
    };
}


async function getCustomerOrders(customerId) {

    if (
        typeof customerId !== "string" ||
        !customerId.trim() ||
        customerId.length > 100
    ) {
        throw new AppError("Invalid customer ID", 400);
    }

    return await Order.getOrdersByCustomer(customerId);
}


async function cancelOrder(id) {

    if (!isValidUUID(id)) {
        throw new AppError("Invalid order ID", 400);
    }

    const order = await Order.getOrderById(id);

    if (!order) {
        throw new AppError("Order not found", 404);
    }

    if (order.status === ORDER_STATUS.CANCELLED) {
        return order;
    }

    if (
        order.status !== ORDER_STATUS.PENDING ||
        !canTransition(
            order.status,
            ORDER_STATUS.CANCELLED
        )
    ) {
        throw new AppError(
            "Only unpaid pending orders can be cancelled",
            409
        );
    }

    const updatedOrder = await Order.updateOrderStatus(
        id,
        order.status,
        ORDER_STATUS.CANCELLED
    );

    if (!updatedOrder) {

        throw new AppError(
            "Order status has already changed",
            409
        );
    }

    return updatedOrder;
}

async function payOrder(id, data) {

    if (!isValidUUID(id)) {
        throw new AppError("Invalid order ID", 400);
    }

    const {
        payment_method,
        simulate_failure = false
    } = data || {};

    if (
        !["UPI", "CARD", "NET_BANKING"]
            .includes(payment_method) ||
        typeof simulate_failure !== "boolean"
    ) {
        throw new AppError("Invalid payment details", 400);
    }

    let order = await Order.getOrderById(id);

    if (!order) {
        throw new AppError("Order not found", 404);
    }

    if (
        order.status === ORDER_STATUS.PAYMENT_COMPLETED
    ) {
        return order;
    }


    // Claim the pending order

    if (order.status === ORDER_STATUS.PENDING) {

        const claimedOrder = await Order.beginPayment(
            id,
            payment_method,
            simulate_failure
        );

        order = claimedOrder ||
            await Order.getOrderById(id);
    }


    if (
        order.status === ORDER_STATUS.PAYMENT_COMPLETED
    ) {
        return order;
    }

    if (
        order.status !== ORDER_STATUS.PAYMENT_PENDING
    ) {
        throw new AppError(
            "Order is not eligible for payment",
            409
        );
    }


    // Repeated requests must use the original parameters

    if (
        order.payment_method !== payment_method ||
        order.simulate_payment_failure !== simulate_failure
    ) {
        throw new AppError(
            "Conflicting payment request",
            409
        );
    }


    // Payment amount comes from the order database

    const payment = await PaymentService.processPayment({
        order_id: order.id,
        amount_in_paise: order.total_amount_in_paise,
        payment_method: order.payment_method,
        simulate_failure: order.simulate_payment_failure
    });


    if (
        !payment ||
        !isValidUUID(payment.id) ||
        payment.order_id !== order.id ||
        payment.amount_in_paise !==
            order.total_amount_in_paise ||
        payment.payment_method !== order.payment_method ||
        !["COMPLETED", "FAILED"].includes(payment.status)
    ) {
        throw new AppError(
            "Invalid payment response",
            502
        );
    }


    const newStatus =
        payment.status === "COMPLETED"
            ? ORDER_STATUS.PAYMENT_COMPLETED
            : ORDER_STATUS.PAYMENT_FAILED;


    const updatedOrder = await Order.savePaymentResult(
        id,
        payment.id,
        newStatus
    );


    if (!updatedOrder) {

        const latestOrder = await Order.getOrderById(id);

        if (
            latestOrder.payment_id === payment.id &&
            latestOrder.status === newStatus
        ) {
            return latestOrder;
        }

        throw new AppError(
            "Order status has changed",
            409
        );
    }

    if (
        updatedOrder.status === ORDER_STATUS.PAYMENT_COMPLETED
    ) {
        await forwardPaidOrder(updatedOrder);
    }
    
    return updatedOrder;
}

async function forwardPaidOrder(order) {

    const items = await OrderItem.getItemsByOrderId(
        order.id
    );

    return RestaurantService.sendOrderToRestaurant({
        order_id: order.id,

        restaurant_id: order.restaurant_id,

        items: items.map(item => ({
            menu_item_id: item.menu_item_id,
            name: item.item_name,
            quantity: item.quantity
        }))
    });
}

async function handleRestaurantStatus(id, status) {

    if (!isValidUUID(id)) {
        throw new AppError("Invalid order ID", 400);
    }

    let order = await Order.getOrderById(id);

    if (!order) {
        throw new AppError("Order not found", 404);
    }


    // Restaurant rejected the order

    if (status === "REJECTED") {

        if (order.status === ORDER_STATUS.CANCELLED) {
            return order;
        }

        if (
            order.status === ORDER_STATUS.PAYMENT_COMPLETED
        ) {

            const updated = await Order.updateOrderStatus(
                id,
                ORDER_STATUS.PAYMENT_COMPLETED,
                ORDER_STATUS.REFUND_PENDING
            );

            order = updated ||
                await Order.getOrderById(id);
        }

        if (
            order.status === ORDER_STATUS.CANCELLED
        ) {
            return order;
        }

        if (
            order.status !== ORDER_STATUS.REFUND_PENDING ||
            !order.payment_id
        ) {
            throw new AppError(
                "Order cannot be refunded",
                409
            );
        }


        // Refund through Payment Service

        const refund = await PaymentService.refundPayment(
            order.payment_id
        );

        if (
            !refund ||
            refund.id !== order.payment_id ||
            refund.order_id !== order.id ||
            refund.amount_in_paise !==
                order.total_amount_in_paise ||
            refund.status !== "REFUNDED"
        ) {
            throw new AppError(
                "Refund not completed",
                502
            );
        }


        // Cancel only after refund succeeds

        const cancelled = await Order.updateOrderStatus(
            id,
            ORDER_STATUS.REFUND_PENDING,
            ORDER_STATUS.CANCELLED
        );

        if (cancelled) {
            return cancelled;
        }

        const latest = await Order.getOrderById(id);

        if (latest.status === ORDER_STATUS.CANCELLED) {
            return latest;
        }

        throw new AppError(
            "Order status has changed",
            409
        );
    }


    // Handle normal restaurant updates

    const statusMapping = {
        ACCEPTED: ORDER_STATUS.RESTAURANT_ACCEPTED,
        PREPARING: ORDER_STATUS.PREPARING,
        READY_FOR_PICKUP: ORDER_STATUS.READY_FOR_PICKUP
    };

    if (
        !Object.prototype.hasOwnProperty.call(
            statusMapping,
            status
        )
    ) {
        throw new AppError(
            "Invalid restaurant status",
            400
        );
    }

    const newStatus = statusMapping[status];

    if (order.status === newStatus) {
        return order;
    }

    if (!canTransition(order.status, newStatus)) {

        throw new AppError(
            "Invalid order status transition",
            409
        );
    }

    const updated = await Order.updateOrderStatus(
        id,
        order.status,
        newStatus
    );

    if (!updated) {

        const latest = await Order.getOrderById(id);

        if (latest.status === newStatus) {
            return latest;
        }

        throw new AppError(
            "Order status has changed",
            409
        );
    }

    return updated;
}


module.exports = {
    placeOrder,
    getAllOrders,
    getOrderDetails,
    getCustomerOrders,
    cancelOrder,
    payOrder,
    forwardPaidOrder,
    handleRestaurantStatus
};