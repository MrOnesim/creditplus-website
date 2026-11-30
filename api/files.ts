import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "./_src/db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const key = req.query.key as string;
  if (!key) {
    return res.status(400).json({ error: "Missing key" });
  }

  try {
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT file_data, mime, size, name FROM uploads WHERE id = $1`,
      [key],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "File not found" });
    }

    const row = rows[0];
    const data = row.file_data;

    res.setHeader("Content-Type", row.mime);
    res.setHeader("Content-Length", row.size);
    res.setHeader("Content-Disposition", `inline; filename="${row.name}"`);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");

    return res.status(200).send(Buffer.isBuffer(data) ? data : Buffer.from(data));
  } catch (err) {
    console.error("File serve error:", err);
    return res.status(500).json({ error: "Failed to serve file" });
  }
}
