const PAYMENT_STATUS = Object.freeze({
    PENDING: "PENDING",
    COMPLETED: "COMPLETED",
    FAILED: "FAILED",
    REFUNDED: "REFUNDED"
});

const allowedTransitions = {
    PENDING: ["COMPLETED", "FAILED"],
    COMPLETED: ["REFUNDED"],
    FAILED: [],
    REFUNDED: []
};

function canTransition(currentStatus, newStatus) {

    return (
        allowedTransitions[currentStatus] || []
    ).includes(newStatus);
}

module.exports = {
    PAYMENT_STATUS,
    canTransition
};