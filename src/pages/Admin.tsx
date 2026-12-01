import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import {
  Lock,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  FileText,
  Eye,
  Download,
  Phone,
  Mail,
  MapPin,
  Briefcase,
  Wallet,
  Home as HomeIcon,
  Calendar,
  CreditCard,
  User,
  ChevronRight,
  X,
  Inbox,
  TrendingUp,
  Users,
  CheckCircle2,
  Clock3,
  AlertCircle,
  Building2,
  ArrowLeft,
} from "lucide-react";

const base = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/+$/, "") ?? "";

type Application = {
  id: number;
  ref_number: string;
  status: string;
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
  first_name: string;
  last_name: string;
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
  iban: string | null;
  consent: boolean;
  marketing: boolean;
  created_at: string;
  documents: { id?: number; kind: string; original_name: string; storage_key: string; mime: string; size: number; url?: string | null }[];
};

type Stats = {
  total: number;
  today: number;
  thisWeek: number;
  thisMonth: number;
  byKind: { personnel: number; professionnel: number };
  byStatus: Record<string, number>;
  avgAmount: number;
  avgMonthly: number;
  conversionFunnel: { started: number; completed: number; withDocuments: number };
};

const TOKEN_KEY = "creditplus_admin_token";

function getToken(): string | null { return sessionStorage.getItem(TOKEN_KEY); }
function setToken(t: string) { sessionStorage.setItem(TOKEN_KEY, t); }
function clearToken() { sessionStorage.removeItem(TOKEN_KEY); }

