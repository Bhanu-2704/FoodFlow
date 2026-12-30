const express = require("express");

const OrderController = require(
    "../controllers/order.controller"
);

const router = express.Router();


router.post("/", OrderController.placeOrder);

router.get("/", OrderController.getOrders);

router.get(
    "/customer/:customerId",
    OrderController.getCustomerOrders
);

router.get("/:id", OrderController.getOrder);

router.post("/:id/cancel", OrderController.cancelOrder);

router.post("/:id/pay", OrderController.payOrder);

module.exports = router;