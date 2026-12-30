const axios = require("axios");

const AppError = require("../utils/AppError");

const paymentClient = axios.create({

    baseURL: process.env.PAYMENT_SERVICE_URL,

    timeout: 5000,

    headers: {
        "Content-Type": "application/json"
    }
});


async function request(method, url, data) {

    try {

        const response = await paymentClient.request({
            method,
            url,
            data
        });

        return response.data;

    } catch (error) {

        if (
            error.code === "ECONNABORTED" ||
            error.code === "ETIMEDOUT"
        ) {
            throw new AppError(
                "Payment Service request timed out",
                504
            );
        }

        if (error.response) {

            const status = error.response.status;

            if ([400, 404, 409].includes(status)) {

                throw new AppError(
                    error.response.data?.message ||
                    "Payment request failed",
                    status
                );
            }

            throw new AppError(
                "Payment Service returned an error",
                502
            );
        }

        if (error.request) {

            throw new AppError(
                "Payment Service unavailable",
                503
            );
        }

        throw error;
    }
}


async function processPayment(data) {

    return request(
        "POST",
        "/internal/payments",
        data
    );
}


async function getPaymentByOrderId(orderId) {

    return request(
        "GET",
        `/payments/order/${orderId}`
    );
}


async function refundPayment(paymentId) {

    return request(
        "POST",
        `/internal/payments/${paymentId}/refund`
    );
}


module.exports = {
    processPayment,
    getPaymentByOrderId,
    refundPayment
};