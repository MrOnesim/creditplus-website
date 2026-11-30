export type DocKind = "identity_recto" | "identity_verso" | "income";

export type ApiFile = { kind: DocKind; name: string; type: string; size: number };

export type UploadTarget = { kind: DocKind; key: string; url: string; name: string };

export type ApplicationPayload = {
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
  firstName: string;
  lastName: string;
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
  iban?: string;
  consent: boolean;
  marketing: boolean;
  documents: { kind: DocKind; key: string; name: string; mime: string; size: number }[];
};

export type CreateApplicationResponse = { id: number; refNumber: string };

const base = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/+$/, "") ?? "";

export const apiEnabled = base.length > 0;

async function readJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = "";
    try {
      const body = (await res.json()) as { error?: string };
      detail = body.error ?? "";
    } catch {
      /* ignore */
    }
    throw new Error(`API error ${res.status}${detail ? `: ${detail}` : ""}`);
  }
  return res.json() as Promise<T>;
}

export async function requestUploadUrls(files: ApiFile[]): Promise<UploadTarget[]> {
  const res = await fetch(`${base}/api/upload-urls`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ files }),
  });
  const data = await readJson<{ uploads: UploadTarget[] }>(res);
  return data.uploads;
}

export async function uploadToStorage(target: UploadTarget, file: File): Promise<void> {
  const res = await fetch(target.url, {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!res.ok) throw new Error(`Upload failed (${res.status})`);
}

export async function submitApplication(payload: ApplicationPayload): Promise<CreateApplicationResponse> {
  const res = await fetch(`${base}/api/applications`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return readJson<CreateApplicationResponse>(res);
}
