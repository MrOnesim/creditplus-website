import { Helmet } from "react-helmet-async";
import { Eyebrow } from "../components/ui";

export default function InfoPrecontractuelle() {
  return (
    <main className="px-5 pt-28 pb-20 sm:px-8">
      <Helmet>
        <title>Información precontractual · CreditoPlus</title>
        <meta
          name="description"
          content="Información precontractual europea normalizada para créditos al consumo CreditoPlus."
        />
        <meta property="og:locale" content="es_ES" />
      </Helmet>
      <div className="mx-auto w-full max-w-3xl">
        <Eyebrow>Información regulada</Eyebrow>
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-nova-950 sm:text-4xl">
          Información precontractual
        </h1>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-slate-600">
          <section>
            <h2 className="text-lg font-bold text-nova-950">Crédito al consumo</h2>
            <p className="mt-3">
              Antes de firmar, el prestamista debe entregarle la información precontractual europea
              normalizada. La simulación de este sitio es orientativa y no sustituye esa ficha.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-nova-950">Ejemplo representativo</h2>
            <p className="mt-3">Préstamo personal de 1 000 $ a TANN fijo 10,700 % a 18 meses:</p>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>TAEG fijo: 14,3 %</li>
              <li>18 cuotas de 62,06 $</li>
              <li>Importe total adeudado (MTIC): 1 139,69 $</li>
              <li>Intereses: 117,01 $</li>
              <li>Impuestos de timbre: 6,08 $</li>
              <li>Gastos de estudio: 17,60 $</li>
            </ul>
            <p className="mt-3 font-medium text-nova-950">
              Un crédito le obliga y debe reembolsarse. Oferta sujeta a estudio y aceptación.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-nova-950">Desistimiento</h2>
            <p className="mt-3">
              Dispone de 14 días naturales para desistir del contrato sin indicar motivo, a partir de la firma.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-nova-950">Amortización anticipada</h2>
            <p className="mt-3">
              Puede amortizar total o parcialmente en cualquier momento. Una eventual compensación está
              limitada por la normativa europea y se le comunica antes de firmar.
            </p>
          </section>

          <p className="border-t border-slate-200 pt-6 text-xs text-slate-400">Última actualización: septiembre 2026.</p>
        </div>
      </div>
    </main>
  );
}
