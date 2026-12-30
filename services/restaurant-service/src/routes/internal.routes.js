const express = require("express");

const Menu = require("../controllers/menu.controller");

const RestaurantOrder = require(
    "../controllers/restaurantOrder.controller"
);

const router = express.Router();

router.post("/menu/validate", Menu.validateMenu);

router.post("/restaurant-orders", RestaurantOrder.receiveOrder);

module.exports = router;