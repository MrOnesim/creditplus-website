import { z } from "zod";

const DOC_KINDS = ["identity_recto", "identity_verso", "income"] as const;

export const FILE_TYPES = ["image/jpeg", "image/png", "application/pdf"] as const;

export const MAX_FILE_SIZE = 4 * 1024 * 1024;

const fileMeta = z.object({
  kind: z.enum(DOC_KINDS),
  name: z.string().min(1).max(120),
  type: z.enum(FILE_TYPES),
  size: z.number().int().positive().max(MAX_FILE_SIZE),
});

export const uploadRequestSchema = z.object({
  files: z.array(fileMeta).min(1).max(3),
});

export const applicationSchema = z.object({
  kind: z.enum(["personnel", "professionnel"]),
  profile: z.enum(["particuliers", "prestige"]),
  purpose: z.string().min(1).max(60),
  amount: z.number().int().min(3000).max(95000),
  months: z.number().int().min(18).max(84),
  monthly: z.number().positive(),
  tann: z.number().positive(),
  taeg: z.number().positive(),
  mtic: z.number().positive(),
  civility: z.enum(["Mme", "M.", "Autre"]),
  firstName: z.string().min(2).max(80),
  lastName: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().min(8).max(20),
  birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  country: z.string().min(2).max(60),
  city: z.string().min(2).max(80),
  employment: z.string().min(1).max(40),
  seniority: z.string().min(1).max(40),
  income: z.number().int().min(0),
  charges: z.number().int().min(0).default(0),
  housing: z.string().min(1).max(40),
  iban: z.string().max(40).optional().or(z.literal("")),
  consent: z.literal(true),
  marketing: z.boolean(),
  documents: z
    .array(
      z.object({
        kind: z.enum(DOC_KINDS),
        key: z.string().min(1).max(300),
        name: z.string().min(1).max(120),
        mime: z.enum(FILE_TYPES),
        size: z.number().int().positive(),
      }),
    )
    .max(3),
});

export type ApplicationInput = z.infer<typeof applicationSchema>;
