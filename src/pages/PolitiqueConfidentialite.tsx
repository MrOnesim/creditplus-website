import { Helmet } from "react-helmet-async";
import { Eyebrow } from "../components/ui";
import { ADDRESS, DPO_EMAIL, EMAIL } from "../lib/contact";

export default function PolitiqueConfidentialite() {
  return (
    <main className="px-5 pt-28 pb-20 sm:px-8">
      <Helmet>
        <title>Política de privacidad · CreditoPlus</title>
        <meta
          name="description"
          content="Política de privacidad de CreditoPlus: datos tratados, finalidades, plazos y derechos RGPD / AEPD."
        />
        <meta property="og:locale" content="es_ES" />
      </Helmet>
      <div className="mx-auto w-full max-w-3xl">
        <Eyebrow>Protección de datos</Eyebrow>
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-nova-950 sm:text-4xl">
          Política de privacidad
        </h1>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-slate-600">
          <section>
            <h2 className="text-lg font-bold text-nova-950">Responsable</h2>
            <p className="mt-3">
              CreditoPlus, {ADDRESS}. Contacto: {EMAIL}. Privacidad: {DPO_EMAIL}.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-nova-950">Datos que recabamos</h2>
            <p className="mt-3">
              Identidad y contacto (nombre, correo, teléfono, ciudad), situación profesional y financiera
              necesaria para estudiar una solicitud, y datos técnicos de navegación (IP, cookies). El DNI y
              justificantes se piden después del acuerdo de principio, por un canal seguro — no por WhatsApp.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-nova-950">Finalidades</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Estudiar solicitudes de préstamo (medidas precontractuales)</li>
              <li>Prevención del fraude (obligación legal)</li>
              <li>Seguimiento del expediente (ejecución / interés legítimo)</li>
              <li>Comunicaciones comerciales (solo con consentimiento)</li>
              <li>Audiencia del sitio (solo con consentimiento)</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-nova-950">Destinatarios</h2>
            <p className="mt-3">
              Entidades de crédito que estudien su expediente y proveedores técnicos estrictamente necesarios
              (alojamiento, correo). No vendemos sus datos.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-nova-950">Conservación y derechos</h2>
            <p className="mt-3">
              Conservamos los datos el tiempo de la relación y el exigido por ley. Puede ejercer acceso,
              rectificación, supresión, limitación, portabilidad y oposición ante {DPO_EMAIL} o la Agencia
              Española de Protección de Datos (aepd.es).
            </p>
          </section>

          <p className="border-t border-slate-200 pt-6 text-xs text-slate-400">Última actualización: septiembre 2026.</p>
        </div>
      </div>
    </main>
  );
}
