import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createAdminSession, isAdminConfigured, verifyAdminCode } from "../_src/adminAuth";
import { createRateLimiter } from "../_src/rateLimit";

const loginRateLimiter = createRateLimiter({
  maxRequests: 5,
  windowMs: 15 * 60_000, // 5 attempts per 15 minutes per IP
  keyGenerator: (req) => {
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
    return `admin-login:${ip}`;
  },
});

function toRequest(req: VercelRequest): Request {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers[key] = value;
    else if (Array.isArray(value)) headers[key] = value[0];
  }
  const url = req.url || "/api/admin/login";
  const absoluteUrl = url.startsWith("http") ? url : `https://localhost${url.startsWith("/") ? "" : "/"}${url}`;
  return new Request(absoluteUrl, { method: req.method, headers });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!isAdminConfigured()) {
    return res.status(503).json({ error: "ADMIN_CODE (ou ADMIN_TOKEN) non configuré sur le serveur." });
  }

  const limited = await loginRateLimiter(toRequest(req));
  if (limited) {
    const body = await limited.text();
    res.status(429);
    limited.headers.forEach((v, k) => res.setHeader(k, v));
    return res.send(body);
  }

  const code = typeof req.body?.code === "string" ? req.body.code : "";
  if (!code.trim()) {
    return res.status(400).json({ error: "Veuillez saisir le code administrateur." });
  }

  if (!verifyAdminCode(code)) {
    return res.status(401).json({ error: "Code administrateur incorrect." });
  }

  const session = createAdminSession();
  return res.status(200).json({
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
  });
}
