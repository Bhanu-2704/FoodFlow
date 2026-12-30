const express = require("express");

const OrderController = require(
    "../controllers/order.controller"
);

const router = express.Router();

router.patch(
    "/orders/:id/restaurant-status",
    OrderController.updateRestaurantStatus
);

module.exports = router;