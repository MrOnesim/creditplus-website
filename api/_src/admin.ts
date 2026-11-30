/**
 * Admin API - Application Management
 * Secure endpoints for viewing, filtering, and exporting applications
 */

import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "./db";
import { logger } from "./logger";
import { adminRateLimiter } from "./rateLimit";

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

interface AdminQuery {
  page?: string;
  limit?: string;
  status?: string;
  kind?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  sort?: string;
  order?: "asc" | "desc";
  export?: "csv" | "json";
}

interface ApplicationRow {
  id: number;
  ref_number: string;
  status: string;
  kind: string;
  profile: string;
  purpose: string;
  amount: number;
  months: number;
  monthly: number;
  tann: number;
  taeg: number;
  mtic: number;
  civility: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  birth: string;
  country: string;
  city: string;
  employment: string;
  seniority: string;
  income: number;
  charges: number;
  housing: string;
  iban: string | null;
  consent: boolean;
  marketing: boolean;
  created_at: string;
  documents: DocumentRow[];
}

interface DocumentRow {
  id: number;
  kind: string;
  original_name: string;
  storage_key: string;
  mime: string;
  size: number;
}

interface StatsResponse {
  total: number;
  today: number;
  thisWeek: number;
  thisMonth: number;
  byKind: { personnel: number; professionnel: number };
  byStatus: Record<string, number>;
  avgAmount: number;
  avgMonthly: number;
  conversionFunnel: {
    started: number;
    completed: number;
    withDocuments: number;
  };
}

function verifyAdminToken(req: VercelRequest): boolean {
  const token = process.env.ADMIN_TOKEN;
  if (!token) return false;
  const auth = req.headers.authorization;
  return auth === `Bearer ${token}`;
}

