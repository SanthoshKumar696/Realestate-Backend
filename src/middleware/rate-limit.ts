import { rateLimit } from "express-rate-limit";

const rateLimitedResponse = {
  success: false,
  message: "Too many requests. Please try again later.",
  errors: [],
  error: {
    code: 429,
    message: "Too many requests. Please try again later.",
  },
};

const createLimiter = (limit: number, windowMs: number) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: rateLimitedResponse,
  });

export const registrationLimiter = createLimiter(500, 60 * 60 * 1000);
export const loginLimiter = createLimiter(100, 15 * 60 * 1000);
export const passwordRecoveryLimiter = createLimiter(500, 15 * 60 * 1000);
export const propertyReportLimiter = createLimiter(500, 15 * 60 * 1000);
