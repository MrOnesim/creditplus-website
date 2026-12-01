import { timingSafeEqual } from "crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";

function readHeader(req: VercelRequest, name: string): string | undefined {
  const val = req.headers[name];
  if (Array.isArray(val)) return val[0];
  return val;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Verifies the `Authorization: Bearer <ADMIN_TOKEN>` header (or `?token=` fallback).
 * Sends an HTTP error response and returns `false` if unauthorized or unconfigured.
 */
export function requireAdmin(req: VercelRequest, res: VercelResponse): boolean {
  const expected = process.env.ADMIN_TOKEN?.trim();
  if (!expected) {
    res.status(503).json({ error: "ADMIN_TOKEN non configuré sur le serveur." });
    return false;
  }

  const authHeader = readHeader(req, "authorization")?.trim() ?? "";
  let provided = "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    provided = authHeader.slice(7).trim();
  } else if (typeof req.query.token === "string" && req.query.token.trim().length > 0) {
    provided = req.query.token.trim();
  }

  if (!provided || !safeEqual(provided, expected)) {
    res.status(401).json({ error: "Jeton administrateur invalide ou manquant." });
    return false;
  }

  return true;
}
