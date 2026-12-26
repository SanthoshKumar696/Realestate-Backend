
import express from "express";
import path from "node:path";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env";
import { swaggerSpec } from "./config/swagger";
import apiRouter from "./routes";
import { HttpError } from "./utils/http-error";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);
app.use(
  pinoHttp({
    redact: {
      paths: ["req.headers.authorization", "req.headers.cookie"],
      censor: "[Redacted]",
    },
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(
  "/uploads/properties",
  express.static(path.join(env.MEDIA_STORAGE_PATH, "properties"), {
    dotfiles: "deny",
    index: false,
    immutable: true,
    maxAge: "1y",
    setHeaders: (res) =>
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin"),
  })
);

app.get("/docs.json", (_req, res) => {
  res.status(200).json(swaggerSpec);
});

app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
    },
    customSiteTitle: "Real Estate Marketplace API Docs",
  })
);

/**
 * @openapi
 * /health:
 *   get:
 *     tags:
 *       - System
 *     summary: Check backend health
 *     description: Returns the backend's current health status and response time.
 *     operationId: getHealth
 *     responses:
 *       "200":
 *         description: The backend is running.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/HealthResponse"
 *       "400":
 *         description: The request could not be parsed.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 *             example:
 *               success: false
 *               message: Invalid request
 *               errors: []
 *               error:
 *                 code: 400
 *                 message: Invalid request
 *       "500":
 *         description: An unexpected server error occurred.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 *             example:
 *               success: false
 *               message: Internal server error
 *               errors: []
 *               error:
 *                 code: 500
 *                 message: Internal server error
 */
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Real Estate Marketplace Backend is running",
    timestamp: new Date().toISOString(),
  });
});

/**
 * @openapi
 * /api/v1:
 *   get:
 *     tags:
 *       - System
 *     summary: Get API information
 *     description: Returns the public name and version of the API.
 *     operationId: getApiInfo
 *     responses:
 *       "200":
 *         description: API information.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiInfoResponse"
 *       "400":
 *         description: The request could not be parsed.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 *             example:
 *               success: false
 *               message: Invalid request
 *               errors: []
 *               error:
 *                 code: 400
 *                 message: Invalid request
 *       "500":
 *         description: An unexpected server error occurred.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 *             example:
 *               success: false
 *               message: Internal server error
 *               errors: []
 *               error:
 *                 code: 500
 *                 message: Internal server error
 */
app.get("/api/v1", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Real Estate Marketplace API",
    version: "1.0.0",
  });
});

app.use("/api/v1", apiRouter);

app.use(
  (
    error: unknown,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (res.headersSent) {
      next(error);
      return;
    }

    const statusCode =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof error.status === "number" &&
      ((error.status >= 400 && error.status < 500) ||
        (error.status === 503 && error instanceof HttpError))
        ? error.status
        : 500;
    const message =
      statusCode < 500 || (error instanceof HttpError && statusCode === 503)
        ? error instanceof Error
          ? error.message
          : "Request failed"
        : "Internal server error";
    const errors =
      statusCode < 500 && error instanceof Error && "errors" in error &&
      Array.isArray(error.errors)
        ? error.errors
        : [];

    req.log.error({ err: error }, "Request failed");
    res.status(statusCode).json({
      success: false,
      message,
      errors,
      error: {
        code: statusCode,
        message,
      },
    });
  }
);

export default app;
