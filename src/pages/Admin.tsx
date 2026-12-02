import { useCallback, useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Inbox,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Maximize2,
  Phone,
  RefreshCw,
  RotateCw,
  Search,
  ShieldCheck,
  Trash2,
  User,
  Wallet,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  AdminApiError,
  deleteAdminApplication,
  fetchAdminApplications,
  fetchAdminFileBlob,
  loginWithAdminCode,
  updateAdminApplication,
  type AdminApplication,
  type AdminDocument,
  type AdminStats,
  type ApplicationStatus,
} from "../lib/adminApi";

const SESSION_KEY = "creditplus-admin-token";
const LOCAL_KEY = "creditplus-admin-token-persist";

const STATUS_META: Record<
  ApplicationStatus,
  { label: string; badge: string; dot: string }
> = {
  received: {
    label: "Reçue",
    badge: "border-sky-200 bg-sky-50 text-sky-700",
    dot: "bg-sky-500",
  },
  in_review: {
    label: "En étude",
    badge: "border-amber-200 bg-amber-50 text-amber-700",
    dot: "bg-amber-500",
  },
  approved: {
    label: "Approuvée",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
    dot: "bg-emerald-500",
  },
  rejected: {
    label: "Refusée",
    badge: "border-rose-200 bg-rose-50 text-rose-700",
    dot: "bg-rose-500",
  },
};

const DOC_KIND_LABELS: Record<string, string> = {
  identity_recto: "Pièce d'identité (Recto)",
  identity_verso: "Pièce d'identité (Verso)",
  income: "Justificatif de revenus",
};

const PURPOSE_LABELS: Record<string, string> = {
  travaux: "Travaux & rénovation",
  auto: "Voiture / moto",
  regroupement: "Regroupement de crédits",
  etudes: "Études & formation",
  voyage: "Voyage & loisirs",
  sante: "Santé & imprévus",
  tresorerie: "Trésorerie",
  equipement: "Équipement & matériel",
  local: "Local commercial",
  stock: "Achat de stock",
  recrutement: "Recrutement",
  croissance: "Développement",
};

const EMPLOYMENT_LABELS: Record<string, string> = {
  cdi: "CDI",
  cdd: "CDD / Intérim",
  independant: "Indépendant",
  fonctionnaire: "Fonctionnaire",
  retraite: "Retraité",
  autre: "Autre situation",
};

function getStoredToken(): string {
  try {
    return sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(LOCAL_KEY) || "";
  } catch {
    return "";
  }
}

function saveStoredToken(token: string, remember: boolean) {
  try {
    sessionStorage.setItem(SESSION_KEY, token);
    if (remember) {
      localStorage.setItem(LOCAL_KEY, token);
    } else {
      localStorage.removeItem(LOCAL_KEY);
    }
  } catch {
    /* ignore */
  }
}

function clearStoredToken() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(LOCAL_KEY);
  } catch {
    /* ignore */
  }
}

