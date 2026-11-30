/**
 * Health Check & Monitoring Endpoints
 * For uptime monitoring, load balancers, and observability
 */

import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "./_src/db";
import { checkNotificationHealth } from "./_src/notifications";
import { logger } from "./_src/logger";

// Helper to safely get header from VercelRequest
function getHeader(req: VercelRequest, name: string): string | undefined {
  const value = req.headers[name];
  if (Array.isArray(value)) return value[0];
  return value;
}

interface HealthCheckResult {
  status: "healthy" | "degraded" | "unhealthy";
  timestamp: string;
  version: string;
  environment: string;
  uptime: number;
  checks: {
    database: { healthy: boolean; latencyMs?: number; error?: string };
    notifications: Record<string, { healthy: boolean; latencyMs?: number; error?: string }>;
    memory: { used: number; total: number; percentage: number };
  };
}

const START_TIME = Date.now();

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const correlationId = getHeader(req, "x-correlation-id") || `health_${Date.now()}`;
  const log = logger.child({ correlationId, route: "/api/health", method: req.method });

  // Simple health check (no auth, minimal checks)
  if (req.url?.includes("/ready")) {
    return handleReadiness(req, res, log);
  }

  if (req.url?.includes("/live")) {
    return handleLiveness(req, res, log);
  }

  // Full health check (with auth for sensitive info)
  return handleFullHealth(req, res, log);
}

async function handleLiveness(req: VercelRequest, res: VercelResponse, log: ReturnType<typeof logger.child>) {
  // Liveness: Is the process running? (for Kubernetes/Vercel)
  return res.status(200).json({
    status: "alive",
    timestamp: new Date().toISOString(),
    uptime: Date.now() - START_TIME,
  });
}

async function handleReadiness(req: VercelRequest, res: VercelResponse, log: ReturnType<typeof logger.child>) {
  // Readiness: Can we serve traffic? (database connectivity)
  const dbStart = Date.now();
  let dbHealthy = false;
  let dbError: string | undefined;

  try {
    const pool = getPool();
    await pool.query("SELECT 1");
    dbHealthy = true;
  } catch (error) {
    dbError = error instanceof Error ? error.message : String(error);
  }

  const dbLatency = Date.now() - dbStart;
  const ready = dbHealthy;

  log.debug("Readiness check", { dbHealthy, dbLatency });

  return res.status(ready ? 200 : 503).json({
    status: ready ? "ready" : "not_ready",
    timestamp: new Date().toISOString(),
    checks: {
      database: { healthy: dbHealthy, latencyMs: dbLatency, error: dbError },
    },
  });
}

async function handleFullHealth(req: VercelRequest, res: VercelResponse, log: ReturnType<typeof logger.child>) {
  // Check for admin token for detailed health info
  const authHeader = getHeader(req, "authorization");
  const isAdmin = process.env.ADMIN_TOKEN && authHeader === `Bearer ${process.env.ADMIN_TOKEN}`;

  const checks = await Promise.allSettled([
    checkDatabase(),
    isAdmin ? checkNotificationHealth() : Promise.resolve({}),
    checkMemory(),
  ]);

  const dbResult = checks[0].status === "fulfilled" ? checks[0].value : { healthy: false, error: "Check failed" };
  const notifResult = checks[1].status === "fulfilled" ? checks[1].value : {};
  const memResult = checks[2].status === "fulfilled" ? checks[2].value : { used: 0, total: 0, percentage: 0 };

  const allHealthy = dbResult.healthy && Object.values(notifResult).every((c: any) => c.healthy !== false);
  const anyUnhealthy = !dbResult.healthy || Object.values(notifResult).some((c: any) => c.healthy === false);

  const result: HealthCheckResult = {
    status: allHealthy ? "healthy" : anyUnhealthy ? "degraded" : "unhealthy",
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || "1.0.0",
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
    uptime: Date.now() - START_TIME,
    checks: {
      database: dbResult,
      notifications: notifResult,
      memory: memResult,
    },
  };

  const statusCode = result.status === "healthy" ? 200 : result.status === "degraded" ? 200 : 503;

  log.info("Health check completed", { status: result.status, dbHealthy: dbResult.healthy });

  return res.status(statusCode).json(result);
}

async function checkDatabase(): Promise<{ healthy: boolean; latencyMs?: number; error?: string }> {
  const start = Date.now();
  try {
    const pool = getPool();
    await pool.query("SELECT 1");
    return { healthy: true, latencyMs: Date.now() - start };
  } catch (error) {
    return { healthy: false, latencyMs: Date.now() - start, error: error instanceof Error ? error.message : String(error) };
  }
}

function checkMemory(): { healthy: boolean; used: number; total: number; percentage: number } {
  const usage = process.memoryUsage();
  const used = Math.round(usage.heapUsed / 1024 / 1024);
  const total = Math.round(usage.heapTotal / 1024 / 1024);
  const percentage = Math.round((used / total) * 100);
  return {
    healthy: percentage < 90,
    used,
    total,
    percentage,
  };
}