function buildWhereClause(query: AdminQuery): { where: string; params: any[]; nextParamIndex: number } {
  const conditions: string[] = [];
  const params: any[] = [];
  let paramIndex = 1;

  if (query.status) {
    conditions.push(`a.status = $${paramIndex++}`);
    params.push(query.status);
  }

  if (query.kind) {
    conditions.push(`a.kind = $${paramIndex++}`);
    params.push(query.kind);
  }

  if (query.dateFrom) {
    conditions.push(`a.created_at >= $${paramIndex++}`);
    params.push(query.dateFrom);
  }

  if (query.dateTo) {
    conditions.push(`a.created_at <= $${paramIndex++}`);
    params.push(query.dateTo);
  }

  if (query.search) {
    const searchTerm = `%${query.search}%`;
    conditions.push(`(
      a.ref_number ILIKE $${paramIndex} OR
      a.first_name ILIKE $${paramIndex} OR
      a.last_name ILIKE $${paramIndex} OR
      a.email ILIKE $${paramIndex} OR
      a.phone ILIKE $${paramIndex} OR
      a.city ILIKE $${paramIndex}
    )`);
    params.push(searchTerm);
    paramIndex++;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  return { where, params, nextParamIndex: paramIndex };
}

function buildOrderBy(query: AdminQuery): string {
  const allowedSort = ["created_at", "amount", "monthly", "taeg", "ref_number", "status"];
  const sort = allowedSort.includes(query.sort || "") ? query.sort! : "created_at";
  const order = query.order === "asc" ? "ASC" : "DESC";
  return `ORDER BY a.${sort} ${order}`;
}

export async function handleAdminList(req: VercelRequest, res: VercelResponse) {
  const correlationId = getHeader(req, "x-correlation-id") || `admin_${Date.now()}`;
  const log = logger.child({ correlationId, route: "/api/admin/applications", method: "GET" });

  // Rate limit
  const rateLimitResponse = await adminRateLimiter(toRequest(req));
  if (rateLimitResponse) return rateLimitResponse;

  // Auth
  if (!verifyAdminToken(req)) {
    log.warn("Unauthorized admin access attempt");
    return res.status(401).json({ error: "Unauthorized" });
  }

  const query = req.query as unknown as AdminQuery;
  const page = Math.max(1, parseInt(query.page || "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(query.limit || "20", 10)));
  const offset = (page - 1) * limit;

  const pool = getPool();
  const client = await pool.connect();

  try {
    const { where, params, nextParamIndex } = buildWhereClause(query);
    const orderBy = buildOrderBy(query);

    // Get total count
    const countQuery = `SELECT COUNT(*) FROM applications a ${where}`;
    const countResult = await client.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated results
    const limitParam = nextParamIndex;
    const offsetParam = nextParamIndex + 1;
    const dataParams = [...params, limit, offset];
    const dataQuery = `
      SELECT a.id, a.ref_number, a.status, a.kind, a.profile, a.purpose, a.amount, a.months,
             a.monthly, a.tann, a.taeg, a.mtic, a.civility, a.first_name, a.last_name,
             a.email, a.phone, a.birth, a.country, a.city, a.employment, a.seniority,
             a.income, a.charges, a.housing, a.iban, a.consent, a.marketing, a.created_at,
             COALESCE(json_agg(d.*) FILTER (WHERE d.id IS NOT NULL), '[]') AS documents
      FROM applications a
      LEFT JOIN documents d ON d.application_id = a.id
      ${where}
      GROUP BY a.id
      ${orderBy}
      LIMIT $${limitParam} OFFSET $${offsetParam}
    `;

    const { rows } = await client.query(dataQuery, dataParams);

    log.info("Admin list retrieved", { page, limit, total, returned: rows.length });

    return res.status(200).json({
      data: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    log.error("Admin list error", { error: error as Error });
    return res.status(500).json({ error: "Internal error" });
  } finally {
    client.release();
  }
}

export async function handleAdminStats(req: VercelRequest, res: VercelResponse) {
  const correlationId = getHeader(req, "x-correlation-id") || `admin_${Date.now()}`;
  const log = logger.child({ correlationId, route: "/api/admin/stats", method: "GET" });

  const rateLimitResponse = await adminRateLimiter(toRequest(req));
  if (rateLimitResponse) return rateLimitResponse;

  if (!verifyAdminToken(req)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const pool = getPool();

  try {
    const queries = await Promise.all([
      // Total
      pool.query(`SELECT COUNT(*) as total FROM applications`),
      // Today
      pool.query(`SELECT COUNT(*) as today FROM applications WHERE created_at >= CURRENT_DATE`),
      // This week
      pool.query(`SELECT COUNT(*) as this_week FROM applications WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'`),
      // This month
      pool.query(`SELECT COUNT(*) as this_month FROM applications WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'`),
      // By kind
      pool.query(`SELECT kind, COUNT(*) as count FROM applications GROUP BY kind`),
      // By status
      pool.query(`SELECT status, COUNT(*) as count FROM applications GROUP BY status`),
      // Avg amount
      pool.query(`SELECT AVG(amount) as avg_amount, AVG(monthly) as avg_monthly FROM applications`),
      // Conversion funnel (applications with documents vs without)
      pool.query(`
        SELECT
          COUNT(DISTINCT a.id) as started,
          COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'completed') as completed,
          COUNT(DISTINCT a.id) FILTER (WHERE d.id IS NOT NULL) as with_documents
        FROM applications a
        LEFT JOIN documents d ON d.application_id = a.id
      `),
    ]);

    const stats: StatsResponse = {
      total: parseInt(queries[0].rows[0].total, 10),
      today: parseInt(queries[1].rows[0].today, 10),
      thisWeek: parseInt(queries[2].rows[0].this_week, 10),
      thisMonth: parseInt(queries[3].rows[0].this_month, 10),
      byKind: {
        personnel: 0,
        professionnel: 0,
      },
      byStatus: {},
      avgAmount: Math.round(parseFloat(queries[6].rows[0].avg_amount || "0")),
      avgMonthly: Math.round(parseFloat(queries[6].rows[0].avg_monthly || "0") * 100) / 100,
      conversionFunnel: {
        started: parseInt(queries[7].rows[0].started, 10),
        completed: parseInt(queries[7].rows[0].completed, 10),
        withDocuments: parseInt(queries[7].rows[0].with_documents, 10),
      },
    };

    for (const row of queries[4].rows) {
      stats.byKind[row.kind as keyof typeof stats.byKind] = parseInt(row.count, 10);
    }

    for (const row of queries[5].rows) {
      stats.byStatus[row.status] = parseInt(row.count, 10);
    }

    log.info("Admin stats retrieved", { total: stats.total });

    return res.status(200).json(stats);
  } catch (error) {
    log.error("Admin stats error", { error: error as Error });
    return res.status(500).json({ error: "Internal error" });
  }
}

export async function handleAdminExport(req: VercelRequest, res: VercelResponse) {
  const correlationId = getHeader(req, "x-correlation-id") || `admin_${Date.now()}`;
  const log = logger.child({ correlationId, route: "/api/admin/export", method: "GET" });

  const rateLimitResponse = await adminRateLimiter(toRequest(req));
  if (rateLimitResponse) return rateLimitResponse;

  if (!verifyAdminToken(req)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const query = req.query as unknown as AdminQuery;
  const format = query.export || "csv";

  const pool = getPool();
  const client = await pool.connect();

  try {
    const { where, params } = buildWhereClause(query);
    const orderBy = buildOrderBy(query);

    const dataQuery = `
      SELECT a.*,
             COALESCE(json_agg(d.*) FILTER (WHERE d.id IS NOT NULL), '[]') AS documents
      FROM applications a
      LEFT JOIN documents d ON d.application_id = a.id
      ${where}
      GROUP BY a.id
      ${orderBy}
    `;

    const { rows } = await client.query(dataQuery, params);

    if (format === "json") {
      log.info("Admin export JSON", { count: rows.length });
      return res.status(200).json(rows);
    }

    // CSV Export
    const headers = [
      "ref_number", "status", "kind", "profile", "purpose", "amount", "months",
      "monthly", "tann", "taeg", "mtic", "civility", "first_name", "last_name",
      "email", "phone", "birth", "country", "city", "employment", "seniority",
      "income", "charges", "housing", "iban", "consent", "marketing", "created_at",
      "documents_count", "document_names"
    ];

    const csvRows = [headers.join(",")];
    for (const row of rows) {
      const docs = row.documents || [];
      const docNames = docs.map((d: DocumentRow) => d.original_name).join("; ");
      const values = headers.map((h) => {
        const val = h === "documents_count" ? docs.length :
                    h === "document_names" ? docNames :
                    row[h];
        return typeof val === "string" && val.includes(",") ? `"${val.replace(/"/g, '""')}"` : val;
      });
      csvRows.push(values.join(","));
    }

    const csv = csvRows.join("\n");
    const filename = `applications_${new Date().toISOString().split("T")[0]}.csv`;

    log.info("Admin export CSV", { count: rows.length });

    return res.status(200)
      .setHeader("Content-Type", "text/csv; charset=utf-8")
      .setHeader("Content-Disposition", `attachment; filename="${filename}"`)
      .send(csv);
  } catch (error) {
    log.error("Admin export error", { error: error as Error });
    return res.status(500).json({ error: "Internal error" });
  } finally {
    client.release();
  }
}

export async function handleAdminGet(req: VercelRequest, res: VercelResponse) {
  const correlationId = getHeader(req, "x-correlation-id") || `admin_${Date.now()}`;
  const log = logger.child({ correlationId, route: "/api/admin/applications/:id", method: "GET" });

  const rateLimitResponse = await adminRateLimiter(toRequest(req));
  if (rateLimitResponse) return rateLimitResponse;

  if (!verifyAdminToken(req)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const id = req.query.id;
  if (!id) return res.status(400).json({ error: "Missing id" });

  const pool = getPool();

  try {
    const { rows } = await pool.query(`
      SELECT a.*, COALESCE(json_agg(d.*) FILTER (WHERE d.id IS NOT NULL), '[]') AS documents
      FROM applications a
      LEFT JOIN documents d ON d.application_id = a.id
      WHERE a.id = $1
      GROUP BY a.id
    `, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    const row = rows[0];
    // Build download URLs for documents (files served via /api/files/:key)
    const docs = Array.isArray(row.documents) ? row.documents : [];
    for (const d of docs) {
      if (d.storage_key) {
        d.url = `/api/files?key=${d.storage_key}`;
      }
    }
    row.documents = docs;

    log.info("Admin get application", { id });
    return res.status(200).json(row);
  } catch (error) {
    log.error("Admin get error", { error: error as Error });
    return res.status(500).json({ error: "Internal error" });
  }
}

export async function handleAdminUpdateStatus(req: VercelRequest, res: VercelResponse) {
  const correlationId = getHeader(req, "x-correlation-id") || `admin_${Date.now()}`;
  const log = logger.child({ correlationId, route: "/api/admin/applications/:id/status", method: "PATCH" });

  const rateLimitResponse = await adminRateLimiter(toRequest(req));
  if (rateLimitResponse) return rateLimitResponse;

  if (!verifyAdminToken(req)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const id = req.query.id;
  const { status } = req.body as { status: string };

  const allowedStatuses = ["pending", "reviewing", "approved", "rejected", "completed", "cancelled"];
  if (!id || !status || !allowedStatuses.includes(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }

  const pool = getPool();

  try {
    const { rows } = await pool.query(`
      UPDATE applications SET status = $1
      WHERE id = $2
      RETURNING id, ref_number, status
    `, [status, id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    log.info("Application status updated", { id, ref: rows[0].ref_number, status });
    return res.status(200).json(rows[0]);
  } catch (error) {
    log.error("Admin update status error", { error: error as Error });
    return res.status(500).json({ error: "Internal error" });
  }
}