import express from "express";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import healthRouter from "./routes/health.routes";

const app = express();

// Parse incoming JSON request bodies
app.use(express.json());

// Feature routes
app.use("/api/health", healthRouter);

// Fallback for unknown routes and centralized error handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
