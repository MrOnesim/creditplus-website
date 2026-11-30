import { randomUUID } from "crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { uploadRequestSchema } from "./_src/validation";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const parsed = uploadRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request", details: parsed.error.flatten() });
    }

    const uploads = parsed.data.files.map((f) => {
      const key = randomUUID();
      return {
        kind: f.kind,
        key,
        url: `/api/upload?key=${key}`,
        name: f.name,
      };
    });

    return res.status(200).json({ uploads });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal error" });
  }
}
