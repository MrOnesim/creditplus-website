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
  byKind: { personnel: number; profesional: number };
  byStatus: Record<string, number>;
  avgAmount: number;
  avgMonthly: number;
  conversionFunnel: { started: number; completed: number; withDocuments: number };
};

const TOKEN_KEY = "creditplus_admin_token";

function getToken(): string | null { return sessionStorage.getItem(TOKEN_KEY); }
function setToken(t: string) { sessionStorage.setItem(TOKEN_KEY, t); }
function clearToken() { sessionStorage.removeItem(TOKEN_KEY); }

const statusConfig: Record<string, { label: string; color: string; icon: typeof CheckCircle2 }> = {
  received:   { label: "Recibido",    color: "bg-blue-50 text-blue-700 ring-blue-200",      icon: Inbox },
  pending:    { label: "Pendiente",   color: "bg-slate-50 text-slate-700 ring-slate-200",   icon: Clock3 },
  reviewing:  { label: "En revisión", color: "bg-amber-50 text-amber-700 ring-amber-200",  icon: Eye },
  approved:   { label: "Aprobado",    color: "bg-emerald-50 text-emerald-700 ring-emerald-200", icon: CheckCircle2 },
  rejected:   { label: "Rechazado",   color: "bg-rose-50 text-rose-700 ring-rose-200",     icon: XCircle },
  completed:  { label: "Completado",  color: "bg-mint-50 text-mint-700 ring-mint-200",      icon: CheckCircle2 },
  cancelled:  { label: "Cancelado",   color: "bg-slate-100 text-slate-500 ring-slate-200",  icon: XCircle },
};

