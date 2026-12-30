const express = require("express");

const Payment = require(
    "../controllers/payment.controller"
);

const router = express.Router();

router.get("/order/:orderId", Payment.getOrderPayment);

router.get("/:id", Payment.getPayment);

module.exports = router;