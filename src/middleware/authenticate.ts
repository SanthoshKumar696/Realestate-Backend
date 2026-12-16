import { NextFunction, Request, Response } from "express";
import type { UserRole } from "@prisma/client";
import jwt from "jsonwebtoken";
import { prisma } from "../config/database";
import { env } from "../config/env";
import { HttpError } from "../utils/http-error";

export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const authorization = req.header("authorization");
  const [scheme, token] = authorization?.split(" ") ?? [];

  if (scheme !== "Bearer" || !token) {
    next(new HttpError(401, "Authentication required"));
    return;
  }

  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    next(new HttpError(401, "Invalid or expired access token"));
    return;
  }

  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    typeof payload.tokenVersion !== "number"
  ) {
    next(new HttpError(401, "Invalid access token"));
    return;
  }

  const userId = Number(payload.sub);
  if (!Number.isInteger(userId) || userId <= 0) {
    next(new HttpError(401, "Invalid access token"));
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { accountStatus: true, tokenVersion: true, role: true },
  });
  if (
    !user ||
    user.accountStatus !== "ACTIVE" ||
    user.tokenVersion !== payload.tokenVersion ||
    (payload.role !== undefined && payload.role !== user.role)
  ) {
    next(new HttpError(401, "Invalid or revoked access token"));
    return;
  }

  req.userId = userId;
  req.userRole = user.role;
  next();
};

export const requireRole = (...roles: UserRole[]) => (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  if (!req.userRole || !roles.includes(req.userRole)) {
    next(new HttpError(403, "You are not permitted to access this resource"));
    return;
  }
  next();
};

export const optionalAuthenticate = (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.header("authorization")) {
    next();
    return Promise.resolve();
  }
  return authenticate(req, res, next);
};
