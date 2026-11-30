import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import {
  Lock,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  FileText,
  CheckCircle2,
  XCircle,
  Clock3,
  Download,
  Eye,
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

function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}
function setToken(t: string) {
  sessionStorage.setItem(TOKEN_KEY, t);
}
function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY);
}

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
      const params = new URLSearchParams({ page: String(p), limit: "20" });
      if (statusFilter) params.set("status", statusFilter);
      if (search) params.set("search", search);
      const res = await fetch(`${base}/api/admin/applications?${params}`, { headers: authHeaders });
      if (res.status === 401) { clearToken(); setTokenState(null); return; }
      if (!res.ok) throw new Error("Erreur réseau");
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
      const res = await fetch(`${base}/api/admin/stats`, { headers: authHeaders });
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
    if (!loginInput.trim()) { setLoginError("Token requis"); return; }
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

  // Auto-load application from URL query ?ref=NOVA-XXXX
  useEffect(() => {
    if (!token) return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (ref && apps.length > 0) {
      const found = apps.find((a) => a.ref_number === ref);
      if (found) fetchDetail(found.id);
    }
  }, [token, apps]);

  if (!token) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5">
        <Helmet>
          <title>Administration · CreditPlus</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-nova-600 text-white">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-xl font-extrabold text-nova-950">Administration</h1>
              <p className="text-sm text-slate-500">CreditPlus · Espace sécurisé</p>
            </div>
          </div>
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-600">Token administrateur</label>
              <input
                type="password"
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder="Collez votre ADMIN_TOKEN"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium outline-none focus:border-nova-500 focus:ring-4 focus:ring-nova-100"
              />
            </div>
            {loginError && <p className="text-sm font-semibold text-rose-500">{loginError}</p>}
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-nova-600 px-6 py-3.5 font-bold text-white shadow-lg shadow-nova-600/25 transition hover:bg-nova-700"
            >
              <Lock className="h-4 w-4" /> Se connecter
            </button>
          </form>
        </div>
      </main>
    );
  }

  const statusColors: Record<string, string> = {
    received: "bg-blue-100 text-blue-700",
    pending: "bg-slate-100 text-slate-700",
    reviewing: "bg-amber-100 text-amber-700",
    approved: "bg-emerald-100 text-emerald-700",
    rejected: "bg-rose-100 text-rose-700",
    completed: "bg-mint-100 text-mint-700",
    cancelled: "bg-slate-200 text-slate-500",
  };

  return (
    <main className="min-h-screen bg-slate-50 px-5 pt-24 pb-12 sm:px-8">
      <Helmet>
        <title>Administration · CreditPlus</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="mx-auto w-full max-w-7xl">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-nova-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold text-nova-950">Administration</h1>
              <p className="text-sm text-slate-500">{total} dossier{total > 1 ? "s" : ""}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { fetchList(1); fetchStats(); }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualiser
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" /> Déconnexion
            </button>
          </div>
        </div>

        {/* Stats cards */}
        {stats && (
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Total</p>
              <p className="mt-1 text-3xl font-extrabold text-nova-950">{stats.total}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Aujourd'hui</p>
              <p className="mt-1 text-3xl font-extrabold text-nova-950">{stats.today}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Cette semaine</p>
              <p className="mt-1 text-3xl font-extrabold text-nova-950">{stats.thisWeek}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Montant moyen</p>
              <p className="mt-1 text-3xl font-extrabold text-nova-950">{stats.avgAmount.toLocaleString("fr-FR")} €</p>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchList(1)}
              placeholder="Rechercher (nom, email, tél, réf, ville)"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-nova-500 focus:ring-4 focus:ring-nova-100"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium outline-none focus:border-nova-500 focus:ring-4 focus:ring-nova-100"
          >
            <option value="">Tous les statuts</option>
            <option value="received">Reçu</option>
            <option value="reviewing">En cours</option>
            <option value="approved">Approuvé</option>
            <option value="rejected">Refusé</option>
            <option value="completed">Terminé</option>
            <option value="cancelled">Annulé</option>
          </select>
          <button
            onClick={() => fetchList(1)}
            className="rounded-xl bg-nova-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-nova-700"
          >
            Filtrer
          </button>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-bold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Réf.</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Prêt</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">Chargement…</td></tr>
                )}
                {!loading && apps.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">Aucun dossier</td></tr>
                )}
                {!loading && apps.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-nova-700">{a.ref_number}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-nova-950">{a.civility} {a.first_name} {a.last_name}</p>
                      <p className="text-xs text-slate-500">{a.city}, {a.country}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs">{a.email}</p>
                      <p className="text-xs text-slate-500">{a.phone}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{a.amount.toLocaleString("fr-FR")} €</p>
                      <p className="text-xs text-slate-500">{a.months} mois · {a.kind}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${statusColors[a.status] || "bg-slate-100 text-slate-600"}`}>
                        {a.status}
                      </span>
                      {a.documents?.length > 0 && (
                        <p className="mt-1 text-xs text-slate-400">{a.documents.length} pièce{a.documents.length > 1 ? "s" : ""}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(a.created_at).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => fetchDetail(a.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-nova-50 px-3 py-1.5 text-xs font-bold text-nova-700 transition hover:bg-nova-100"
                      >
                        <Eye className="h-3.5 w-3.5" /> Voir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
              <p className="text-xs text-slate-500">Page {page} / {totalPages}</p>
              <div className="flex gap-2">
                <button disabled={page <= 1} onClick={() => fetchList(page - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40">Précédent</button>
                <button disabled={page >= totalPages} onClick={() => fetchList(page + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40">Suivant</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Detail modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setSelected(null)}>
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {detailLoading && <p className="text-center text-slate-400">Chargement…</p>}
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-lg font-extrabold tracking-wider text-nova-800">{selected.ref_number}</p>
                <p className="text-sm text-slate-500">{new Date(selected.created_at).toLocaleString("fr-FR")}</p>
              </div>
              <button onClick={() => setSelected(null)} className="rounded-full p-2 text-slate-400 hover:bg-slate-100">✕</button>
            </div>

            {/* Status actions */}
            <div className="mt-4 flex flex-wrap gap-2">
              {["reviewing", "approved", "rejected", "completed", "cancelled"].map((s) => (
                <button
                  key={s}
                  onClick={() => updateStatus(selected.id, s)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    selected.status === s
                      ? "border-nova-600 bg-nova-600 text-white"
                      : "border-slate-200 text-slate-600 hover:border-nova-300"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            {/* Details grid */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-4">
                <h3 className="text-sm font-bold text-nova-950">Identité</h3>
                <dl className="mt-2 space-y-1 text-sm">
                  <div className="flex justify-between"><dt className="text-slate-500">Civilité</dt><dd className="font-semibold">{selected.civility}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Nom</dt><dd className="font-semibold">{selected.first_name} {selected.last_name}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Email</dt><dd className="font-semibold">{selected.email}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Téléphone</dt><dd className="font-semibold">{selected.phone}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Naissance</dt><dd className="font-semibold">{selected.birth}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Résidence</dt><dd className="font-semibold">{selected.city}, {selected.country}</dd></div>
                </dl>
              </div>
              <div className="rounded-2xl border border-slate-200 p-4">
                <h3 className="text-sm font-bold text-nova-950">Prêt</h3>
                <dl className="mt-2 space-y-1 text-sm">
                  <div className="flex justify-between"><dt className="text-slate-500">Type</dt><dd className="font-semibold">{selected.kind}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Profil</dt><dd className="font-semibold">{selected.profile}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Objet</dt><dd className="font-semibold">{selected.purpose}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Montant</dt><dd className="font-semibold">{Number(selected.amount).toLocaleString("fr-FR")} €</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Durée</dt><dd className="font-semibold">{selected.months} mois</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Mensualité</dt><dd className="font-semibold">{Number(selected.monthly).toLocaleString("fr-FR")} €</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">TAEG</dt><dd className="font-semibold">{selected.taeg} %</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">MTIC</dt><dd className="font-semibold">{Number(selected.mtic).toLocaleString("fr-FR")} €</dd></div>
                </dl>
              </div>
              <div className="rounded-2xl border border-slate-200 p-4">
                <h3 className="text-sm font-bold text-nova-950">Situation</h3>
                <dl className="mt-2 space-y-1 text-sm">
                  <div className="flex justify-between"><dt className="text-slate-500">Emploi</dt><dd className="font-semibold">{selected.employment}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Ancienneté</dt><dd className="font-semibold">{selected.seniority}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Revenus</dt><dd className="font-semibold">{Number(selected.income).toLocaleString("fr-FR")} €</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Charges</dt><dd className="font-semibold">{Number(selected.charges).toLocaleString("fr-FR")} €</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Logement</dt><dd className="font-semibold">{selected.housing}</dd></div>
                  {selected.iban && <div className="flex justify-between"><dt className="text-slate-500">IBAN</dt><dd className="font-mono text-xs font-semibold">{selected.iban}</dd></div>}
                  <div className="flex justify-between"><dt className="text-slate-500">Marketing</dt><dd className="font-semibold">{selected.marketing ? "Oui" : "Non"}</dd></div>
                </dl>
              </div>
              <div className="rounded-2xl border border-slate-200 p-4">
                <h3 className="text-sm font-bold text-nova-950">Pièces jointes ({selected.documents?.length ?? 0})</h3>
                {(!selected.documents || selected.documents.length === 0) && (
                  <p className="mt-2 text-sm text-slate-400">Aucune pièce jointe</p>
                )}
                <div className="mt-3 space-y-3">
                  {selected.documents?.map((d, i) => (
                    <div key={i} className="rounded-xl border border-slate-200 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-nova-700">{d.kind}</p>
                          <p className="text-xs text-slate-500">{d.original_name} · {(d.size / 1024).toFixed(1)} Ko</p>
                        </div>
                        {d.url && (
                          <a href={d.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-nova-50 px-3 py-1.5 text-xs font-bold text-nova-700 transition hover:bg-nova-100">
                            <Download className="h-3.5 w-3.5" /> Ouvrir
                          </a>
                        )}
                      </div>
                      {d.url && d.mime?.startsWith("image/") && (
                        <img src={d.url} alt={d.original_name} className="mt-2 max-h-48 w-full rounded-lg object-contain bg-slate-50" />
                      )}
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
