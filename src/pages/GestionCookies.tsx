import { Helmet } from "react-helmet-async";
import { Eyebrow } from "../components/ui";

export default function GestionCookies() {
  const reset = () => {
    localStorage.removeItem("creditplus-cookies");
    window.location.reload();
  };

  return (
    <main className="px-5 pt-28 pb-20 sm:px-8">
      <Helmet>
        <title>Gestión de cookies · CreditoPlus</title>
        <meta name="description" content="Preferencias de cookies en CreditoPlus." />
        <meta property="og:locale" content="es_ES" />
      </Helmet>
      <div className="mx-auto w-full max-w-3xl">
        <Eyebrow>Cookies</Eyebrow>
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-nova-950 sm:text-4xl">Gestión de cookies</h1>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-slate-600">
          <section>
            <h2 className="text-lg font-bold text-nova-950">Qué es una cookie</h2>
            <p className="mt-3">
              Archivo que el sitio guarda en su dispositivo para recordar la sesión, el idioma o, si usted lo
              acepta, medir la audiencia.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-nova-950">Cookies de este sitio</h2>
            <div className="mt-4 space-y-4">
              <div className="rounded-2xl border border-slate-200 p-4">
                <h3 className="font-bold text-nova-950">Estrictamente necesarias</h3>
                <p className="mt-1 text-xs">Sesión, seguridad, idioma. No requieren consentimiento.</p>
              </div>
              <div className="rounded-2xl border border-slate-200 p-4">
                <h3 className="font-bold text-nova-950">Audiencia</h3>
                <p className="mt-1 text-xs">Estadística anónima. Solo si acepta.</p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-bold text-nova-950">Cambiar su elección</h2>
            <p className="mt-3">Rechazar es tan sencillo como aceptar. Puede repetir la elección en cualquier momento:</p>
            <button
              type="button"
              onClick={reset}
              className="mt-4 rounded-xl bg-nova-600 px-5 py-2.5 text-sm font-bold text-white"
            >
              Volver a elegir
            </button>
          </section>

          <p className="border-t border-slate-200 pt-6 text-xs text-slate-400">Última actualización: septiembre 2026.</p>
        </div>
      </div>
    </main>
  );
}
