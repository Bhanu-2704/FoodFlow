const axios = require("axios");
const AppError = require("../utils/AppError");

const restaurantClient = axios.create({

    baseURL: process.env.RESTAURANT_SERVICE_URL,

    timeout: 5000,

    headers: {
        "Content-Type": "application/json"
    }
});


async function validateMenu(restaurantId, items) {

    try {

        const response = await restaurantClient.post(
            "/internal/menu/validate",
            {
                restaurant_id: restaurantId,
                items: items
            }
        );

        return response.data;

    } catch (error) {

        if (
            error.code === "ECONNABORTED" ||
            error.code === "ETIMEDOUT"
        ) {
            throw new AppError(
                "Restaurant Service request timed out",
                504
            );
        }

        if (error.response) {

            const status = error.response.status;

            if ([400, 404, 409].includes(status)) {

                throw new AppError(
                    error.response.data?.message ||
                    "Menu validation failed",
                    status
                );
            }

            throw new AppError(
                "Restaurant Service returned an unexpected error",
                502
            );
        }

        if (error.request) {

            throw new AppError(
                "Restaurant Service is unavailable",
                503
            );
        }

        throw error;
    }
}

async function sendOrderToRestaurant(data) {

    try {

        const response = await restaurantClient.post(
            "/internal/restaurant-orders",
            data
        );

        return response.data;

    } catch (error) {

        if (
            error.response?.status === 409 &&
            error.response?.data?.message ===
                "Order already received"
        ) {

            // Confirm that the existing order matches.

            const response = await restaurantClient.get(
                `/restaurants/${data.restaurant_id}/orders`
            );

            const existingOrder = response.data.find(
                order => order.order_id === data.order_id
            );

            if (existingOrder) {
                return existingOrder;
            }
        }

        if (
            error.code === "ECONNABORTED" ||
            error.code === "ETIMEDOUT"
        ) {
            throw new AppError(
                "Restaurant request timed out",
                504
            );
        }

        throw new AppError(
            "Unable to forward order to restaurant",
            503
        );
    }
}


module.exports = {
    validateMenu,
    sendOrderToRestaurant
};