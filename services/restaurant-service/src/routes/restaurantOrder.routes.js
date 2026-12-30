const express = require("express");

const RestaurantOrder = require(
    "../controllers/restaurantOrder.controller"
);

const router = express.Router();

router.patch("/:id/status", RestaurantOrder.changeOrderStatus);

module.exports = router;