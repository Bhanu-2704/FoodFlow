const express = require("express");

const Restaurant = require("../controllers/restaurant.controller");
const Menu = require("../controllers/menu.controller");
const RestaurantOrder = require("../controllers/restaurantOrder.controller");

const router = express.Router();

router.get("/", Restaurant.getRestaurants);

router.post("/", Restaurant.addRestaurant);

router.get("/:id", Restaurant.getRestaurant);

router.patch("/:id/status", Restaurant.changeRestaurantStatus);

router.get("/:id/menu", Menu.getMenu);

router.post("/:id/menu", Menu.addMenuItem);

router.get("/:id/orders", RestaurantOrder.getRestaurantOrders);

module.exports = router;