export default function Admin() {
  const [token, setTokenState] = useState<string | null>(getToken());
  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(false);
  const [apps, setApps] = useState<Application[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [selected, setSelected] = useState<Application | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [detailLoading, setDetailLoading] = useState(false);

  const authHeaders = { Authorization: `Bearer ${token}` };

  const fetchList = async (p = page) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ route: "applications", page: String(p), limit: "20" });
      if (statusFilter) params.set("status", statusFilter);
      if (search) params.set("search", search);
      const res = await fetch(`${base}/api/admin?${params}`, { headers: authHeaders });
      if (res.status === 401) { clearToken(); setTokenState(null); return; }
      if (!res.ok) throw new Error("Error de red");
      const data = await res.json();
      setApps(data.data || []);
      setTotal(data.pagination?.total ?? 0);
      setTotalPages(data.pagination?.totalPages ?? 1);
      setPage(p);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await fetch(`${base}/api/admin?route=stats`, { headers: authHeaders });
      if (res.ok) setStats(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchDetail = async (id: number) => {
    setDetailLoading(true);
    try {
      const res = await fetch(`${base}/api/admin?route=application&id=${id}`, { headers: authHeaders });
      if (res.ok) setSelected(await res.json());
    } catch (e) {
      console.error(e);
    } finally {
      setDetailLoading(false);
    }
  };

  const updateStatus = async (id: number, status: string) => {
    try {
      const res = await fetch(`${base}/api/admin?route=status&id=${id}`, {
        method: "PATCH",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        fetchList(page);
        if (selected?.id === id) fetchDetail(id);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (token) {
      fetchList(1);
      fetchStats();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (token) fetchList(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    if (!loginInput.trim()) { setLoginError("Token requerido"); return; }
    setToken(loginInput.trim());
    setTokenState(loginInput.trim());
  };

  const handleLogout = () => {
    clearToken();
    setTokenState(null);
    setApps([]);
    setStats(null);
    setSelected(null);
  };

  useEffect(() => {
    if (!token) return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (!ref) return;
    const found = apps.find((a) => a.ref_number === ref);
    if (found) {
      fetchDetail(found.id);
    } else if (apps.length > 0) {
      // ref not in current page — search for it
      setSearch(ref);
      fetchList(1);
    }
  }, [token, apps]);

  // Close modal on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // ---- Login screen ----
  if (!token) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-nova-950 via-nova-900 to-nova-800 px-5">
        <Helmet>
          <title>Administración · CreditPlus</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <div className="w-full max-w-md">
          <div className="mb-8 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-mint-500 shadow-lg shadow-mint-500/30">
              <ShieldCheck className="h-8 w-8 text-nova-950" />
            </span>
            <h1 className="mt-5 text-2xl font-extrabold text-white">CreditPlus</h1>
            <p className="mt-1 text-sm text-white/60">Panel de administración</p>
          </div>
          <form onSubmit={handleLogin} className="rounded-3xl bg-white/95 p-8 shadow-2xl backdrop-blur">
            <div>
              <label className="mb-2 block text-sm font-semibold text-nova-950">Token de administrador</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  value={loginInput}
                  onChange={(e) => setLoginInput(e.target.value)}
                  placeholder="Pega tu ADMIN_TOKEN aquí"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm font-medium outline-none transition focus:border-nova-500 focus:bg-white focus:ring-4 focus:ring-nova-100"
                />
              </div>
            </div>
            {loginError && (
              <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-rose-500">
                <AlertCircle className="h-4 w-4" /> {loginError}
              </p>
            )}
            <button
              type="submit"
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-nova-600 px-6 py-3.5 font-bold text-white shadow-lg shadow-nova-600/25 transition hover:bg-nova-700"
            >
              <Lock className="h-4 w-4" /> Acceder
            </button>
          </form>
          <p className="mt-6 text-center text-xs text-white/40">
            Acceso restringido · CreditPlus El Salvador
          </p>
        </div>
      </main>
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
    <main className="min-h-screen bg-cream px-5 pt-24 pb-12 sm:px-8">
      <Helmet>
        <title>Administración · CreditPlus</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="mx-auto w-full max-w-7xl">
        {/* Header */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-nova-600 to-mint-500 shadow-lg shadow-nova-600/25">
              <ShieldCheck className="h-6 w-6 text-white" />
            </span>
            <div>
              <h1 className="font-serif text-2xl tracking-tight text-nova-950">Panel de administración</h1>
              <p className="text-sm text-slate-500">
                {total} expediente{total !== 1 ? "s" : ""} · CreditPlus El Salvador
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="index.html"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50"
            >
              ← Sitio
            </a>
            <button
              onClick={() => { fetchList(1); fetchStats(); }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" /> Salir
            </button>
          </div>
        </div>

        {/* Stats cards */}
        {stats && (
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Total expedientes</p>
                <Users className="h-4 w-4 text-nova-400" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-nova-950">{stats.total}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Hoy</p>
                <TrendingUp className="h-4 w-4 text-mint-500" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-nova-950">{stats.today}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Esta semana</p>
                <Clock3 className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-nova-950">{stats.thisWeek}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Monto promedio</p>
                <CreditCard className="h-4 w-4 text-nova-400" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-nova-950">${stats.avgAmount.toLocaleString("es-SV")}</p>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchList(1)}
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
            onClick={() => fetchList(1)}
            className="rounded-xl bg-nova-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-nova-700"
          >
            Filtrar
          </button>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-bold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Ref.</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Contacto</th>
                  <th className="px-4 py-3">Préstamo</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center">
                      <div className="flex items-center justify-center gap-3 text-slate-400">
                        <RefreshCw className="h-5 w-5 animate-spin" />
                        <span>Cargando…</span>
                      </div>
                    </td>
                  </tr>
                )}
                {!loading && apps.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-400">
                        <Inbox className="h-8 w-8" />
                        <span className="text-sm font-medium">No hay expedientes</span>
                      </div>
                    </td>
                  </tr>
                )}
                {!loading && apps.map((a) => (
                  <tr key={a.id} className="transition hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs font-bold text-nova-700">{a.ref_number}</span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-nova-950">{a.civility} {a.first_name} {a.last_name}</p>
                      <p className="text-xs text-slate-500">{a.city}, {a.country}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs">{a.email}</p>
                      <p className="text-xs text-slate-500">{a.phone}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-nova-950">${Number(a.amount).toLocaleString("es-SV")}</p>
                      <p className="text-xs text-slate-500">{a.months} meses · {a.kind}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${statusColors[a.status] || "bg-slate-100 text-slate-600 ring-slate-200"}`}>
                        {statusConfig[a.status]?.icon && (() => { const I = statusConfig[a.status].icon; return <I className="h-3 w-3" />; })()}
                        {statusConfig[a.status]?.label || a.status}
                      </span>
                      {a.documents?.length > 0 && (
                        <p className="mt-1 text-xs text-slate-400">{a.documents.length} doc{a.documents.length > 1 ? "s" : ""}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(a.created_at).toLocaleDateString("es-SV", { day: "2-digit", month: "short", year: "numeric" })}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => fetchDetail(a.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-nova-50 px-3 py-1.5 text-xs font-bold text-nova-700 transition hover:bg-nova-100"
                      >
                        <Eye className="h-3.5 w-3.5" /> Ver
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
              <p className="text-xs text-slate-500">Página {page} de {totalPages}</p>
              <div className="flex gap-2">
                <button disabled={page <= 1} onClick={() => fetchList(page - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 hover:bg-slate-50">Anterior</button>
                <button disabled={page >= totalPages} onClick={() => fetchList(page + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 hover:bg-slate-50">Siguiente</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Detail modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-nova-950/60 p-4 backdrop-blur-sm" onClick={() => setSelected(null)}>
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {detailLoading && <p className="text-center text-slate-400">Cargando…</p>}
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-mono text-xl font-extrabold tracking-wider text-nova-800">{selected.ref_number}</p>
                  <button
                    onClick={() => { navigator.clipboard.writeText(selected.ref_number); }}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-nova-600"
                    title="Copiar referencia"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                  </button>
                </div>
                <p className="text-sm text-slate-500">{new Date(selected.created_at).toLocaleString("es-SV")}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${statusColors[selected.status] || "bg-slate-100 text-slate-600 ring-slate-200"}`}>
                  {statusConfig[selected.status]?.label || selected.status}
                </span>
                <button onClick={() => setSelected(null)} className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Status actions */}
            <div className="mt-5">
              <p className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">Cambiar estado</p>
              <div className="flex flex-wrap gap-2">
                {["reviewing", "approved", "rejected", "completed", "cancelled"].map((s) => (
                  <button
                    key={s}
                    onClick={() => updateStatus(selected.id, s)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      selected.status === s
                        ? "border-nova-600 bg-nova-600 text-white"
                        : "border-slate-200 text-slate-600 hover:border-nova-300 hover:bg-slate-50"
                    }`}
                  >
                    {statusConfig[s]?.label || s}
                  </button>
                ))}
              </div>
            </div>

            {/* Details grid */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-nova-950">
                  <User className="h-4 w-4 text-nova-500" /> Identidad
                </h3>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Civilité</dt><dd className="text-right font-semibold">{selected.civility}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Nombre</dt><dd className="text-right font-semibold">{selected.first_name} {selected.last_name}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Email</dt><dd className="text-right font-semibold text-xs">{selected.email}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Teléfono</dt><dd className="text-right font-semibold">{selected.phone}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Nacimiento</dt><dd className="text-right font-semibold">{selected.birth}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Residencia</dt><dd className="text-right font-semibold">{selected.city}, {selected.country}</dd></div>
                </dl>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-nova-950">
                  <CreditCard className="h-4 w-4 text-nova-500" /> Préstamo
                </h3>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Tipo</dt><dd className="text-right font-semibold">{selected.kind}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Perfil</dt><dd className="text-right font-semibold">{selected.profile}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Objeto</dt><dd className="text-right font-semibold">{selected.purpose}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Monto</dt><dd className="text-right font-semibold">${Number(selected.amount).toLocaleString("es-SV")}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Duración</dt><dd className="text-right font-semibold">{selected.months} meses</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Mensualidad</dt><dd className="text-right font-semibold">${Number(selected.monthly).toLocaleString("es-SV")}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">TAEG</dt><dd className="text-right font-semibold">{selected.taeg} %</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">MTIC</dt><dd className="text-right font-semibold">${Number(selected.mtic).toLocaleString("es-SV")}</dd></div>
                </dl>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-nova-950">
                  <Briefcase className="h-4 w-4 text-nova-500" /> Situación
                </h3>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Empleo</dt><dd className="text-right font-semibold">{selected.employment}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Antigüedad</dt><dd className="text-right font-semibold">{selected.seniority}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Ingresos</dt><dd className="text-right font-semibold">${Number(selected.income).toLocaleString("es-SV")}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Cargos</dt><dd className="text-right font-semibold">${Number(selected.charges).toLocaleString("es-SV")}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Vivienda</dt><dd className="text-right font-semibold">{selected.housing}</dd></div>
                  {selected.iban && <div className="flex justify-between gap-2"><dt className="text-slate-500">IBAN</dt><dd className="text-right font-mono text-xs font-semibold">{selected.iban}</dd></div>}
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Marketing</dt><dd className="text-right font-semibold">{selected.marketing ? "Sí" : "No"}</dd></div>
                </dl>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-nova-950">
                  <FileText className="h-4 w-4 text-nova-500" /> Documentos ({selected.documents?.length ?? 0})
                </h3>
                {(!selected.documents || selected.documents.length === 0) && (
                  <p className="mt-3 text-sm text-slate-400">Sin documentos adjuntos</p>
                )}
                <div className="mt-3 space-y-3">
                  {selected.documents?.map((d, i) => (
                    <div key={i} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                      {d.url && d.mime?.startsWith("image/") && (
                        <img src={d.url} alt={d.original_name} className="h-40 w-full object-contain bg-slate-50" />
                      )}
                      <div className="flex items-center justify-between gap-2 p-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-nova-700">{d.kind}</p>
                          <p className="truncate text-xs text-slate-500">{d.original_name} · {(d.size / 1024).toFixed(1)} Ko</p>
                        </div>
                        {d.url && (
                          <a href={d.url} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-nova-50 px-3 py-1.5 text-xs font-bold text-nova-700 transition hover:bg-nova-100">
                            <Download className="h-3.5 w-3.5" /> Abrir
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
