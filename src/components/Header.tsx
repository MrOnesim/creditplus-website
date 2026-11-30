import { useEffect, useState } from "react";
import { Menu, Phone, X } from "lucide-react";
import { langNames, t, type Lang } from "../lib/locale";
import { useLanguage } from "../lib/LanguageContext";
import { PHONE_DISPLAY, telHref, whatsappUrl, WHATSAPP_GREETING } from "../lib/contact";

const linkHrefs = [
  "index.html#simulateur",
  "index.html#ventajas",
  "comment-ca-marche.html",
  "avis.html",
  "faq.html",
];

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <a href="index.html" className="flex items-center gap-2.5">
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-nova-600 to-mint-500 shadow-lg shadow-nova-600/25">
        <span className="text-[15px] font-extrabold tracking-tight text-white">C</span>
      </span>
      <span className={`text-lg font-extrabold tracking-tight ${light ? "text-white" : "text-nova-950"}`}>
        Credit<span className="text-mint-500">Plus</span>
      </span>
    </a>
  );
}

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { lang, setLang } = useLanguage();

  const navLabels = [
    t(lang, "navSimulator"),
    t(lang, "navAdvantages"),
    t(lang, "navHowItWorks"),
    t(lang, "navReviews"),
    t(lang, "navFaq"),
  ];
  const links = linkHrefs.map((href, i) => ({ href, label: navLabels[i] }));

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled ? "border-b border-slate-200/80 bg-white/90 backdrop-blur-xl" : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-18 w-full max-w-6xl items-center justify-between px-5 py-3.5 sm:px-8">
        <Logo />

        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-600 transition hover:bg-nova-50 hover:text-nova-700"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            aria-label="Langue / Language"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-nova-300 focus:outline-none focus:ring-2 focus:ring-nova-500/40"
          >
            {(Object.keys(langNames) as Lang[]).map((l) => (
              <option key={l} value={l}>
                {langNames[l]}
              </option>
            ))}
          </select>

          <div className="hidden items-center gap-3 lg:flex">
            <a
              href={telHref}
              className="flex items-center gap-2 text-sm font-semibold text-slate-700 transition hover:text-nova-700"
            >
              <Phone className="h-4 w-4 shrink-0" /> {PHONE_DISPLAY}
            </a>
            <a
              href="demande.html"
              className="rounded-xl bg-nova-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-nova-600/25 transition hover:-translate-y-0.5 hover:bg-nova-700"
            >
              {t(lang, "navApply")}
            </a>
          </div>

          <button
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-label="Menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-5 pb-6 shadow-xl xl:hidden">
          <nav className="flex flex-col py-2">
            {links.slice(0, 3).map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-nova-50"
              >
                {l.label}
              </a>
            ))}
          </nav>
          <a
            href={whatsappUrl(WHATSAPP_GREETING)}
            target="_blank"
            rel="noopener noreferrer"
            className="mb-3 flex items-center gap-2 px-3 text-sm font-semibold text-emerald-700"
          >
            WhatsApp · {PHONE_DISPLAY}
          </a>
          <a
            href="demande.html"
            onClick={() => setOpen(false)}
            className="flex w-full items-center justify-center rounded-xl bg-nova-600 px-5 py-3 text-sm font-bold text-white"
          >
            {t(lang, "navApply")}
          </a>
        </div>
      )}
    </header>
  );
}
