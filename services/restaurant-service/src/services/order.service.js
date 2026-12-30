const axios = require("axios");

const orderClient = axios.create({

    baseURL: process.env.ORDER_SERVICE_URL,

    timeout: 5000
});


async function notifyOrderStatus(orderId, status) {

    const response = await orderClient.patch(
        `/internal/orders/${orderId}/restaurant-status`,
        { status }
    );

    return response.data;
}


module.exports = {
    notifyOrderStatus
};