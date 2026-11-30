import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "./_src/db";

export const config = {
  api: { bodyParser: false },
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const key = req.query.key as string;
  if (!key) {
    return res.status(400).json({ error: "Missing key" });
  }

  try {
    const contentType = (req.headers["content-type"] as string) || "application/octet-stream";

    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const buffer = Buffer.concat(chunks);

    if (buffer.length === 0) {
      return res.status(400).json({ error: "Empty file" });
    }

    const pool = getPool();
    await pool.query(
      `INSERT INTO uploads (id, file_data, mime, size, name)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET file_data = $2, mime = $3, size = $4`,
      [key, buffer, contentType, buffer.length, key],
    );

    return res.status(200).json({ ok: true, key, size: buffer.length });
  } catch (err) {
    console.error("Upload error:", err);
    return res.status(500).json({ error: "Upload failed" });
  }
}
