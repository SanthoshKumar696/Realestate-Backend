
import path from "node:path";
import swaggerJsdoc from "swagger-jsdoc";
import { env } from "./env";

const sourceDocs = path
  .resolve(__dirname, "../**/*.ts")
  .split(path.sep)
  .join("/");
const compiledDocs = path
  .resolve(__dirname, "../**/*.js")
  .split(path.sep)
  .join("/");

export const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.3",
    info: {
      title: "Real Estate Marketplace API",
      version: "1.0.0",
      description: "API documentation for the Real Estate Marketplace backend.",
    },
    servers: [
      {
        url: env.API_BASE_URL,
        description: "Real Estate Marketplace API server",
      },
    ],
    tags: [
      {
        name: "System",
        description: "System health and API information",
      },
      {
        name: "Authentication",
        description: "Authentication endpoints",
      },
      {
        name: "Users",
        description: "User profile and account endpoints",
      },
      {
        name: "Properties",
        description: "Property endpoints",
      },
      {
        name: "Listings",
        description: "Property listing endpoints",
      },
      {
        name: "Documents",
        description: "Owner-only private property documents",
      },
      {
        name: "Uploads",
        description: "Authenticated property image uploads",
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        HealthResponse: {
          type: "object",
          required: ["success", "message", "timestamp"],
          properties: {
            success: { type: "boolean", example: true },
            message: {
              type: "string",
              example: "Real Estate Marketplace Backend is running",
            },
            timestamp: {
              type: "string",
              format: "date-time",
              example: "2026-01-01T12:00:00.000Z",
            },
          },
        },
        ApiInfoResponse: {
          type: "object",
          required: ["success", "message", "version"],
          properties: {
            success: { type: "boolean", example: true },
            message: {
              type: "string",
              example: "Real Estate Marketplace API",
            },
            version: { type: "string", example: "1.0.0" },
          },
        },
        ErrorResponse: {
          type: "object",
          required: ["success", "message", "errors", "error"],
          properties: {
            success: { type: "boolean", example: false },
            message: { type: "string", example: "Validation failed" },
            errors: {
              type: "array",
              items: { type: "string" },
            },
            error: {
              type: "object",
              required: ["code", "message"],
              properties: {
                code: { type: "integer", minimum: 400, maximum: 599 },
                message: { type: "string" },
              },
            },
          },
        },
      },
    },
  },
  apis: [sourceDocs, compiledDocs],
});
