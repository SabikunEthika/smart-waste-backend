import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { AuthUser, Role } from "../types.js";

declare global {
  namespace Express {
    interface Request { user?: AuthUser; }
  }
}

const secret = () => process.env.BETTER_AUTH_SECRET ?? "development-only-secret";
const normalizeRole = (role: unknown): Role => { const normalized = String(role ?? "CUSTOMER").toUpperCase(); return normalized === "ADMIN" || normalized === "OPERATOR" ? normalized : "CUSTOMER"; };

export function signUserToken(user: AuthUser) {
  return jwt.sign(user, secret(), { expiresIn: "7d" });
}

export function requireAuth(request: Request, response: Response, next: NextFunction) {
  const header = request.header("authorization");
  if (!header?.startsWith("Bearer ")) return response.status(401).json({ message: "Authentication required" });
  try {
    const user = jwt.verify(header.slice(7), secret()) as AuthUser;
    request.user = { ...user, role: normalizeRole(user.role) };
    return next();
  } catch {
    return response.status(401).json({ message: "Invalid or expired authentication token" });
  }
}

export function requireRoles(...roles: Role[]) {
  return (request: Request, response: Response, next: NextFunction) => {
    if (!request.user) return response.status(401).json({ message: "Authentication required" });
    if (!roles.includes(request.user.role)) return response.status(403).json({ message: "You are not authorized for this action" });
    return next();
  };
}
