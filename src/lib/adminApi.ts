export type ApplicationStatus = "received" | "in_review" | "approved" | "rejected";

export type AdminDocument = {
  id: number;
  kind: "identity_recto" | "identity_verso" | "income" | string;
  originalName: string;
  storageKey: string;
  mime: string;
  size: number;
  createdAt: string;
};

export type AdminApplication = {
  id: number;
  refNumber: string;
  status: ApplicationStatus | string;
  kind: "personnel" | "professionnel" | string;
  profile: "particuliers" | "prestige" | string;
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
  iban: string;
  consent: boolean;
  marketing: boolean;
  adminNotes: string;
  createdAt: string;
  documents: AdminDocument[];
};

export type AdminStats = {
  totalAll: number;
  received: number;
  inReview: number;
  approved: number;
  rejected: number;
  totalAmount: number;
  withDocuments: number;
};

export type AdminApplicationsResponse = {
  applications: AdminApplication[];
  total: number;
  limit: number;
  offset: number;
  stats: AdminStats;
};

const base = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/+$/, "") ?? "";

export class AdminApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function parseError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    if (body?.error) return body.error;
  } catch {
    /* ignore */
  }
  return `Erreur HTTP ${res.status}`;
}

export async function loginWithAdminCode(code: string): Promise<{ token: string; expiresAt: string }> {
  const res = await fetch(`${base}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });

  if (!res.ok) {
    throw new AdminApiError(res.status, await parseError(res));
  }
  return res.json() as Promise<{ token: string; expiresAt: string }>;
}

export async function fetchAdminApplications(
  token: string,
  params: {
    status?: string;
    kind?: string;
    q?: string;
    limit?: number;
    offset?: number;
  } = {},
): Promise<AdminApplicationsResponse> {
  const qs = new URLSearchParams();
  if (params.status && params.status !== "all") qs.set("status", params.status);
  if (params.kind && params.kind !== "all") qs.set("kind", params.kind);
  if (params.q && params.q.trim()) qs.set("q", params.q.trim());
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.offset) qs.set("offset", String(params.offset));

  const query = qs.toString();
  const res = await fetch(`${base}/api/admin/applications${query ? `?${query}` : ""}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new AdminApiError(res.status, await parseError(res));
  }
  return res.json() as Promise<AdminApplicationsResponse>;
}

export async function updateAdminApplication(
  token: string,
  payload: { id: number; status?: ApplicationStatus; adminNotes?: string },
): Promise<{ ok: true; application: { id: number; status: string; adminNotes: string } }> {
  const res = await fetch(`${base}/api/admin/applications`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new AdminApiError(res.status, await parseError(res));
  }
  return res.json();
}

export async function deleteAdminApplication(token: string, id: number): Promise<{ ok: true; deletedId: number }> {
  const res = await fetch(`${base}/api/admin/applications?id=${encodeURIComponent(String(id))}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new AdminApiError(res.status, await parseError(res));
  }
  return res.json();
}

export async function fetchAdminFileBlob(token: string, storageKey: string, download = false): Promise<Blob> {
  const qs = new URLSearchParams({ key: storageKey });
  if (download) qs.set("download", "1");

  const res = await fetch(`${base}/api/admin/file?${qs.toString()}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new AdminApiError(res.status, await parseError(res));
  }
  return res.blob();
}

