import { Helmet } from "react-helmet-async";
import { Eyebrow } from "../components/ui";
import { ADDRESS, EMAIL, PHONE_DISPLAY, SITE_HOST } from "../lib/contact";

export default function MentionsLegales() {
  return (
    <main className="px-5 pt-28 pb-20 sm:px-8">
      <Helmet>
        <title>Aviso legal · CreditoPlus</title>
        <meta
          name="description"
          content="Aviso legal de CreditoPlus, plataforma de simulación e intermediación en crédito al consumo. Zaragoza, España."
        />
        <meta property="og:locale" content="es_ES" />
      </Helmet>
      <div className="mx-auto w-full max-w-3xl">
        <Eyebrow>Información legal</Eyebrow>
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-nova-950 sm:text-4xl">Aviso legal</h1>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-slate-600">
          <section>
            <h2 className="text-lg font-bold text-nova-950">Editor</h2>
            <p className="mt-3">
              El sitio <strong>{SITE_HOST}</strong> es operado por CreditoPlus, plataforma de simulación e
              intermediación en crédito al consumo. Los créditos son otorgados por el Estado de El Salvador:
              CreditoPlus actúa como intermediario y gestiona tu solicitud, pero la concesión y el desembolso
              son responsabilidad del Estado. No somos un banco ni concedemos el préstamo por cuenta propia.
            </p>
            <ul className="mt-3 space-y-1">
              <li>Atención al cliente: {ADDRESS}</li>
              <li>Teléfono / WhatsApp: {PHONE_DISPLAY}</li>
              <li>Correo: {EMAIL}</li>
            </ul>
            <p className="mt-3 text-xs text-slate-500">
              Los datos societarios completos (CIF, inscripción registral) se comunican en el contrato y bajo
              petición. No se publican números de registro inventados.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-nova-950">Marco normativo</h2>
            <p className="mt-3">
              El crédito al consumo está regulado en la Unión Europea y, en España, principalmente por la Ley
              16/2011, de contratos de crédito al consumo. Un crédito le obliga y debe reembolsarse. La
              simulación es orientativa y no constituye una oferta.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-nova-950">Propiedad intelectual</h2>
            <p className="mt-3">
              Los contenidos del sitio están protegidos. Queda prohibida su reproducción sin autorización.
            </p>
          </section>

          <p className="border-t border-slate-200 pt-6 text-xs text-slate-400">Última actualización: septiembre 2026.</p>
        </div>
      </div>
    </main>
  );
}
