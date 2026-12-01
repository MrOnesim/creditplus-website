import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "../_src/db";
import { requireAdmin } from "../_src/adminAuth";
import { createDownloadUrl } from "../_src/b2";

function sanitizeFilename(name: string): string {
  return name.replace(/["\\\r\n]/g, "_").trim() || "document";
}

function isB2Configured(): boolean {
  return Boolean(
    process.env.B2_ENDPOINT &&
      process.env.B2_REGION &&
      process.env.B2_ACCESS_KEY_ID &&
      process.env.B2_APPLICATION_KEY &&
      process.env.B2_BUCKET,
  );
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!requireAdmin(req, res)) {
    return;
  }

  const key = typeof req.query.key === "string" ? req.query.key.trim() : "";
  if (!key) {
    return res.status(400).json({ error: "Paramètre key manquant" });
  }

  const download = req.query.download === "1" || req.query.download === "true";

  try {
    const pool = getPool();

    const docRes = await pool.query<{ original_name: string; mime: string }>(
      `SELECT original_name, mime FROM documents WHERE storage_key = $1 LIMIT 1`,
      [key],
    );
    const docMeta = docRes.rows[0];

    try {
      const uploadRes = await pool.query<{
        file_data: Buffer | Uint8Array;
        mime: string;
        size: number;
        name: string;
      }>(`SELECT file_data, mime, size, name FROM uploads WHERE id = $1 LIMIT 1`, [key]);

      if (uploadRes.rows.length > 0) {
        const row = uploadRes.rows[0];
        const buffer = Buffer.isBuffer(row.file_data) ? row.file_data : Buffer.from(row.file_data);
        const mime = docMeta?.mime || row.mime || "application/octet-stream";
        const filename = sanitizeFilename(docMeta?.original_name || row.name || key);

        res.setHeader("Content-Type", mime);
        res.setHeader("Content-Length", String(buffer.length));
        res.setHeader("Content-Disposition", `${download ? "attachment" : "inline"}; filename="${filename}"`);
        res.setHeader("Cache-Control", "private, max-age=300");
        return res.status(200).send(buffer);
      }
    } catch {
      // `uploads` table may not exist if storage is exclusively B2
    }

    if (isB2Configured()) {
      const signedUrl = await createDownloadUrl(key, 300);
      const upstream = await fetch(signedUrl);
      if (upstream.ok) {
        const arrayBuf = await upstream.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        const mime = docMeta?.mime || upstream.headers.get("content-type") || "application/octet-stream";
        const filename = sanitizeFilename(docMeta?.original_name || key);

        res.setHeader("Content-Type", mime);
        res.setHeader("Content-Length", String(buffer.length));
        res.setHeader("Content-Disposition", `${download ? "attachment" : "inline"}; filename="${filename}"`);
        res.setHeader("Cache-Control", "private, max-age=300");
        return res.status(200).send(buffer);
      }
    }

    return res.status(404).json({ error: "Fichier introuvable" });
  } catch (err) {
    console.error("Admin file serve error:", err);
    return res.status(500).json({ error: "Impossible de récupérer le fichier" });
  }
}

