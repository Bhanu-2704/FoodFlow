const { randomUUID } = require("crypto");

const pool = require("../config/db");

const Payment = require("../models/payment.model");

const AppError = require("../utils/AppError");

const {
    PAYMENT_STATUS,
    canTransition
} = require("../utils/paymentStatus");


function isValidUUID(id) {

    return typeof id === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}


async function processPayment(data) {

    if (!data || typeof data !== "object") {
        throw new AppError("Invalid request body", 400);
    }

    const {
        order_id,
        amount_in_paise,
        payment_method,
        simulate_failure = false
    } = data;


    // 1. Validate payment request

    if (!isValidUUID(order_id)) {
        throw new AppError("Invalid order ID", 400);
    }

    if (
        !Number.isInteger(amount_in_paise) ||
        amount_in_paise <= 0 ||
        amount_in_paise > 2147483647
    ) {
        throw new AppError("Invalid payment amount", 400);
    }

    if (
        !["UPI", "CARD", "NET_BANKING"]
            .includes(payment_method)
    ) {
        throw new AppError("Invalid payment method", 400);
    }

    if (typeof simulate_failure !== "boolean") {
        throw new AppError("Invalid simulation flag", 400);
    }


    // 2. Start transaction

    const client = await pool.connect();

    try {

        await client.query("BEGIN");


        // 3. Attempt to create payment

        const payment = await Payment.createPayment(
            client,
            {
                id: randomUUID(),
                order_id,
                amount_in_paise,
                payment_method
            }
        );


        // 4. Handle duplicate requests

        if (!payment) {

            const existingPayment =
                await Payment.getPaymentByOrderId(
                    order_id,
                    client
                );

            if (
                !existingPayment ||
                existingPayment.amount_in_paise !==
                    amount_in_paise ||
                existingPayment.payment_method !==
                    payment_method
            ) {
                throw new AppError(
                    "Conflicting payment request",
                    409
                );
            }

            await client.query("COMMIT");

            return {
                payment: existingPayment,
                reused: true
            };
        }


        // 5. Simulate payment processing

        let processedPayment;

        if (simulate_failure) {

            processedPayment = await Payment.failPayment(
                client,
                payment.id
            );

        } else {

            const transactionId = `TXN-${randomUUID()}`;

            processedPayment =
                await Payment.completePayment(
                    client,
                    payment.id,
                    transactionId
                );
        }

        if (!processedPayment) {
            throw new Error("Payment status update failed");
        }


        // 6. Commit transaction

        await client.query("COMMIT");

        return {
            payment: processedPayment,
            reused: false
        };

    } catch (error) {

        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            console.error(rollbackError);
        }

        throw error;

    } finally {

        client.release();
    }
}


async function getPayment(id) {

    if (!isValidUUID(id)) {
        throw new AppError("Invalid payment ID", 400);
    }

    const payment = await Payment.getPaymentById(id);

    if (!payment) {
        throw new AppError("Payment not found", 404);
    }

    return payment;
}


async function getOrderPayment(orderId) {

    if (!isValidUUID(orderId)) {
        throw new AppError("Invalid order ID", 400);
    }

    const payment = await Payment.getPaymentByOrderId(
        orderId
    );

    if (!payment) {
        throw new AppError("Payment not found", 404);
    }

    return payment;
}


async function refundPayment(id) {

    const payment = await getPayment(id);

    if (payment.status === PAYMENT_STATUS.REFUNDED) {
        return payment;
    }

    if (
        !canTransition(
            payment.status,
            PAYMENT_STATUS.REFUNDED
        )
    ) {
        throw new AppError(
            "Payment cannot be refunded",
            409
        );
    }

    const refundedPayment = await Payment.refundPayment(id);

    if (!refundedPayment) {

        const latestPayment = await getPayment(id);

        if (
            latestPayment.status ===
            PAYMENT_STATUS.REFUNDED
        ) {
            return latestPayment;
        }

        throw new AppError(
            "Payment status has changed",
            409
        );
    }

    return refundedPayment;
}


module.exports = {
    processPayment,
    getPayment,
    getOrderPayment,
    refundPayment
};