import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { Pool } from "@neondatabase/serverless";
import { z } from "zod";
import { getPool } from "../_src/db";
import { requireAdmin } from "../_src/adminAuth";
import { logger } from "../_src/logger";

export const ADMIN_STATUSES = ["received", "in_review", "approved", "rejected"] as const;

const patchSchema = z
  .object({
    id: z.number().int().positive(),
    status: z.enum(ADMIN_STATUSES).optional(),
    adminNotes: z.string().max(4000).optional(),
  })
  .refine((v) => v.status !== undefined || v.adminNotes !== undefined, {
    message: "Aucune modification fournie",
  });

let schemaChecked = false;
let hasAdminNotesColumn = true;

async function ensureAdminSchema(pool: Pool): Promise<boolean> {
  if (schemaChecked) return hasAdminNotesColumn;
  try {
    await pool.query(`ALTER TABLE applications ADD COLUMN IF NOT EXISTS admin_notes TEXT`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS uploads (
        id TEXT PRIMARY KEY,
        file_data BYTEA NOT NULL,
        mime TEXT NOT NULL,
        size INTEGER NOT NULL,
        name TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    hasAdminNotesColumn = true;
  } catch {
    try {
      const check = await pool.query(
        `SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'admin_notes' LIMIT 1`,
      );
      hasAdminNotesColumn = check.rows.length > 0;
    } catch {
      hasAdminNotesColumn = false;
    }
  }
  schemaChecked = true;
  return hasAdminNotesColumn;
}

type DbDocRow = {
  id: number | string;
  application_id: number | string;
  kind: string;
  original_name: string;
  storage_key: string;
  mime: string;
  size: number | string;
  created_at: string | Date;
};

type DbAppRow = {
  id: number | string;
  ref_number: string;
  status: string;
  kind: string;
  profile: string;
  purpose: string;
  amount: number | string;
  months: number | string;
  monthly: number | string;
  tann: number | string;
  taeg: number | string;
  mtic: number | string;
  civility: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  birth: string | Date;
  country: string;
  city: string;
  employment: string;
  seniority: string;
  income: number | string;
  charges: number | string;
  housing: string;
  iban: string | null;
  consent: boolean;
  marketing: boolean;
  admin_notes?: string | null;
  created_at: string | Date;
};

function formatDateOnly(val: string | Date): string {
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

function formatIso(val: string | Date): string {
  if (val instanceof Date) return val.toISOString();
  return new Date(val).toISOString();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (!requireAdmin(req, res)) {
    return;
  }

  const log = logger.child({ route: "/api/admin/applications", method: req.method });
  const pool = getPool();
  const supportsNotes = await ensureAdminSchema(pool);

  if (req.method === "GET") {
    try {
      const status = typeof req.query.status === "string" ? req.query.status.trim() : "all";
      const kind = typeof req.query.kind === "string" ? req.query.kind.trim() : "all";
      const search = typeof req.query.q === "string" ? req.query.q.trim() : "";
      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
      const offset = Math.max(0, Number(req.query.offset) || 0);

      const conditions: string[] = [];
      const params: unknown[] = [];

      if (status && status !== "all") {
        params.push(status);
        conditions.push(`status = $${params.length}`);
      }

      if (kind && kind !== "all") {
        params.push(kind);
        conditions.push(`kind = $${params.length}`);
      }

      if (search) {
        params.push(`%${search}%`);
        const p = `$${params.length}`;
        conditions.push(
          `(ref_number ILIKE ${p} OR first_name ILIKE ${p} OR last_name ILIKE ${p} OR email ILIKE ${p} OR phone ILIKE ${p} OR city ILIKE ${p} OR country ILIKE ${p})`,
        );
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

      const countRes = await pool.query(`SELECT COUNT(*)::int AS total FROM applications ${whereClause}`, params);
      const total: number = countRes.rows[0]?.total ?? 0;

      const listParams = [...params, limit, offset];
      const notesCol = supportsNotes ? "admin_notes," : "";
      const rowsRes = await pool.query<DbAppRow>(
        `SELECT id, ref_number, status, kind, profile, purpose, amount, months, monthly, tann, taeg, mtic,
                civility, first_name, last_name, email, phone, birth, country, city,
                employment, seniority, income, charges, housing, iban, consent, marketing, ${notesCol} created_at
         FROM applications
         ${whereClause}
         ORDER BY created_at DESC, id DESC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams,
      );

      const appIds = rowsRes.rows.map((r) => Number(r.id));
      const docsByApp = new Map<number, DbDocRow[]>();

      if (appIds.length > 0) {
        const docsRes = await pool.query<DbDocRow>(
          `SELECT id, application_id, kind, original_name, storage_key, mime, size, created_at
           FROM documents
           WHERE application_id = ANY($1::bigint[])
           ORDER BY id ASC`,
          [appIds],
        );
        for (const d of docsRes.rows) {
          const aid = Number(d.application_id);
          const arr = docsByApp.get(aid) ?? [];
          arr.push(d);
          docsByApp.set(aid, arr);
        }
      }

      const statsRes = await pool.query<{
        total_all: number;
        received: number;
        in_review: number;
        approved: number;
        rejected: number;
        total_amount: string | number;
        with_documents: number;
      }>(`
        SELECT
          COUNT(*)::int AS total_all,
          COUNT(*) FILTER (WHERE status = 'received')::int AS received,
          COUNT(*) FILTER (WHERE status = 'in_review')::int AS in_review,
          COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
          COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected,
          COALESCE(SUM(amount), 0) AS total_amount,
          (SELECT COUNT(DISTINCT application_id)::int FROM documents) AS with_documents
        FROM applications
      `);

      const s = statsRes.rows[0];
      const applications = rowsRes.rows.map((r) => {
        const id = Number(r.id);
        const docs = (docsByApp.get(id) ?? []).map((d) => ({
          id: Number(d.id),
          kind: d.kind,
          originalName: d.original_name,
          storageKey: d.storage_key,
          mime: d.mime,
          size: Number(d.size),
          createdAt: formatIso(d.created_at),
        }));
        return {
          id,
          refNumber: r.ref_number,
          status: r.status,
          kind: r.kind,
          profile: r.profile,
          purpose: r.purpose,
          amount: Number(r.amount),
          months: Number(r.months),
          monthly: Number(r.monthly),
          tann: Number(r.tann),
          taeg: Number(r.taeg),
          mtic: Number(r.mtic),
          civility: r.civility,
          firstName: r.first_name,
          lastName: r.last_name,
          email: r.email,
          phone: r.phone,
          birth: formatDateOnly(r.birth),
          country: r.country,
          city: r.city,
          employment: r.employment,
          seniority: r.seniority,
          income: Number(r.income),
          charges: Number(r.charges),
          housing: r.housing,
          iban: r.iban ?? "",
          consent: Boolean(r.consent),
          marketing: Boolean(r.marketing),
          adminNotes: r.admin_notes ?? "",
          createdAt: formatIso(r.created_at),
          documents: docs,
        };
      });

      return res.status(200).json({
        applications,
        total,
        limit,
        offset,
        stats: {
          totalAll: s?.total_all ?? 0,
          received: s?.received ?? 0,
          inReview: s?.in_review ?? 0,
          approved: s?.approved ?? 0,
          rejected: s?.rejected ?? 0,
          totalAmount: Number(s?.total_amount ?? 0),
          withDocuments: s?.with_documents ?? 0,
        },
      });
    } catch (err) {
      log.error("Failed to list applications", { error: err as Error });
      return res.status(500).json({ error: "Erreur lors du chargement des dossiers" });
    }
  }

  if (req.method === "PATCH") {
    try {
      const parsed = patchSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Requête invalide", details: parsed.error.flatten() });
      }

      const { id, status, adminNotes } = parsed.data;
      const updates: string[] = [];
      const values: unknown[] = [];

      if (status !== undefined) {
        values.push(status);
        updates.push(`status = $${values.length}`);
      }
      if (adminNotes !== undefined && supportsNotes) {
        values.push(adminNotes);
        updates.push(`admin_notes = $${values.length}`);
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: "Aucune colonne modifiable disponible" });
      }

      values.push(id);
      const returningNotes = supportsNotes ? ", admin_notes" : "";
      const result = await pool.query(
        `UPDATE applications SET ${updates.join(", ")} WHERE id = $${values.length} RETURNING id, status${returningNotes}`,
        values,
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Dossier introuvable" });
      }

      const updated = result.rows[0];
      return res.status(200).json({
        ok: true,
        application: {
          id: Number(updated.id),
          status: updated.status,
          adminNotes: updated.admin_notes ?? "",
        },
      });
    } catch (err) {
      log.error("Failed to update application", { error: err as Error });
      return res.status(500).json({ error: "Erreur lors de la mise à jour du dossier" });
    }
  }

  if (req.method === "DELETE") {
    try {
      const rawId = req.query.id ?? req.body?.id;
      const id = Number(rawId);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Identifiant de dossier invalide" });
      }

      const docsRes = await pool.query<{ storage_key: string }>(
        `SELECT storage_key FROM documents WHERE application_id = $1`,
        [id],
      );
      const storageKeys = docsRes.rows.map((r) => r.storage_key).filter(Boolean);

      const delRes = await pool.query(`DELETE FROM applications WHERE id = $1 RETURNING id`, [id]);
      if (delRes.rows.length === 0) {
        return res.status(404).json({ error: "Dossier introuvable" });
      }

      if (storageKeys.length > 0) {
        await pool.query(`DELETE FROM uploads WHERE id = ANY($1::text[])`, [storageKeys]).catch(() => {});
      }

      return res.status(200).json({ ok: true, deletedId: id });
    } catch (err) {
      log.error("Failed to delete application", { error: err as Error });
      return res.status(500).json({ error: "Erreur lors de la suppression du dossier" });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}

