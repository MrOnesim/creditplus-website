import { Helmet } from "react-helmet-async";
import { Eyebrow } from "../components/ui";
import { ADDRESS, CLAIMS_EMAIL, PHONE_DISPLAY } from "../lib/contact";

export default function Reclamations() {
  return (
    <main className="px-5 pt-28 pb-20 sm:px-8">
      <Helmet>
        <title>Reclamaciones · CreditoPlus</title>
        <meta name="description" content="Cómo reclamar ante CreditoPlus y acceder a mediación de consumo." />
        <meta property="og:locale" content="es_ES" />
      </Helmet>
      <div className="mx-auto w-full max-w-3xl">
        <Eyebrow>Reclamaciones</Eyebrow>
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-nova-950 sm:text-4xl">
          Reclamaciones y mediación
        </h1>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-slate-600">
          <section>
            <h2 className="text-lg font-bold text-nova-950">Cómo reclamar</h2>
            <p className="mt-3">
              Escriba a {CLAIMS_EMAIL} o por WhatsApp/teléfono {PHONE_DISPLAY} (horario lun–sáb, 9:00–19:00).
            </p>
            <div className="mt-4 rounded-2xl bg-slate-50 p-5">
              <p className="font-semibold text-nova-950">Servicio de reclamaciones — CreditoPlus</p>
              <p className="mt-1">{ADDRESS}</p>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-bold text-nova-950">Plazos</h2>
            <p className="mt-3">
              Acusamos recibo en 5 días hábiles y respondemos de forma motivada en 15 días hábiles (hasta 30
              en casos complejos, con aviso previo).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-nova-950">Mediación</h2>
            <p className="mt-3">
              Si no está conforme, puede acudir a una entidad de mediación de consumo o a la plataforma europea
              de resolución de litigios en línea: https://ec.europa.eu/consumers/odr
            </p>
          </section>

          <p className="border-t border-slate-200 pt-6 text-xs text-slate-400">Última actualización: septiembre 2026.</p>
        </div>
      </div>
    </main>
  );
}
