/**
 * Structured Logger with Correlation IDs
 * JSON output for log aggregation (Datadog, Logtail, etc.)
 * PII redaction for GDPR compliance
 */

type LogLevel = "debug" | "info" | "warn" | "error";

interface LogContext {
  correlationId?: string;
  applicationRef?: string;
  userId?: string;
  ip?: string;
  userAgent?: string;
  route?: string;
  method?: string;
  statusCode?: number;
  latencyMs?: number;
  error?: Error;
  [key: string]: any;
}

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  service: string;
  version: string;
  environment: string;
  message: string;
  context: LogContext;
}

const SERVICE_NAME = "creditplus-api";
const VERSION = process.env.npm_package_version || "1.0.0";
const ENVIRONMENT = process.env.VERCEL_ENV || process.env.NODE_ENV || "development";

// PII fields to redact
const PII_FIELDS = new Set([
  "email", "phone", "iban", "firstName", "lastName", "birth",
  "password", "token", "secret", "key", "authorization",
  "creditCard", "ssn", "passport", "license",
]);

// Sensitive patterns in strings
const PII_PATTERNS = [
  /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, // Credit card
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, // Email
  /\b\+?[\d\s-]{10,}\b/g, // Phone
  /\b[A-Z]{2}\d{2}[A-Z0-9]{4}\d{7}([A-Z0-9]?){0,16}\b/g, // IBAN
];

function redactPII(obj: any, depth = 0): any {
  if (depth > 10) return "[Max Depth]";
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === "string") {
    let redacted = obj;
    for (const pattern of PII_PATTERNS) {
      redacted = redacted.replace(pattern, "[REDACTED]");
    }
    return redacted;
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => redactPII(item, depth + 1));
  }
  if (typeof obj === "object") {
    const result: any = {};
    for (const [key, value] of Object.entries(obj)) {
      if (PII_FIELDS.has(key.toLowerCase())) {
        result[key] = "[REDACTED]";
      } else {
        result[key] = redactPII(value, depth + 1);
      }
    }
    return result;
  }
  return obj;
}

function createLogEntry(level: LogLevel, message: string, context: LogContext = {}): LogEntry {
  const { error, ...restContext } = context;
  return {
    timestamp: new Date().toISOString(),
    level,
    service: SERVICE_NAME,
    version: VERSION,
    environment: ENVIRONMENT,
    message,
    context: {
      ...redactPII(restContext),
      ...(error && {
        error: {
          name: error.name,
          message: error.message,
          stack: error.stack?.split("\n").slice(0, 5).join("\n"),
        },
      }),
    },
  };
}

function writeLog(entry: LogEntry) {
  const output = JSON.stringify(entry);
  // In production, this goes to stdout/stderr for log aggregation
  // In development, pretty print
  if (ENVIRONMENT === "development") {
    const color = entry.level === "error" ? "\x1b[31m" :
                  entry.level === "warn" ? "\x1b[33m" :
                  entry.level === "debug" ? "\x1b[36m" : "\x1b[32m";
    const reset = "\x1b[0m";
    console.log(`${color}[${entry.level.toUpperCase()}]${reset} ${entry.message}`, output);
  } else {
    console.log(output);
  }
}

export const logger = {
  debug: (message: string, context?: LogContext) => writeLog(createLogEntry("debug", message, context)),
  info: (message: string, context?: LogContext) => writeLog(createLogEntry("info", message, context)),
  warn: (message: string, context?: LogContext) => writeLog(createLogEntry("warn", message, context)),
  error: (message: string, context?: LogContext) => writeLog(createLogEntry("error", message, context)),

  // Specialized methods
  request: (req: Request, context?: LogContext) => {
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || "unknown";
    logger.info("Incoming request", {
      method: req.method,
      url: req.url,
      ip,
      userAgent: req.headers.get("user-agent") ?? undefined,
      correlationId: req.headers.get("x-correlation-id") ?? undefined,
      ...context,
    });
  },

  response: (req: Request, res: Response, latencyMs: number, context?: LogContext) => {
    logger.info("Request completed", {
      method: req.method,
      url: req.url,
      statusCode: res.status,
      latencyMs,
      ...context,
    });
  },

  applicationCreated: (refNumber: string, correlationId: string, context?: LogContext) => {
    logger.info("Application created", { applicationRef: refNumber, correlationId, ...context });
  },

  notificationSent: (summary: any) => {
    logger.info("Notifications dispatched", {
      applicationRef: summary.applicationRef,
      correlationId: summary.correlationId,
      channels: summary.results.map((r: any) => r.channel),
      overallSuccess: summary.overallSuccess,
      totalLatencyMs: summary.totalLatencyMs,
    });
  },

  dbQuery: (query: string, params: any[], latencyMs: number, context?: LogContext) => {
    logger.debug("Database query", { query: query.slice(0, 200), paramCount: params.length, latencyMs, ...context });
  },

  dbError: (query: string, error: Error, context?: LogContext) => {
    logger.error("Database error", { query: query.slice(0, 200), error, ...context });
  },

  rateLimited: (key: string, context?: LogContext) => {
    logger.warn("Rate limit exceeded", { key, ...context });
  },

  // Create child logger with bound context
  child: (baseContext: LogContext) => {
    const childLogger = {
      debug: (message: string, context?: LogContext) => logger.debug(message, { ...baseContext, ...context }),
      info: (message: string, context?: LogContext) => logger.info(message, { ...baseContext, ...context }),
      warn: (message: string, context?: LogContext) => logger.warn(message, { ...baseContext, ...context }),
      error: (message: string, context?: LogContext) => logger.error(message, { ...baseContext, ...context }),
    };
    // Add specialized methods to child logger
    return {
      ...childLogger,
      applicationCreated: (refNumber: string, correlationId: string, context?: LogContext) =>
        childLogger.info("Application created", { applicationRef: refNumber, correlationId, ...context }),
      notificationSent: (summary: any) =>
        childLogger.info("Notifications dispatched", {
          applicationRef: summary.applicationRef,
          correlationId: summary.correlationId,
          channels: summary.results.map((r: any) => r.channel),
          overallSuccess: summary.overallSuccess,
          totalLatencyMs: summary.totalLatencyMs,
        }),
      dbQuery: (query: string, params: any[], latencyMs: number, context?: LogContext) =>
        childLogger.debug("Database query", { query: query.slice(0, 200), paramCount: params.length, latencyMs, ...context }),
      dbError: (query: string, error: Error, context?: LogContext) =>
        childLogger.error("Database error", { query: query.slice(0, 200), error, ...context }),
      rateLimited: (key: string, context?: LogContext) =>
        childLogger.warn("Rate limit exceeded", { key, ...context }),
    };
  },
};

// Export for testing
export { redactPII, createLogEntry, LogLevel };