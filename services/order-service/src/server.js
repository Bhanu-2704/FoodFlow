require("dotenv").config();

const express = require("express");

const pool = require("./config/db");

const orderRoutes = require("./routes/order.routes");
const internalRoutes = require("./routes/internal.routes");

const AppError = require("./utils/AppError");

const app = express();

const PORT = process.env.PORT || 3002;


app.use(express.json());
app.use("/internal", internalRoutes);


// Root endpoint

app.get("/", (req, res) => {

    res.send("Order Service is running");
});


// Health check

app.get("/health", (req, res) => {

    res.status(200).json({
        service: "order-service",
        status: "healthy"
    });
});


// Readiness check

app.get("/ready", async (req, res) => {

    try {

        await pool.query("SELECT 1");

        res.status(200).json({
            service: "order-service",
            database: "connected",
            status: "ready"
        });

    } catch (error) {

        res.status(503).json({
            service: "order-service",
            database: "disconnected",
            status: "not ready"
        });
    }
});


// Register routes

app.use("/orders", orderRoutes);


// Handle nonexistent routes

app.use((req, res, next) => {

    next(new AppError("Route not found", 404));
});


// Centralized error-handling middleware

app.use((error, req, res, next) => {

    if (res.headersSent) {
        return next(error);
    }

    if (error instanceof AppError) {

        return res.status(error.statusCode).json({
            message: error.message
        });
    }

    if (error.type === "entity.parse.failed") {

        return res.status(400).json({
            message: "Invalid JSON request body"
        });
    }

    if (error.type === "entity.too.large") {

        return res.status(413).json({
            message: "Request body too large"
        });
    }

    console.error(error);

    res.status(500).json({
        message: "Internal server error"
    });
});


// Start server

async function startServer() {

    try {

        await pool.query("SELECT 1");

        console.log("PostgreSQL connected successfully");

        app.listen(PORT, "127.0.0.1", () => {

            console.log(
                `Order Service running on port ${PORT}`
            );
        });

    } catch (error) {

        console.error(
            "Database connection failed:",
            error.message
        );

        process.exit(1);
    }
}


startServer();