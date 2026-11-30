import type { VercelRequest, VercelResponse } from "@vercel/node";
import { applicationSchema, type ApplicationInput } from "./_src/validation";
import { getPool } from "./_src/db";
import { dispatchNotifications } from "./_src/notifications";
import { applicationRateLimiter } from "./_src/rateLimit";
import { logger } from "./_src/logger";

const newRefNumber = () => `NOVA-${String(Math.floor(Math.random() * 900000) + 100000)}`;

// Helper to safely get header from VercelRequest
function getHeader(req: VercelRequest, name: string): string | undefined {
  const value = req.headers[name];
  if (Array.isArray(value)) return value[0];
  return value;
}

// Convert VercelRequest to standard Request for rate limiter
function toRequest(req: VercelRequest): Request {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers[key] = value;
    else if (Array.isArray(value)) headers[key] = value[0];
  }
  const url = req.url || "/";
  const absoluteUrl = url.startsWith("http") ? url : `https://localhost${url.startsWith("/") ? "" : "/"}${url}`;
  return new Request(absoluteUrl, {
    method: req.method,
    headers,
    body: req.method !== "GET" && req.method !== "HEAD" ? JSON.stringify(req.body) : undefined,
  });
}

const INSERT_APPLICATION = `
  INSERT INTO applications
    (ref_number, kind, profile, purpose, amount, months, monthly, tann, taeg, mtic,
     civility, first_name, last_name, email, phone, birth, country, city,
     employment, seniority, income, charges, housing, iban, consent, marketing)
  VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
  RETURNING id, ref_number`;

function values(a: ApplicationInput) {
  return [
    a.kind,
    a.profile,
    a.purpose,
    a.amount,
    a.months,
    a.monthly,
    a.tann,
    a.taeg,
    a.mtic,
    a.civility,
    a.firstName,
    a.lastName,
    a.email,
    a.phone,
    a.birth,
    a.country,
    a.city,
    a.employment,
    a.seniority,
    a.income,
    a.charges,
    a.housing,
    a.iban || null,
    a.consent,
    a.marketing,
  ] as const;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const correlationId = getHeader(req, "x-correlation-id") || `app_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const log = logger.child({ correlationId, route: "/api/applications", method: req.method });

  // Add correlation ID to response headers
  res.setHeader("X-Correlation-ID", correlationId);

  // Rate limiting for POST
  if (req.method === "POST") {
    const rateLimitResponse = await applicationRateLimiter(toRequest(req));
    if (rateLimitResponse) {
      log.warn("Application rate limited");
      return rateLimitResponse;
    }
  }

  const pool = getPool();

  // GET - Admin only (list applications)
  if (req.method === "GET") {
    const token = process.env.ADMIN_TOKEN;
    if (!token) {
      log.error("ADMIN_TOKEN not configured — admin access denied");
      return res.status(500).json({ error: "Server misconfiguration" });
    }
    const authHeader = getHeader(req, "authorization");
    if (authHeader !== `Bearer ${token}`) {
      log.warn("Unauthorized GET attempt");
      return res.status(401).json({ error: "Unauthorized" });
    }

    const startTime = Date.now();
    try {
      const { rows } = await pool.query(
        `SELECT a.id, a.ref_number, a.status, a.kind, a.profile, a.purpose, a.amount, a.months,
                a.civility, a.first_name, a.last_name, a.email, a.phone, a.country, a.city, a.created_at,
                COALESCE(json_agg(d.*) FILTER (WHERE d.id IS NOT NULL), '[]') AS documents
         FROM applications a
         LEFT JOIN documents d ON d.application_id = a.id
         GROUP BY a.id
         ORDER BY a.created_at DESC
         LIMIT 50`,
      );
      log.info("Applications listed", { count: rows.length, latencyMs: Date.now() - startTime });
      return res.status(200).json(rows);
    } catch (error) {
      log.error("List applications error", { error: error as Error });
      return res.status(500).json({ error: "Internal error" });
    }
  }

  // Only POST allowed for application submission
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const client = await pool.connect();
  const startTime = Date.now();

  try {
    const parsed = applicationSchema.safeParse(req.body);
    if (!parsed.success) {
      log.warn("Invalid application payload", { errors: parsed.error.flatten() });
      return res.status(400).json({ error: "Invalid application", details: parsed.error.flatten() });
    }

    const a = parsed.data;
    const ref = newRefNumber();

    await client.query("BEGIN");
    const { rows } = await client.query(INSERT_APPLICATION, [ref, ...values(a)]);
    const applicationId = rows[0].id;

    for (const d of a.documents) {
      await client.query(
        `INSERT INTO documents (application_id, kind, original_name, storage_key, mime, size)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [applicationId, d.kind, d.name, d.key, d.mime, d.size],
      );
    }
    await client.query("COMMIT");

    const latencyMs = Date.now() - startTime;
    log.applicationCreated(ref, correlationId, { latencyMs, kind: a.kind, amount: a.amount });

    // Dispatch multi-channel notifications (non-blocking)
    const notificationData = {
      kind: a.kind,
      profile: a.profile,
      purpose: a.purpose,
      amount: a.amount,
      months: a.months,
      monthly: a.monthly,
      tann: a.tann,
      taeg: a.taeg,
      mtic: a.mtic,
      civility: a.civility,
      firstName: a.firstName,
      lastName: a.lastName,
      email: a.email,
      phone: a.phone,
      birth: a.birth,
      country: a.country,
      city: a.city,
      employment: a.employment,
      seniority: a.seniority,
      income: a.income,
      charges: a.charges,
      housing: a.housing,
      iban: a.iban,
      consent: a.consent,
      marketing: a.marketing,
      refNumber: ref,
      documents: a.documents.map((d) => ({ kind: d.kind, name: d.name })),
    };

    dispatchNotifications(notificationData).then((summary) => {
      log.notificationSent(summary);
    }).catch((err) => {
      log.error("Notification dispatch failed", { error: err as Error, correlationId, applicationRef: ref });
    });

    return res.status(201).json({ id: applicationId, refNumber: ref });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    log.error("Application submission error", { error: err as Error, latencyMs: Date.now() - startTime });
    return res.status(500).json({ error: "Internal error" });
  } finally {
    client.release();
  }
}