const express = require("express");

const Payment = require(
    "../controllers/payment.controller"
);

const router = express.Router();

router.post("/payments", Payment.processPayment);

router.post("/payments/:id/refund", Payment.refundPayment);

module.exports = router;