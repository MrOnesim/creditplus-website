/**
 * Admin API Router
 * Routes to appropriate admin handlers
 */

import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handleAdminList, handleAdminStats, handleAdminExport, handleAdminGet, handleAdminUpdateStatus } from "./_src/admin";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const path = req.url || "";
  const method = req.method || "GET";

  // Support both path-based and query-based routing
  // Path-based: /api/admin/stats, /api/admin/export, /api/admin/applications/:id, /api/admin/applications/:id/status
  // Query-based: /api/admin?route=stats, /api/admin?route=application&id=123, etc.

  const route = (req.query.route as string) || "";

  // /api/admin/stats
  if (path.includes("/stats") || route === "stats") {
    return handleAdminStats(req, res);
  }

  // /api/admin/export
  if (path.includes("/export") || route === "export") {
    return handleAdminExport(req, res);
  }

  // /api/admin/applications/:id/status (PATCH)
  const statusMatch = path.match(/\/applications\/([^\/]+)\/status/);
  if ((statusMatch && method === "PATCH") || (route === "status" && method === "PATCH")) {
    if (statusMatch) req.query = { ...req.query, id: statusMatch[1] };
    return handleAdminUpdateStatus(req, res);
  }

  // /api/admin/applications/:id (GET)
  const idMatch = path.match(/\/applications\/([^\/]+)$/);
  if ((idMatch && method === "GET") || (route === "application" && method === "GET")) {
    if (idMatch) req.query = { ...req.query, id: idMatch[1] };
    return handleAdminGet(req, res);
  }

  // /api/admin/applications (GET - list)
  if (method === "GET") {
    return handleAdminList(req, res);
  }

  return res.status(405).json({ error: "Method not allowed" });
}