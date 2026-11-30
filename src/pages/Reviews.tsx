import { Helmet } from "react-helmet-async";
import { BadgeCheck, Quote } from "lucide-react";
import { Eyebrow } from "../components/ui";
import { testimonials } from "../data";
import { pt } from "../lib/content";
import { useLanguage } from "../lib/LanguageContext";

export default function Reviews() {
  const { lang } = useLanguage();
  return (
    <main className="bg-white">
      <Helmet>
        <title>{pt(lang, "rev.title")}</title>
        <meta name="description" content={pt(lang, "rev.metaDesc")} />
        <meta property="og:title" content={pt(lang, "rev.title")} />
        <meta property="og:description" content={pt(lang, "rev.ogDesc")} />
        <meta property="og:type" content="website" />
        <meta property="og:locale" content="es_ES" />
      </Helmet>

      <section className="relative overflow-hidden pt-28 pb-16 sm:pt-32">
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-nova-50/95 via-white/90 to-white" />
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <Eyebrow>{pt(lang, "rev.eyebrow")}</Eyebrow>
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-nova-950 sm:text-5xl">
            {pt(lang, "rev.h1")}
          </h1>
          <p className="mt-4 max-w-xl text-lg text-slate-600">{pt(lang, "rev.heroText")}</p>
          <p className="mt-3 max-w-xl text-sm text-slate-500">{pt(lang, "rev.disclaimer")}</p>
        </div>
      </section>

      <section className="px-5 pb-24 sm:px-8">
        <div className="mx-auto w-full max-w-6xl">
          <div className="grid gap-6 md:grid-cols-3">
            {testimonials.map((t) => (
              <figure
                key={t.name}
                className="flex h-full flex-col rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm"
              >
                <Quote className="h-8 w-8 shrink-0 text-nova-200" />
                <blockquote className="mt-4 flex-1 leading-relaxed text-slate-700">« {pt(lang, t.quoteKey)} »</blockquote>
                <figcaption className="mt-6 flex items-center gap-3 border-t border-slate-100 pt-5">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold text-white ${t.color}`}>
                    {t.initials}
                  </span>
                  <span>
                    <span className="block font-bold text-nova-950">{t.name}</span>
                    <span className="block text-xs text-slate-500">{pt(lang, t.cityKey)}</span>
                  </span>
                  <BadgeCheck className="ml-auto h-5 w-5 shrink-0 text-mint-500" />
                </figcaption>
              </figure>
            ))}
          </div>

          <div className="mt-16 grid gap-6 rounded-3xl bg-nova-950 p-8 text-white sm:grid-cols-4 sm:p-10">
            {[
              ["75 000 €", pt(lang, "stat1")],
              ["1 000 €", pt(lang, "stat2")],
              ["14 j", pt(lang, "stat3")],
              ["18 m", pt(lang, "stat4")],
            ].map(([value, label]) => (
              <div key={label} className="text-center">
                <p className="text-3xl font-extrabold text-mint-400">{value}</p>
                <p className="mt-1 text-sm text-nova-200">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-slate-100 px-5 py-16 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-extrabold text-nova-950">{pt(lang, "rev.ctaTitle")}</h2>
          <p className="mt-3 text-slate-600">{pt(lang, "rev.ctaText")}</p>
          <a
            href="demande.html"
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-nova-600 px-7 py-4 text-base font-bold text-white shadow-xl shadow-nova-600/30 transition hover:-translate-y-0.5 hover:bg-nova-700"
          >
            {pt(lang, "rev.ctaButton")}
          </a>
        </div>
      </section>
    </main>
  );
}
