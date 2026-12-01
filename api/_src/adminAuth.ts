import { createHmac, timingSafeEqual } from "crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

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

function getConfiguredSecrets(): string[] {
  const secrets = [process.env.ADMIN_CODE?.trim(), process.env.ADMIN_TOKEN?.trim()].filter(
    (s): s is string => Boolean(s && s.length > 0),
  );
  return Array.from(new Set(secrets));
}

function getSigningKey(): string {
  const secrets = getConfiguredSecrets();
  if (secrets.length === 0) return "";
  return `creditplus-admin-session:${secrets[0]}`;
}

export function isAdminConfigured(): boolean {
  return getConfiguredSecrets().length > 0;
}

export function verifyAdminCode(provided: string): boolean {
  const trimmed = provided.trim();
  if (!trimmed) return false;
  const secrets = getConfiguredSecrets();
  return secrets.some((secret) => safeEqual(trimmed, secret));
}

export function createAdminSession(ttlMs = SESSION_TTL_MS): { token: string; expiresAt: string } {
  const signingKey = getSigningKey();
  if (!signingKey) {
    throw new Error("Admin secret not configured");
  }
  const exp = Date.now() + ttlMs;
  const payload = Buffer.from(JSON.stringify({ role: "admin", exp }), "utf8").toString("base64url");
  const sig = createHmac("sha256", signingKey).update(payload).digest("base64url");
  return {
    token: `${payload}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

export function verifyAdminSession(token: string): boolean {
  const signingKey = getSigningKey();
  if (!signingKey) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  const expectedSig = createHmac("sha256", signingKey).update(payload).digest("base64url");
  if (!safeEqual(sig, expectedSig)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === "admin" && typeof decoded.exp === "number" && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

/**
 * Verifies the `Authorization: Bearer <sessionOrCode>` header (or `?token=` fallback).
 * Accepts either a signed 24h session token issued by `/api/admin/login` or a configured secret.
 */
export function requireAdmin(req: VercelRequest, res: VercelResponse): boolean {
  if (!isAdminConfigured()) {
    res.status(503).json({ error: "ADMIN_CODE (ou ADMIN_TOKEN) non configuré sur le serveur." });
    return false;
  }

  const authHeader = readHeader(req, "authorization")?.trim() ?? "";
  let provided = "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    provided = authHeader.slice(7).trim();
  } else if (typeof req.query.token === "string" && req.query.token.trim().length > 0) {
    provided = req.query.token.trim();
  }

  if (!provided || (!verifyAdminSession(provided) && !verifyAdminCode(provided))) {
    res.status(401).json({ error: "Session expirée ou code administrateur invalide." });
    return false;
  }

  return true;
}