function formatEur(n: number, decimals = 0): string {
  return n.toLocaleString("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

function statusInfo(status: string) {
  return (
    STATUS_META[status as ApplicationStatus] ?? {
      label: status,
      badge: "border-slate-200 bg-slate-50 text-slate-700",
      dot: "bg-slate-400",
    }
  );
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

function exportApplicationsCsv(apps: AdminApplication[]) {
  const headers = [
    "Référence",
    "Date",
    "Statut",
    "Type",
    "Profil",
    "Objet",
    "Montant",
    "Durée (mois)",
    "Mensualité",
    "TAEG (%)",
    "Civilité",
    "Prénom",
    "Nom",
    "Email",
    "Téléphone",
    "Naissance",
    "Pays",
    "Ville",
    "Emploi",
    "Ancienneté",
    "Revenus",
    "Charges",
    "Logement",
    "IBAN",
    "Nombre de pièces",
  ];
  const rows = apps.map((a) => [
    a.refNumber,
    formatDateTime(a.createdAt),
    statusInfo(a.status).label,
    a.kind,
    a.profile,
    PURPOSE_LABELS[a.purpose] ?? a.purpose,
    a.amount,
    a.months,
    a.monthly,
    a.taeg,
    a.civility,
    a.firstName,
    a.lastName,
    a.email,
    a.phone,
    a.birth,
    a.country,
    a.city,
    EMPLOYMENT_LABELS[a.employment] ?? a.employment,
    a.seniority,
    a.income,
    a.charges,
    a.housing,
    a.iban,
    a.documents.length,
  ]);
  const csv = "\uFEFF" + [headers, ...rows].map((r) => r.map(escapeCsvCell).join(";")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `creditplus-demandes-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

type LightboxState = {
  doc: AdminDocument;
  url: string;
} | null;

function DocumentCard({
  doc,
  token,
  onOpenLightbox,
}: {
  doc: AdminDocument;
  token: string;
  onOpenLightbox: (doc: AdminDocument, url: string) => void;
}) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const isImage = doc.mime.startsWith("image/");
  const isPdf = doc.mime === "application/pdf";

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setError(null);

    fetchAdminFileBlob(token, doc.storageKey)
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Fichier indisponible");
        setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [doc.storageKey, token]);

  const handleDownload = async () => {
    try {
      setDownloading(true);
      const blob = await fetchAdminFileBlob(token, doc.storageKey, true);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.originalName || `${doc.kind}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      /* fallback ignored */
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-nova-950">
          {isImage ? (
            <ImageIcon className="h-3.5 w-3.5 text-nova-600" />
          ) : (
            <FileText className="h-3.5 w-3.5 text-nova-600" />
          )}
          {DOC_KIND_LABELS[doc.kind] ?? doc.kind}
        </span>
        <span className="text-[11px] font-medium text-slate-500">{formatBytes(doc.size)}</span>
      </div>

      <div className="relative flex h-48 items-center justify-center bg-slate-100">
        {loading && (
          <div className="flex flex-col items-center gap-2 text-xs text-slate-500">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-nova-200 border-t-nova-600" />
            Chargement...
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center gap-1.5 px-4 text-center text-xs text-rose-600">
            <AlertCircle className="h-5 w-5" />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && objectUrl && isImage && (
          <button
            type="button"
            onClick={() => onOpenLightbox(doc, objectUrl)}
            className="group relative h-full w-full cursor-zoom-in overflow-hidden"
            title="Cliquer pour agrandir"
          >
            <img
              src={objectUrl}
              alt={doc.originalName}
              className="h-full w-full bg-slate-900/5 object-contain transition duration-200 group-hover:scale-[1.02]"
            />
            <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-lg bg-nova-950/80 px-2.5 py-1 text-[11px] font-semibold text-white opacity-90 backdrop-blur-xs transition group-hover:opacity-100">
              <Maximize2 className="h-3 w-3" /> Agrandir
            </span>
          </button>
        )}

        {!loading && !error && objectUrl && isPdf && (
          <div className="flex flex-col items-center gap-3 p-4 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <FileText className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs font-bold text-slate-700">Document PDF</p>
              <a
                href={objectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-nova-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-nova-700"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Ouvrir le PDF
              </a>
            </div>
          </div>
        )}

        {!loading && !error && objectUrl && !isImage && !isPdf && (
          <div className="flex flex-col items-center gap-2 p-4 text-center text-xs text-slate-600">
            <FileText className="h-8 w-8 text-slate-400" />
            <span>{doc.mime}</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5">
        <p className="truncate text-xs font-medium text-slate-600" title={doc.originalName}>
          {doc.originalName}
        </p>
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading || Boolean(error)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-nova-700 transition hover:bg-nova-50 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          {downloading ? "..." : "Télécharger"}
        </button>
      </div>
    </div>
  );
}

function LightboxModal({
  lightbox,
  onClose,
}: {
  lightbox: LightboxState;
  onClose: () => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    setZoom(1);
    setRotation(0);
  }, [lightbox]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, onClose]);

  if (!lightbox) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-slate-950/90 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">
            {DOC_KIND_LABELS[lightbox.doc.kind] ?? lightbox.doc.kind}
          </p>
          <p className="truncate text-xs text-slate-300">
            {lightbox.doc.originalName} · {formatBytes(lightbox.doc.size)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
            className="rounded-lg bg-white/10 p-2 hover:bg-white/20"
            title="Dézoomer"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="w-12 text-center text-xs font-bold">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
            className="rounded-lg bg-white/10 p-2 hover:bg-white/20"
            title="Zoomer"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="rounded-lg bg-white/10 p-2 hover:bg-white/20"
            title="Pivoter à 90°"
          >
            <RotateCw className="h-4 w-4" />
          </button>
          <a
            href={lightbox.url}
            download={lightbox.doc.originalName}
            className="inline-flex items-center gap-1.5 rounded-lg bg-mint-500 px-3 py-2 text-xs font-bold text-white hover:bg-mint-600"
          >
            <Download className="h-4 w-4" /> Télécharger
          </a>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 p-2 hover:bg-rose-500"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        className="flex flex-1 items-center justify-center overflow-auto p-6"
        onClick={onClose}
      >
        <img
          src={lightbox.url}
          alt={lightbox.doc.originalName}
          onClick={(e) => e.stopPropagation()}
          style={{
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
          }}
          className="max-h-[82vh] max-w-[90vw] rounded-xl object-contain shadow-2xl transition-transform duration-200"
        />
      </div>
    </div>
  );
}

function ApplicationDrawer({
  app,
  token,
  onClose,
  onUpdated,
  onDeleted,
  onOpenLightbox,
}: {
  app: AdminApplication;
  token: string;
  onClose: () => void;
  onUpdated: (id: number, patch: Partial<AdminApplication>) => void;
  onDeleted: (id: number) => void;
  onOpenLightbox: (doc: AdminDocument, url: string) => void;
}) {
  const [status, setStatus] = useState<ApplicationStatus>(
    (app.status as ApplicationStatus) || "received",
  );
  const [notes, setNotes] = useState(app.adminNotes || "");
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copiedIban, setCopiedIban] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    setFeedback(null);
    setError(null);
  }, [app.id]);

  useEffect(() => {
    setStatus((app.status as ApplicationStatus) || "received");
    setNotes(app.adminNotes || "");
  }, [app.id, app.status, app.adminNotes]);

  const handleStatusChange = async (nextStatus: ApplicationStatus) => {
    setStatus(nextStatus);
    setSavingStatus(true);
    setError(null);
    setFeedback(null);
    try {
      await updateAdminApplication(token, { id: app.id, status: nextStatus });
      onUpdated(app.id, { status: nextStatus });
      setFeedback("Statut mis à jour.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de mise à jour");
    } finally {
      setSavingStatus(false);
    }
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    setError(null);
    setFeedback(null);
    try {
      await updateAdminApplication(token, { id: app.id, adminNotes: notes });
      onUpdated(app.id, { adminNotes: notes });
      setFeedback("Note interne enregistrée.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur d'enregistrement");
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      await deleteAdminApplication(token, app.id);
      onDeleted(app.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de la suppression");
      setDeleting(false);
    }
  };

  const debtRatio = app.income > 0 ? Math.round(((app.monthly + app.charges) / app.income) * 100) : null;
  const st = statusInfo(status);
  const cleanPhone = app.phone.replace(/[^\d+]/g, "");
  const waPhone = cleanPhone.replace(/^\+/, "");

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-4xl flex-col bg-slate-50 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-lg bg-nova-50 px-2.5 py-1 font-mono text-xs font-extrabold text-nova-700">
                {app.refNumber}
              </span>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${st.badge}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                {st.label}
              </span>
              <span className="text-xs text-slate-400">Reçu le {formatDateTime(app.createdAt)}</span>
            </div>
            <h2 className="mt-1.5 text-xl font-extrabold text-nova-950">
              {app.civility} {app.firstName} {app.lastName}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={`mailto:${app.email}?subject=${encodeURIComponent(`CreditoPlus — Votre dossier ${app.refNumber}`)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Mail className="h-3.5 w-3.5 text-nova-600" /> Email
            </a>
            <a
              href={`tel:${cleanPhone}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Phone className="h-3.5 w-3.5 text-nova-600" /> Appeler
            </a>
            {waPhone && (
              <a
                href={`https://wa.me/${waPhone}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Fermer le dossier"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-bold tracking-wider text-slate-500 uppercase">Statut :</span>
              {(["received", "in_review", "approved", "rejected"] as ApplicationStatus[]).map((key) => {
                const active = status === key;
                const meta = STATUS_META[key];
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={savingStatus}
                    onClick={() => handleStatusChange(key)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? `${meta.badge} ring-2 ring-nova-200`
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                    {meta.label}
                  </button>
                );
              })}
            </div>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Supprimer
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-rose-600">Confirmer ?</span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {deleting ? "Suppression..." : "Oui, supprimer"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Annuler
                </button>
              </div>
            )}
          </div>

          {feedback && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> {feedback}
            </div>
          )}
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-nova-950">
                <ImageIcon className="h-4 w-4 text-nova-600" />
                Images et justificatifs renseignés ({app.documents.length})
              </h3>
              <span className="text-xs text-slate-400">Cliquez sur une image pour l'agrandir</span>
            </div>

            {app.documents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                Aucune image ou pièce justificative n'a été envoyée avec ce formulaire.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {app.documents.map((doc) => (
                  <DocumentCard
                    key={doc.id}
                    doc={doc}
                    token={token}
                    onOpenLightbox={onOpenLightbox}
                  />
                ))}
              </div>
            )}
          </section>

          <div className="grid gap-5 md:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-nova-950">
                <Wallet className="h-4 w-4 text-mint-600" /> Détails du prêt demandé
              </h3>
              <dl className="divide-y divide-slate-100 text-sm">
                {[
                  ["Type", app.kind === "personnel" ? "Prêt personnel" : "Prêt professionnel"],
                  ["Profil", app.profile === "prestige" ? "Prestige" : "Particuliers"],
                  ["Objet", PURPOSE_LABELS[app.purpose] ?? app.purpose],
                  ["Montant", formatEur(app.amount)],
                  ["Durée", `${app.months} mois`],
                  ["Mensualité estimée", formatEur(app.monthly, 2)],
                  ["TANN", `${app.tann.toLocaleString("fr-FR", { minimumFractionDigits: 3 })} %`],
                  ["TAEG", `${app.taeg.toLocaleString("fr-FR", { minimumFractionDigits: 1 })} %`],
                  ["MTIC", formatEur(app.mtic, 2)],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 py-2">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="text-right font-bold text-nova-950">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-nova-950">
                <User className="h-4 w-4 text-nova-600" /> Identité & Coordonnées
              </h3>
              <dl className="divide-y divide-slate-100 text-sm">
                {[
                  ["Civilité", app.civility],
                  ["Prénom", app.firstName],
                  ["Nom", app.lastName],
                  ["Date de naissance", app.birth],
                  ["Email", app.email],
                  ["Téléphone", app.phone],
                  ["Ville", app.city],
                  ["Pays", app.country],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 py-2">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="break-all text-right font-bold text-nova-950">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-nova-950">
                <MapPin className="h-4 w-4 text-nova-600" /> Situation professionnelle & financière
              </h3>
              <dl className="divide-y divide-slate-100 text-sm">
                {[
                  ["Emploi", EMPLOYMENT_LABELS[app.employment] ?? app.employment],
                  ["Ancienneté", app.seniority],
                  ["Revenu net mensuel", formatEur(app.income)],
                  ["Charges mensuelles", formatEur(app.charges)],
                  ["Taux d'endettement", debtRatio !== null ? `${debtRatio} %` : "—"],
                  ["Logement", app.housing],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 py-2">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="text-right font-bold text-nova-950">{v}</dd>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-slate-500">IBAN</dt>
                  <dd className="flex items-center gap-2 text-right font-mono text-xs font-bold text-nova-950">
                    <span>{app.iban || "Non fourni"}</span>
                    {app.iban && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(app.iban);
                          setCopiedIban(true);
                          setTimeout(() => setCopiedIban(false), 1500);
                        }}
                        className="rounded-md border border-slate-200 p-1 text-slate-500 hover:bg-slate-100"
                        title="Copier l'IBAN"
                      >
                        {copiedIban ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      </button>
                    )}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-nova-950">
                  <ShieldCheck className="h-4 w-4 text-mint-600" /> Consentements & Notes
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                    <span className="font-medium text-slate-600">Consentement RGPD</span>
                    <span className={`font-bold ${app.consent ? "text-emerald-600" : "text-rose-600"}`}>
                      {app.consent ? "Accepté" : "Non accepté"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                    <span className="font-medium text-slate-600">Suivi & offres par email</span>
                    <span className={`font-bold ${app.marketing ? "text-emerald-600" : "text-slate-500"}`}>
                      {app.marketing ? "Accepté" : "Refusé"}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="admin-notes" className="mb-1.5 block text-xs font-bold text-slate-600">
                  Notes internes administrateur
                </label>
                <textarea
                  id="admin-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observations sur le dossier, justificatifs vérifiés, relances..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-nova-950 outline-none focus:border-nova-500 focus:bg-white focus:ring-2 focus:ring-nova-100"
                />
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={savingNotes}
                    onClick={handleSaveNotes}
                    className="rounded-xl bg-nova-600 px-4 py-2 text-xs font-bold text-white hover:bg-nova-700 disabled:opacity-50"
                  >
                    {savingNotes ? "Enregistrement..." : "Enregistrer la note"}
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Admin() {
  const [token, setToken] = useState<string>(() => getStoredToken());
  const [tokenInput, setTokenInput] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [remember, setRemember] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [applications, setApplications] = useState<AdminApplication[]>([]);
  const [stats, setStats] = useState<AdminStats>({
    totalAll: 0,
    received: 0,
    inReview: 0,
    approved: 0,
    rejected: 0,
    totalAmount: 0,
    withDocuments: 0,
  });
  const [totalFiltered, setTotalFiltered] = useState(0);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [lightbox, setLightbox] = useState<LightboxState>(null);

  const selectedApp = useMemo(
    () => applications.find((a) => a.id === selectedId) ?? null,
    [applications, selectedId],
  );

  const loadApplications = useCallback(
    async (activeToken: string, opts?: { status?: string; kind?: string; q?: string }) => {
      if (!activeToken) return;
      setLoading(true);
      setFetchError(null);
      try {
        const res = await fetchAdminApplications(activeToken, {
          status: opts?.status ?? statusFilter,
          kind: opts?.kind ?? kindFilter,
          q: opts?.q ?? searchQuery,
          limit: 100,
        });
        setApplications(res.applications);
        setTotalFiltered(res.total);
        setStats(res.stats);
      } catch (err) {
        if (err instanceof AdminApiError && err.status === 401) {
          clearStoredToken();
          setToken("");
          setAuthError("Session expirée ou code administrateur invalide.");
        } else {
          setFetchError(err instanceof Error ? err.message : "Erreur de chargement");
        }
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, kindFilter, searchQuery],
  );

  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(() => {
      loadApplications(token);
    }, 180);
    return () => clearTimeout(timer);
  }, [token, statusFilter, kindFilter, searchQuery, loadApplications]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = tokenInput.trim();
    if (!trimmed) {
      setAuthError("Veuillez saisir le code administrateur.");
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const session = await loginWithAdminCode(trimmed);
      const res = await fetchAdminApplications(session.token, { limit: 100 });
      saveStoredToken(session.token, remember);
      setToken(session.token);
      setApplications(res.applications);
      setTotalFiltered(res.total);
      setStats(res.stats);
      setTokenInput("");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Connexion impossible");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    clearStoredToken();
    setToken("");
    setApplications([]);
    setSelectedId(null);
    setLightbox(null);
  };

  const handleAppUpdated = (id: number, patch: Partial<AdminApplication>) => {
    setApplications((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
    if (patch.status) {
      loadApplications(token);
    }
  };

  const handleAppDeleted = (id: number) => {
    setSelectedId(null);
    setApplications((prev) => prev.filter((a) => a.id !== id));
    loadApplications(token);
  };

  if (!token) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-5 py-12">
        <Helmet>
          <title>Connexion Admin · CreditoPlus</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>

        <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
          <div className="bg-gradient-to-br from-nova-950 to-nova-700 px-8 py-7 text-white">
            <div className="flex items-center gap-3">
              <img
                src="images/creditplus-logo.webp"
                alt="CreditoPlus"
                className="h-10 w-10 rounded-xl bg-white/10 object-contain p-1"
              />
              <div>
                <p className="text-lg font-extrabold tracking-tight">
                  Credit<span className="text-mint-400">Plus</span>
                </p>
                <p className="text-xs font-medium text-nova-200">Espace Administrateur</p>
              </div>
            </div>
            <h1 className="mt-5 text-2xl font-extrabold">Accès aux dossiers clients</h1>
            <p className="mt-1.5 text-sm text-nova-200">
              Consultez tous les formulaires envoyés ainsi que les pièces d'identité et justificatifs.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5 p-8">
            <div>
              <label htmlFor="admin-token" className="mb-1.5 block text-sm font-bold text-slate-700">
                Code d'accès administrateur
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-token"
                  type={showToken ? "text" : "password"}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Entrez votre code secret"
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pr-11 pl-10 text-sm font-medium text-nova-950 outline-none focus:border-nova-500 focus:ring-4 focus:ring-nova-100"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((s) => !s)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label={showToken ? "Masquer" : "Afficher"}
                >
                  {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-4 w-4 rounded accent-nova-600"
              />
              Mémoriser la connexion sur cet appareil
            </label>

            {authError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-nova-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-nova-600/25 transition hover:bg-nova-700 disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              {authLoading ? "Vérification..." : "Accéder à l'espace admin"}
            </button>

            <div className="border-t border-slate-100 pt-4 text-center">
              <a href="index.html" className="text-xs font-semibold text-slate-500 hover:text-nova-700">
                ← Retour au site public
              </a>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <Helmet>
        <title>Espace Admin · CreditoPlus</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <a href="index.html" className="flex items-center gap-2.5">
              <img
                src="images/creditplus-logo.webp"
                alt="CreditoPlus"
                className="h-9 w-9 rounded-xl object-contain"
              />
              <span className="text-lg font-extrabold tracking-tight text-nova-950">
                Credit<span className="text-mint-500">Plus</span>
              </span>
            </a>
            <span className="rounded-full border border-nova-200 bg-nova-50 px-3 py-0.5 text-xs font-bold text-nova-700">
              Administration
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadApplications(token)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Actualiser
            </button>
            <button
              type="button"
              onClick={() => exportApplicationsCsv(applications)}
              disabled={applications.length === 0}
              className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 sm:inline-flex"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Déconnexion
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-5 py-7 sm:px-8">
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Total formulaires</span>
              <Inbox className="h-4 w-4 text-nova-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-nova-950">{stats.totalAll}</p>
            <p className="mt-1 text-xs text-slate-400">Montant : {formatEur(stats.totalAmount)}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Reçues</span>
              <Clock3 className="h-4 w-4 text-sky-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-sky-700">{stats.received}</p>
            <p className="mt-1 text-xs text-slate-400">À traiter</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>En étude</span>
              <FileCheck2 className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-amber-700">{stats.inReview}</p>
            <p className="mt-1 text-xs text-slate-400">Analyse en cours</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Approuvées</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-emerald-700">{stats.approved}</p>
            <p className="mt-1 text-xs text-slate-400">Refusées : {stats.rejected}</p>
          </div>

          <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-1">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Avec images / PDF</span>
              <ImageIcon className="h-4 w-4 text-mint-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-mint-600">{stats.withDocuments}</p>
            <p className="mt-1 text-xs text-slate-400">Dossiers avec justificatifs</p>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher par référence (NOVA-...), nom, email, téléphone, ville..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-nova-950 outline-none focus:border-nova-500 focus:bg-white focus:ring-2 focus:ring-nova-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              ["all", "Tous statuts"],
              ["received", "Reçues"],
              ["in_review", "En étude"],
              ["approved", "Approuvées"],
              ["rejected", "Refusées"],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                  statusFilter === val
                    ? "bg-nova-600 text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}

            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              aria-label="Filtrer par type de prêt"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-nova-500"
            >
              <option value="all">Tous types</option>
              <option value="personnel">Prêt personnel</option>
              <option value="professionnel">Prêt professionnel</option>
            </select>
          </div>
        </section>

        {fetchError && (
          <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-sm font-semibold text-rose-700">
            <XCircle className="h-5 w-5 shrink-0" />
            {fetchError}
          </div>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-extrabold text-nova-950">
              Formulaires clients ({totalFiltered})
            </h2>
            {loading && <span className="text-xs font-medium text-slate-400">Chargement...</span>}
          </div>

          {!loading && applications.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Inbox className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-bold text-slate-700">Aucun dossier trouvé</p>
              <p className="mt-1 text-xs text-slate-500">
                Modifiez vos filtres ou attendez qu'un client envoie un formulaire depuis le site.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">Référence & Date</th>
                    <th className="px-5 py-3.5">Client</th>
                    <th className="px-5 py-3.5">Financement</th>
                    <th className="px-5 py-3.5">Pièces & Images</th>
                    <th className="px-5 py-3.5">Statut</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {applications.map((app) => {
                    const st = statusInfo(app.status);
                    return (
                      <tr
                        key={app.id}
                        onClick={() => setSelectedId(app.id)}
                        className="cursor-pointer transition hover:bg-nova-50/40"
                      >
                        <td className="px-5 py-4 align-top">
                          <span className="inline-block rounded-md bg-nova-50 px-2 py-0.5 font-mono text-xs font-extrabold text-nova-700">
                            {app.refNumber}
                          </span>
                          <p className="mt-1 text-xs text-slate-400">{formatDateTime(app.createdAt)}</p>
                        </td>

                        <td className="px-5 py-4 align-top">
                          <p className="font-bold text-nova-950">
                            {app.civility} {app.firstName} {app.lastName}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">{app.email}</p>
                          <p className="text-xs text-slate-400">
                            {app.phone} · {app.city}, {app.country}
                          </p>
                        </td>

                        <td className="px-5 py-4 align-top">
                          <p className="font-extrabold text-nova-950">{formatEur(app.amount)}</p>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {app.months} mois · {formatEur(app.monthly, 2)}/mois
                          </p>
                          <p className="text-xs text-slate-400">
                            {app.kind === "personnel" ? "Personnel" : "Professionnel"} ·{" "}
                            {PURPOSE_LABELS[app.purpose] ?? app.purpose}
                          </p>
                        </td>

                        <td className="px-5 py-4 align-top">
                          {app.documents.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {app.documents.map((d) => (
                                <span
                                  key={d.id}
                                  className="inline-flex items-center gap-1 rounded-lg border border-mint-500/30 bg-mint-500/10 px-2 py-0.5 text-[11px] font-bold text-mint-600"
                                >
                                  {d.mime.startsWith("image/") ? (
                                    <ImageIcon className="h-3 w-3" />
                                  ) : (
                                    <FileText className="h-3 w-3" />
                                  )}
                                  {d.kind === "identity_recto"
                                    ? "ID Recto"
                                    : d.kind === "identity_verso"
                                      ? "ID Verso"
                                      : "Revenus"}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Aucune</span>
                          )}
                        </td>

                        <td className="px-5 py-4 align-top">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${st.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {st.label}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-right align-top">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedId(app.id);
                            }}
                            className="inline-flex items-center gap-1 rounded-xl bg-nova-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-nova-700"
                          >
                            <Eye className="h-3.5 w-3.5" /> Consulter
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {selectedApp && (
        <ApplicationDrawer
          app={selectedApp}
          token={token}
          onClose={() => setSelectedId(null)}
          onUpdated={handleAppUpdated}
          onDeleted={handleAppDeleted}
          onOpenLightbox={(doc, url) => setLightbox({ doc, url })}
        />
      )}

      <LightboxModal lightbox={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
}
