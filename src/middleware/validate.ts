import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

export function validate(schema: z.ZodTypeAny) {
  return (request: Request, response: Response, next: NextFunction) => {
    const result = schema.safeParse({ body: request.body, params: request.params, query: request.query });
    if (!result.success) return response.status(400).json({ message: "Validation failed", issues: result.error.flatten() });
    request.body = (result.data as { body: unknown }).body;
    return next();
  };
}
