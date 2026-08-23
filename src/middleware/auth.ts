/**
 * Middleware auth Bearer token sederhana.
 * Aktif hanya jika env PI_API_KEY di-set; kosong = tanpa auth (localhost saja).
 */
import type { NextFunction, Request, Response } from "express";

export function apiKeyAuth(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env.PI_API_KEY;
  if (!expected) {
    next();
    return;
  }
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (token !== expected) {
    res.status(401).json({
      error: { message: "Invalid or missing API key", type: "authentication_error", code: 401 },
    });
    return;
  }
  next();
}
