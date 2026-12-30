const PaymentService = require(
    "../services/payment.service"
);


async function processPayment(req, res, next) {

    try {

        const result =
            await PaymentService.processPayment(req.body);

        res.status(result.reused ? 200 : 201)
            .json(result.payment);

    } catch (error) {

        next(error);
    }
}


async function getPayment(req, res, next) {

    try {

        const payment = await PaymentService.getPayment(
            req.params.id
        );

        res.status(200).json(payment);

    } catch (error) {

        next(error);
    }
}


async function getOrderPayment(req, res, next) {

    try {

        const payment =
            await PaymentService.getOrderPayment(
                req.params.orderId
            );

        res.status(200).json(payment);

    } catch (error) {

        next(error);
    }
}


async function refundPayment(req, res, next) {

    try {

        const payment =
            await PaymentService.refundPayment(
                req.params.id
            );

        res.status(200).json(payment);

    } catch (error) {

        next(error);
    }
}


module.exports = {
    processPayment,
    getPayment,
    getOrderPayment,
    refundPayment
};