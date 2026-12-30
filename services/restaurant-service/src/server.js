require("dotenv").config();

const express = require("express");
const pool = require("./config/db");

const restaurantRoutes = require("./routes/restaurant.routes");
const menuRoutes = require("./routes/menu.routes");
const restaurantOrderRoutes = require("./routes/restaurantOrder.routes");
const internalRoutes = require("./routes/internal.routes");

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

app.get("/", (req, res) => {
    res.send("Restaurant Service is running");
});

app.get("/health", (req, res) => {
    res.status(200).json({
        service: "restaurant-service",
        status: "healthy"
    });
});

app.get("/ready", async (req, res) => {
    try {
        await pool.query("SELECT 1");

        res.status(200).json({
            service: "restaurant-service",
            database: "connected",
            status: "ready"
        });

    } catch (error) {
        res.status(503).json({
            service: "restaurant-service",
            database: "disconnected",
            status: "not ready"
        });
    }
});

app.use("/restaurants", restaurantRoutes);
app.use("/menu-items", menuRoutes);
app.use("/restaurant-orders", restaurantOrderRoutes);
app.use("/internal", internalRoutes);

app.use((req, res) => {
    res.status(404).json({
        message: "Route not found"
    });
});

app.use((error, req, res, next) => {
    console.error(error);

    const status = error.status === 400 ? 400 : 500;

    res.status(status).json({
        message: status === 400
            ? "Invalid request body"
            : "Internal server error"
    });
});

async function startServer() {
    try {
        await pool.query("SELECT 1");

        console.log("PostgreSQL connected successfully");

        app.listen(PORT, "127.0.0.1", () => {
            console.log(`Restaurant Service running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Database connection failed:", error.message);
        process.exit(1);
    }
}

startServer();