const statusConfig: Record<string, { label: string; color: string }> = {
  received:   { label: "Recibido",    color: "bg-blue-50 text-blue-700 ring-1 ring-blue-200" },
  pending:    { label: "Pendiente",   color: "bg-slate-50 text-slate-700 ring-1 ring-slate-200" },
  reviewing:  { label: "En revisión", color: "bg-amber-50 text-amber-700 ring-1 ring-amber-200" },
  approved:   { label: "Aprobado",    color: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" },
  rejected:   { label: "Rechazado",   color: "bg-rose-50 text-rose-700 ring-1 ring-rose-200" },
  completed:  { label: "Completado",  color: "bg-mint-50 text-mint-700 ring-1 ring-mint-200" },
  cancelled:  { label: "Cancelado",   color: "bg-slate-100 text-slate-500 ring-1 ring-slate-200" },
};

const FILE_KIND_LABEL: Record<string, string> = {
  identity_recto: "ID anverso",
  identity_verso: "ID reverso",
  income: "Justificante ingresos",
};

function purposeLabel(id: string) { return id; }
function employmentLabel(id: string) {
  const map: Record<string, string> = { cdi: "CDI", cdd: "CDD", independant: "Independiente", fonctionnaire: "Funcionario", retraite: "Jubilado", autre: "Otro" };
  return map[id] || id;
}
function formatDate(iso: string) {
  try { return new Date(iso).toLocaleString("es-SV", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
  catch { return iso; }
}

export default function Admin() {
  const [token, setTokenState] = useState<string | null>(getToken());
  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [apps, setApps] = useState<Application[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const authHeaders = { Authorization: `Bearer ${token}` };

  const load = async (t: string, p = 1) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ route: "applications", page: String(p), limit: "20" });
      if (statusFilter) params.set("status", statusFilter);
      if (search) params.set("search", search);
      const res = await fetch(`${base}/api/admin?${params}`, { headers: { Authorization: `Bearer ${t}` } });
      if (res.status === 401) { clearToken(); setTokenState(null); setApps(null); return; }
      if (!res.ok) throw new Error("Error de red");
      const data = await res.json();
      setApps(data.data || []);
      setTotal(data.pagination?.total ?? 0);
      setTotalPages(data.pagination?.totalPages ?? 1);
      setPage(p);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async (t: string) => {
    try {
      const res = await fetch(`${base}/api/admin?route=stats`, { headers: { Authorization: `Bearer ${t}` } });
      if (res.ok) setStats(await res.json());
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    if (token) { load(token, 1); loadStats(token); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (token) load(token, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError(null);
    try {
      // Verify token by calling stats endpoint
      const res = await fetch(`${base}/api/admin?route=stats`, { headers: { Authorization: `Bearer ${loginInput.trim()}` } });
      if (!res.ok) throw new Error("Token inválido");
      setToken(loginInput.trim());
      setTokenState(loginInput.trim());
      setPassword("");
    } catch (err) {
      setLoginError(String(err));
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    clearToken();
    setTokenState(null);
    setApps(null);
    setStats(null);
  };

  const goBack = () => { window.location.href = "/"; };

  const updateStatus = async (id: number, status: string) => {
    try {
      const res = await fetch(`${base}/api/admin?route=status&id=${id}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) { load(token!, page); loadStats(token!); }
    } catch (e) { console.error(e); }
  };

  // Auto-open dossier from URL ?ref=
  useEffect(() => {
    if (!token || !apps || apps.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (!ref) return;
    const found = apps.find((a) => a.ref_number === ref);
    if (found) {
      // scroll to the card
      const el = document.getElementById(`app-${found.id}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [token, apps]);

  // ---- Login screen ----
  if (!token) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-nova-950 via-nova-900 to-nova-800 text-white flex flex-col font-sans">
        <Helmet>
          <title>Administración · CreditPlus</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <main className="flex-1 flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-md">
            <div className="text-center mb-8">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-mint-500 shadow-lg shadow-mint-500/30">
                <ShieldCheck className="h-8 w-8 text-nova-950" />
              </span>
              <h1 className="mt-5 text-2xl font-extrabold text-white">CreditPlus</h1>
              <p className="mt-1 text-sm text-white/60">Panel de administración</p>
            </div>
            <form onSubmit={handleLogin} className="rounded-3xl bg-white/95 p-8 shadow-2xl backdrop-blur space-y-4">
              <div>
                <label htmlFor="admin-password" className="block text-sm font-bold text-nova-950 mb-1.5">
                  Token de administrador
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="admin-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Pega tu ADMIN_TOKEN aquí"
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm font-medium outline-none transition focus:border-nova-500 focus:bg-white focus:ring-4 focus:ring-nova-100"
                  />
                </div>
              </div>
              {loginError && (
                <p className="flex items-center gap-2 text-sm font-semibold text-rose-500">
                  <AlertCircle className="h-4 w-4" /> {loginError}
                </p>
              )}
              <button
                type="submit"
                disabled={loggingIn || !password}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-nova-600 px-6 py-3.5 font-bold text-white shadow-lg shadow-nova-600/25 transition hover:bg-nova-700 disabled:opacity-50"
              >
                <Lock className="h-4 w-4" /> {loggingIn ? "Accediendo…" : "Acceder"}
              </button>
            </form>
            <p className="mt-6 text-center text-xs text-white/40">
              Acceso restringido · CreditPlus El Salvador
            </p>
          </div>
        </main>
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    received:   "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
    pending:    "bg-slate-50 text-slate-700 ring-1 ring-slate-200",
    reviewing:  "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    approved:   "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    rejected:   "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
    completed:  "bg-mint-50 text-mint-700 ring-1 ring-mint-200",
    cancelled:  "bg-slate-100 text-slate-500 ring-1 ring-slate-200",
  };

  return (
    <div className="min-h-screen bg-cream text-slate-900 flex flex-col font-sans">
      <Helmet>
        <title>Administración · CreditPlus</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl overflow-hidden shadow-sm ring-2 ring-mint-500/20 bg-nova-600 flex items-center justify-center shrink-0">
                <img src="/images/creditplus-logo.webp" alt="CreditPlus" className="w-full h-full object-cover" />
              </div>
              <div>
                <span className="font-black text-xl tracking-tight text-slate-900">
                  Credit<span className="text-mint-500">Plus</span>{' '}
                  <span className="text-sm font-semibold text-slate-500">· Panel admin</span>
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {stats && (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-nova-50 text-nova-700 text-xs font-bold">
                  <Users className="w-3.5 h-3.5" /> {stats.total} expedientes
                </span>
              )}
              <button
                type="button"
                onClick={() => token && load(token, page)}
                disabled={loading}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Actualizar
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Salir
              </button>
              <a
                href="/"
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Sitio
              </a>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        {/* Stats cards */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold">Total</span>
                <Users className="w-4 h-4 text-nova-400" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-1">{stats.total}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold">Hoy</span>
                <TrendingUp className="w-4 h-4 text-mint-500" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-1">{stats.today}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold">Esta semana</span>
                <Clock3 className="w-4 h-4 text-amber-500" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-1">{stats.thisWeek}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold">Monto promedio</span>
                <CreditCard className="w-4 h-4 text-nova-400" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-1">${stats.avgAmount.toLocaleString("es-SV")}</p>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && load(token!, 1)}
              placeholder="Buscar por nombre, email, teléfono, ref, ciudad…"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none shadow-sm transition focus:border-nova-500 focus:ring-4 focus:ring-nova-100"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium shadow-sm outline-none transition focus:border-nova-500 focus:ring-4 focus:ring-nova-100"
          >
            <option value="">Todos los estados</option>
            <option value="received">Recibido</option>
            <option value="reviewing">En revisión</option>
            <option value="approved">Aprobado</option>
            <option value="rejected">Rechazado</option>
            <option value="completed">Completado</option>
            <option value="cancelled">Cancelado</option>
          </select>
          <button
            onClick={() => load(token!, 1)}
            className="rounded-xl bg-nova-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-nova-700"
          >
            Filtrar
          </button>
        </div>

        {error && (
          <div className="mb-4 p-4 bg-rose-50 border border-rose-200 rounded-2xl text-sm text-rose-700">
            {error}
          </div>
        )}

        {loading && !apps && (
          <div className="flex items-center justify-center py-20">
            <RefreshCw className="w-6 h-6 animate-spin text-nova-400" />
          </div>
        )}

        {apps !== null && apps.length === 0 && (
          <div className="bg-white rounded-3xl border border-slate-200/90 p-12 text-center shadow-sm">
            <Inbox className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm text-slate-500">
              No hay expedientes por el momento. Aparecerán aquí después de validar el formulario.
            </p>
          </div>
        )}

        {apps?.map((app) => {
          const country = { name: app.country, currencySymbol: "$" };
          return (
            <div key={app.id} id={`app-${app.id}`} className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-sm mb-4 hover:shadow-md transition-shadow">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="font-mono text-sm font-black text-nova-700 bg-nova-50 border border-nova-200 rounded-lg px-2.5 py-1">
                    {app.ref_number}
                  </span>
                  <span className="text-xs text-slate-500">{formatDate(app.created_at)}</span>
                  <span className="text-xs font-bold text-slate-600 bg-slate-100 rounded-full px-2.5 py-1">
                    {app.kind === 'professionnel' ? <Building2 className="w-3 h-3 inline mr-1" /> : <User className="w-3 h-3 inline mr-1" />}
                    {app.kind === 'professionnel' ? 'Profesional' : 'Personal'}
                  </span>
                  <select
                    value={app.status}
                    onChange={(e) => updateStatus(app.id, e.target.value)}
                    className="text-xs font-bold rounded-full px-2.5 py-1 border border-slate-200 bg-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-nova-500/40"
                  >
                    {Object.entries(statusConfig).map(([key, cfg]) => (
                      <option key={key} value={key}>{cfg.label}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById(`detail-${app.id}`);
                    if (el) el.classList.toggle("hidden");
                  }}
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-nova-700 transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Detalle
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 py-4 text-sm">
                <div>
                  <span className="block text-[11px] text-slate-500 font-semibold">Solicitante</span>
                  <span className="font-bold text-slate-900">{app.civility} {app.first_name} {app.last_name}</span>
                  <span className="block text-xs text-slate-600">{app.email}</span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500 font-semibold">Residencia</span>
                  <span className="font-bold text-slate-900">{app.city}</span>
                  <span className="block text-xs text-slate-600">{app.country}</span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500 font-semibold">Monto</span>
                  <span className="font-black text-nova-700">${Number(app.amount).toLocaleString("es-SV")}</span>
                  <span className="block text-xs text-slate-600">{app.months} meses</span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500 font-semibold">Objeto</span>
                  <span className="font-bold text-slate-900">{app.purpose}</span>
                  <span className="block text-xs text-slate-600">{employmentLabel(app.employment)}</span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500 font-semibold">Ingresos</span>
                  <span className="font-bold text-slate-900">{app.income ? `$${Number(app.income).toLocaleString("es-SV")}` : '—'}</span>
                  <span className="block text-xs text-slate-600">{app.phone}</span>
                </div>
              </div>

              {app.documents && app.documents.length > 0 && (
                <div className="pt-4 border-t border-slate-100">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 font-bold mb-3">
                    Documentos ({app.documents.length})
                  </p>
                  <div className="flex flex-wrap gap-4">
                    {app.documents.map((doc, i) => {
                      const url = doc.url || `/api/files?key=${doc.storage_key}`;
                      const isImage = doc.mime?.startsWith("image/");
                      return (
                        <a
                          key={i}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex items-center gap-3 border border-slate-200 rounded-2xl p-2.5 pr-4 hover:border-nova-300 hover:bg-nova-50/50 transition-colors"
                          title={`Abrir ${doc.original_name}`}
                        >
                          {isImage ? (
                            <img
                              src={url}
                              alt={doc.original_name}
                              className="w-14 h-14 rounded-lg object-cover border border-slate-200 bg-slate-100"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-lg bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500">
                              <FileText className="w-6 h-6" />
                            </div>
                          )}
                          <div>
                            <span className="block text-xs font-bold text-slate-800 group-hover:text-nova-800">
                              {FILE_KIND_LABEL[doc.kind] || doc.kind}
                            </span>
                            <span className="block text-[11px] text-slate-500 truncate max-w-40">
                              {doc.original_name}
                            </span>
                            <span className="block text-[11px] font-semibold text-nova-600">
                              Abrir ↗
                            </span>
                          </div>
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Expandable detail */}
              <div id={`detail-${app.id}`} className="hidden mt-4 pt-4 border-t border-slate-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="block text-[11px] text-slate-500 font-semibold">TANN / TAEG / MTIC</span>
                    <span className="font-bold text-slate-900">{app.tann} % / {app.taeg} % / ${Number(app.mtic).toLocaleString("es-SV")}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500 font-semibold">IBAN</span>
                    <span className="font-mono text-xs font-bold text-slate-900">{app.iban || "—"}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500 font-semibold">Consentimiento</span>
                    <span className="font-bold text-slate-900">{app.consent ? "Sí" : "No"}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500 font-semibold">Marketing</span>
                    <span className="font-bold text-slate-900">{app.marketing ? "Sí" : "No"}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {apps !== null && apps.length > 0 && totalPages > 1 && (
          <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-200">
            <p className="text-xs text-slate-500">Página {page} de {totalPages}</p>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => load(token!, page - 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                Anterior
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => load(token!, page + 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="mt-auto bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 space-y-2">
          <p className="flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-mint-500" />
            Panel seguro reservado a los consejeros de CreditPlus.
          </p>
        </div>
      </footer>
    </div>
  );
}
