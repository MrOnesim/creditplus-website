import { useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  Home,
  Image,
  Landmark,
  Lock,
  Mail,
  PartyPopper,
  Phone,
  ShieldCheck,
  Upload,
  User,
  Wallet,
} from "lucide-react";
import { computeSimulation, type SimulationResult } from "../components/Simulator";
import { personalPurposes, photos, proPurposes } from "../data";
import { validateEmail, validateIBAN, validatePhone } from "../lib/validate";
import { detectCountry, getCountryByName, countryNames, t } from "../lib/locale";
import { fmt, pt } from "../lib/content";
import { useLanguage } from "../lib/LanguageContext";
import { whatsappUrl } from "../lib/contact";
import { apiEnabled, requestUploadUrls, submitApplication, uploadToStorage, type ApiFile, type UploadTarget } from "../lib/api";

const nf = (n: number, d = 2) =>
  n.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
const euro = (n: number, d = 2) => `${nf(n, d)} €`;
const currency = (n: number, sym: string, d = 2) => `${nf(n, d)} ${sym}`;

const stepTitles = ["Votre prêt", "Votre identité", "Votre situation", "Récapitulatif"];

const employmentOptions = [
  { id: "cdi", label: "CDI", icon: Briefcase },
  { id: "cdd", label: "CDD / intérim", icon: Clock3 },
  { id: "independant", label: "Indépendant", icon: Building2 },
  { id: "fonctionnaire", label: "Fonctionnaire", icon: Landmark },
  { id: "retraite", label: "Retraité", icon: User },
  { id: "autre", label: "Autre situation", icon: FileText },
];

const housingOptions = ["Locataire", "Propriétaire", "Hébergé", "Logement de fonction"];

type Form = {
  kind: SimulationResult["kind"];
  profile: SimulationResult["profile"];
  purpose: string;
  amount: number;
  months: number;
  civility: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birth: string;
  country: string;
  city: string;
  employment: string;
  seniority: string;
  income: string;
  charges: string;
  housing: string;
  iban: string;
  identityRecto: File | null;
  identityVerso: File | null;
  incomeFile: File | null;
  consent: boolean;
  marketing: boolean;
};

export default function Apply() {
  const detected = useMemo(() => detectCountry(), []);
  const { lang } = useLanguage();

  const prefill: SimulationResult | undefined = (() => {
    const raw = sessionStorage.getItem("creditplus-prefill");
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as SimulationResult;
        sessionStorage.removeItem("creditplus-prefill");
        return parsed;
      } catch {}
    }
    return undefined;
  })();

  const [step, setStep] = useState(0);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [refNumber, setRefNumber] = useState(() => `NOVA-${String(Math.floor(Math.random() * 900000) + 100000)}`);
  const [form, setForm] = useState<Form>({
    kind: prefill?.kind ?? "personnel",
    profile: prefill?.profile ?? "particuliers",
    purpose: prefill?.purpose ?? personalPurposes[0].id,
    amount: prefill?.amount ?? 10000,
    months: prefill?.months ?? 36,
    civility: "Mme",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    birth: "",
    country: detected.name || "Espagne",
    city: "",
    employment: "cdi",
    seniority: "1 à 3 ans",
    income: "",
    charges: "",
    housing: housingOptions[0],
    iban: "",
    identityRecto: null,
    identityVerso: null,
    incomeFile: null,
    consent: false,
    marketing: true,
  });

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const sim = useMemo(
    () => computeSimulation(form.kind, form.profile, form.purpose, form.amount, form.months),
    [form.kind, form.profile, form.purpose, form.amount, form.months],
  );

  const countryInfo = useMemo(() => getCountryByName(form.country), [form.country]);
  const purposeList = form.kind === "personnel" ? personalPurposes : proPurposes;

  const rateEffort = useMemo(() => {
    const inc = Number(form.income);
    if (!inc) return null;
    return Math.round(((sim.monthly + Number(form.charges || 0)) / inc) * 100);
  }, [form.income, form.charges, sim.monthly]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (step === 1) {
      if (form.firstName.trim().length < 2) e.firstName = pt(lang, "apply.errFirstName");
      if (form.lastName.trim().length < 2) e.lastName = pt(lang, "apply.errLastName");
      const emailErr = validateEmail(form.email);
      if (emailErr) e.email = emailErr;
      const phoneErr = validatePhone(form.phone);
      if (phoneErr) e.phone = phoneErr;
      if (!form.birth) e.birth = pt(lang, "apply.errBirth");
      else {
        const age = (Date.now() - new Date(form.birth).getTime()) / 31557600000;
        if (age < 18) e.birth = pt(lang, "apply.errAdult");
        if (age > 90) e.birth = pt(lang, "apply.errBirthInvalid");
      }
      if (form.country !== "France" && form.city.trim().length < 2) e.city = pt(lang, "apply.errCity");
      if (form.country === "France" && form.city.trim().length < 2) e.city = pt(lang, "apply.errCity");
    }
    if (step === 2) {
      if (!form.income || Number(form.income) < 300) e.income = pt(lang, "apply.errIncome");
      if (form.charges && Number(form.charges) < 0) e.charges = pt(lang, "apply.errCharges");
      const ibanErr = validateIBAN(form.iban);
      if (ibanErr) e.iban = ibanErr;
    }
    if (step === 3 && !form.consent) e.consent = pt(lang, "apply.errConsent");
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (!validate()) return;
    if (step === 3) {
      setSubmitting(true);
      window.scrollTo({ top: 120, behavior: "smooth" });
      const finish = () => {
        setSubmitting(false);
        setSent(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
      };

      if (!apiEnabled) {
        setTimeout(finish, 2500);
        return;
      }

      (async () => {
        try {
          const items: { kind: ApiFile["kind"]; file: File }[] = [];
          if (form.identityRecto) items.push({ kind: "identity_recto", file: form.identityRecto });
          if (form.identityVerso) items.push({ kind: "identity_verso", file: form.identityVerso });
          if (form.incomeFile) items.push({ kind: "income", file: form.incomeFile });

          let targets: UploadTarget[] = [];
          try {
            targets = items.length
              ? await requestUploadUrls(items.map((i) => ({ kind: i.kind, name: i.file.name, type: i.file.type, size: i.file.size })))
              : [];
            await Promise.all(targets.map((t, i) => uploadToStorage(t, items[i].file)));
          } catch (uploadErr) {
            console.warn("Upload des pieces jointes impossible, envoi sans documents", uploadErr);
            targets = [];
          }

          const res = await submitApplication({
            kind: form.kind,
            profile: form.profile,
            purpose: form.purpose,
            amount: form.amount,
            months: form.months,
            monthly: sim.monthly,
            tann: sim.tann,
            taeg: sim.taeg,
            mtic: sim.mtic,
            civility: form.civility,
            firstName: form.firstName,
            lastName: form.lastName,
            email: form.email,
            phone: form.phone,
            birth: form.birth,
            country: form.country,
            city: form.city,
            employment: form.employment,
            seniority: form.seniority,
            income: Number(form.income) || 0,
            charges: Number(form.charges) || 0,
            housing: form.housing,
            iban: form.iban,
            consent: form.consent,
            marketing: form.marketing,
            documents: targets.map((t, i) => ({
              kind: t.kind,
              key: t.key,
              name: t.name,
              mime: items[i]?.file?.type ?? t.kind,
              size: items[i]?.file?.size ?? 0,
            })),
          });
          setRefNumber(res.refNumber);
          finish();
        } catch (err) {
          console.error(err);
          setSubmitting(false);
          setErrors((e) => ({ ...e, submit: "Error al enviar. Verifique su conexión e inténtelo de nuevo." }));
        }
      })();
      return;
    }
    setStep((s) => s + 1);
    window.scrollTo({ top: 120, behavior: "smooth" });
  };

  const field = (key: string) =>
    `w-full rounded-xl border bg-white px-4 py-3 text-sm font-medium text-nova-950 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:ring-4 ${
      errors[key]
        ? "border-rose-400 focus:ring-rose-100"
        : "border-slate-200 focus:border-nova-500 focus:ring-nova-100"
    }`;

  const Err = ({ k }: { k: string }) =>
    errors[k] ? <p className="mt-1.5 text-xs font-semibold text-rose-500">{errors[k]}</p> : null;

  function FileUpload({ label, accept, fileName, onSelect }: { label: string; accept: string; fileName: string | null; onSelect: (f: File | null) => void }) {
    const ref = useRef<HTMLInputElement>(null);
    return (
      <div>
        <p className="mb-1.5 text-sm font-semibold text-slate-600">{label}</p>
        <button
          type="button"
          onClick={() => ref.current?.click()}
          className={`flex w-full items-center gap-3 rounded-xl border-2 border-dashed px-4 py-5 text-left text-sm transition hover:border-nova-400 ${
            fileName ? "border-mint-400 bg-mint-50" : "border-slate-200 bg-white"
          }`}
        >
          <Upload className={`h-5 w-5 shrink-0 ${fileName ? "text-mint-600" : "text-slate-400"}`} />
          <span className="flex-1 truncate font-medium text-slate-700">
            {fileName ?? "Elegir un archivo"}
          </span>
          {fileName && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onSelect(null); if (ref.current) ref.current.value = ""; }}
              className="rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
              aria-label="Supprimer"
            >
              <span className="text-lg leading-none">&times;</span>
            </button>
          )}
        </button>
        <input ref={ref} type="file" accept={accept} className="hidden" onChange={(e) => onSelect(e.target.files?.[0] ?? null)} />
      </div>
    );
  }

  const st = stepTitles.map((_, i) => t(lang, ["step1Title","step2Title","step3Title","step4Title"][i]));

  if (submitting) {
    return (
      <main className="bg-slate-50 px-5 pt-28 pb-24 sm:px-8">
        <Helmet>
          <title>{pt(lang, "apply.analyzingTitle")} · CreditPlus</title>
          <meta name="description" content={pt(lang, "apply.analyzingText")} />
          <meta property="og:title" content={pt(lang, "apply.analyzingTitle")} />
          <meta property="og:description" content={pt(lang, "apply.analyzingText")} />
          <meta property="og:type" content="website" />
          <meta property="og:url" content="https://creditplus.example/demande" />
          <meta property="og:locale" content={countryInfo.locale} />
        </Helmet>
        <div className="mx-auto flex max-w-lg flex-col items-center justify-center py-24 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-nova-50">
            <span className="h-8 w-8 animate-spin rounded-full border-4 border-nova-200 border-t-nova-600" />
          </span>
          <h1 className="mt-7 text-2xl font-extrabold tracking-tight text-nova-950">
            {pt(lang, "apply.analyzingTitle")}
          </h1>
          <p className="mt-3 leading-relaxed text-slate-600">
            {pt(lang, "apply.analyzingText")}
          </p>
          <div className="mt-8 flex gap-2">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-2.5 w-2.5 animate-pulse rounded-full bg-nova-500"
                style={{ animationDelay: `${i * 300}ms`, animationDuration: "1.2s" }}
              />
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (sent) {
    return (
      <main className="bg-slate-50 px-5 pt-28 pb-24 sm:px-8">
        <Helmet>
          <title>{pt(lang, "apply.sentTitle")} · CreditPlus</title>
          <meta name="description" content={pt(lang, "apply.sentText").replace("{0}", "").replace("{1}", "").replace("{2}", "")} />
          <meta property="og:title" content={pt(lang, "apply.sentTitle")} />
          <meta property="og:description" content={pt(lang, "apply.sentText").replace("{0}", "").replace("{1}", "").replace("{2}", "")} />
          <meta property="og:type" content="website" />
          <meta property="og:url" content="https://creditplus.example/demande" />
          <meta property="og:locale" content={countryInfo.locale} />
        </Helmet>
        <div className="mx-auto grid max-w-4xl gap-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_30px_80px_-40px_rgba(12,36,64,0.5)] md:grid-cols-2">
          <img
            src={photos.signing}
            alt={pt(lang, "apply.altSigned")}
            className="h-full max-h-[420px] w-full object-cover"
          />
          <div className="p-8">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-500/15 text-mint-600">
              <PartyPopper className="h-7 w-7" />
            </span>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-nova-950">
              {fmt(pt(lang, "apply.sentTitleName"), form.firstName)}
            </h1>
            <p className="mt-4 leading-relaxed text-slate-600">
              {fmt(pt(lang, "apply.sentText"), euro(form.amount, 0), form.months, form.email)}
            </p>
            <div className="mt-6 rounded-2xl bg-nova-50 p-5">
              <p className="text-xs font-bold tracking-wider text-nova-700 uppercase">{pt(lang, "apply.refLabel")}</p>
              <p className="mt-1 font-mono text-lg font-extrabold tracking-wider text-nova-800">
                {refNumber}
              </p>
              <p className="mt-3 text-sm text-slate-600">
                {pt(lang, "apply.monthlyStudied")} <strong>{euro(sim.monthly)}</strong> · TAEG {nf(sim.taeg, 1)} %
              </p>
              <p className="mt-2 text-xs text-slate-500">{pt(lang, "apply.confirmEmail")}</p>
            </div>
            <a
              href="index.html"
              className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-nova-600 px-7 py-3.5 font-bold text-white shadow-lg shadow-nova-600/25 transition hover:-translate-y-0.5 hover:bg-nova-700"
            >
              {pt(lang, "apply.backHome")}
            </a>

            <div className="mt-6 border-t border-slate-100 pt-5">
              <p className="text-xs font-bold tracking-wider text-nova-700 uppercase">
                {pt(lang, "apply.sendAdvisor")}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {pt(lang, "apply.sendAdvisorText")}
              </p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                <a
                  href={whatsappUrl(
                    `Hola, acabo de enviar una solicitud de préstamo ${form.kind === "personnel" ? "personal" : "profesional"} de ${euro(form.amount, 0)} a ${form.months} meses.\n\nRef. expediente: ${refNumber}\nMensualidad: ${euro(sim.monthly)}\nMTIC: ${euro(sim.mtic)}\nTAEG: ${nf(sim.taeg, 1)} %\n\nDocumentos adjuntos:\n- Documento de identidad (anverso): ${form.identityRecto?.name ?? "no proporcionado"}\n- Documento de identidad (reverso): ${form.identityVerso?.name ?? "no proporcionado"}\n- Justificante de ingresos: ${form.incomeFile?.name ?? "no proporcionado"}\n\nPor favor contácteme a ${form.email} o al ${form.phone}.\n\nVer el expediente y los documentos: https://nova-one-hazel.vercel.app/admin.html?ref=${refNumber}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition hover:-translate-y-0.5 hover:bg-emerald-700"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                  WhatsApp
                </a>
                <a
                  href={`mailto:?subject=${encodeURIComponent(`Demande de prêt ${form.kind === "personnel" ? "personnel" : "professionnel"} - Nova`)}&body=${encodeURIComponent(
                    `Hola,\n\nLe envío mi solicitud de préstamo ${form.kind === "personnel" ? "personal" : "profesional"}.\n\nRef. expediente: ${refNumber}\nMonto: ${euro(form.amount, 0)}\nDuración: ${form.months} meses\nMensualidad: ${euro(sim.monthly)}\nTANN: ${nf(sim.tann, 3)} %\nTAEG: ${nf(sim.taeg, 1)} %\nMTIC: ${euro(sim.mtic)}\n\nDatos de contacto:\n- Nombre: ${form.civility} ${form.firstName} ${form.lastName}\n- Email: ${form.email}\n- Teléfono: ${form.phone}\n\nDocumentos adjuntos:\n- Documento de identidad (anverso): ${form.identityRecto?.name ?? "no proporcionado"}\n- Documento de identidad (reverso): ${form.identityVerso?.name ?? "no proporcionado"}\n- Justificante de ingresos: ${form.incomeFile?.name ?? "no proporcionado"}\n\nPor favor contácteme.\n\nVer el expediente y los documentos: https://nova-one-hazel.vercel.app/admin.html?ref=${refNumber}\n\nSaludos cordiales`
                  )}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-rose-600/25 transition hover:-translate-y-0.5 hover:bg-rose-700"
                >
                  <Mail className="h-4 w-4" />
                  Gmail
                </a>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-slate-50 px-5 pt-28 pb-24 sm:px-8">
        <Helmet>
          <title>Demande de prêt · CreditPlus</title>
          <meta name="description" content="Complétez votre demande de prêt personnel ou professionnel en 4 étapes." />
          <meta property="og:title" content="Demande de prêt · CreditPlus" />
          <meta property="og:description" content="Formulaire de demande de prêt en ligne : 4 étapes guidées, sans engagement." />
          <meta property="og:type" content="website" />
          <meta property="og:url" content="https://creditplus.example/demande" />
          <meta property="og:locale" content={countryInfo.locale} />
        </Helmet>
      <div className="mx-auto w-full max-w-5xl">
        <a
          href="index.html"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-nova-700"
        >
          <ArrowLeft className="h-4 w-4" /> {pt(lang, "apply.backHome")}
        </a>

        {/* Stepper */}
        <div className="mt-9 flex items-center">
          {st.map((t, i) => (
            <div key={t} className="flex flex-1 items-center last:flex-none">
              <button
                onClick={() => i < step && setStep(i)}
                className="flex items-center gap-2.5 text-left"
                disabled={i >= step}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold transition ${
                    i < step
                      ? "bg-mint-500 text-white"
                      : i === step
                        ? "bg-nova-600 text-white ring-4 ring-nova-100"
                        : "bg-white text-slate-400 ring-1 ring-slate-200"
                  }`}
                >
                  {i < step ? <Check className="h-4.5 w-4.5" /> : i + 1}
                </span>
                <span
                  className={`hidden text-sm font-semibold sm:block ${
                    i <= step ? "text-nova-900" : "text-slate-400"
                  }`}
                >
                  {t}
                </span>
              </button>
              {i < stepTitles.length - 1 && (
                <span className={`mx-3 h-0.5 flex-1 rounded ${i < step ? "bg-mint-500" : "bg-slate-200"}`} />
              )}
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.45fr_0.55fr]">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
            {/* STEP 1 — loan */}
            {step === 0 && (
              <div className="space-y-8">
                <div>
                  <p className="text-sm font-bold text-nova-950">Tipo de financiación</p>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {(
                      [
                        ["personnel", "Préstamo personal", User],
                        ["professionnel", "Préstamo profesional", Briefcase],
                      ] as const
                    ).map(([k, label, Icon]) => (
                      <button
                        key={k}
                        onClick={() => {
                          set("kind", k);
                          set("purpose", (k === "personnel" ? personalPurposes : proPurposes)[0].id);
                        }}
                        className={`rounded-2xl border p-4 text-left transition ${
                          form.kind === k
                            ? "border-nova-600 bg-nova-50 ring-2 ring-nova-100"
                            : "border-slate-200 hover:border-nova-300"
                        }`}
                      >
                        <Icon className={`h-5 w-5 ${form.kind === k ? "text-nova-600" : "text-slate-400"}`} />
                        <p className="mt-2 text-sm font-extrabold text-nova-950">{label}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-bold text-nova-950">Objeto del financiamiento</p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    {purposeList.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => set("purpose", p.id)}
                        className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                          form.purpose === p.id
                            ? "border-nova-600 bg-nova-600 text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:border-nova-300"
                        }`}
                      >
                        {pt(lang, p.labelKey)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <label className="text-sm font-bold text-nova-950">Monto deseado</label>
                    <span className="text-2xl font-extrabold text-nova-700">{currency(form.amount, countryInfo.currency, 0)}</span>
                  </div>
                  <input
                    type="range"
                    min={1000}
                    max={75000}
                    step={500}
                    value={form.amount}
                    onChange={(e) => set("amount", Number(e.target.value))}
                    style={{
                      background: `linear-gradient(90deg, var(--color-nova-600) ${
                        ((form.amount - 1000) / 74000) * 100
                      }%, #e2e8f0 ${((form.amount - 1000) / 74000) * 100}%)`,
                    }}
                    className="mt-4 h-2 w-full rounded-full"
                  />
                </div>

                <div>
                  <div className="flex items-end justify-between gap-2">
                    <label className="text-sm font-bold text-nova-950">Plazo de reembolso</label>
                    <span className="text-2xl font-extrabold text-nova-700">{form.months} {pt(lang, "sim.monthsUnit")}</span>
                  </div>
                  <input
                    type="range"
                    min={18}
                    max={84}
                    step={6}
                    value={form.months}
                    onChange={(e) => set("months", Number(e.target.value))}
                    style={{
                      background: `linear-gradient(90deg, var(--color-nova-600) ${
                        ((form.months - 18) / 66) * 100
                      }%, #e2e8f0 ${((form.months - 18) / 66) * 100}%)`,
                    }}
                    className="mt-4 h-2 w-full rounded-full"
                  />
                </div>
              </div>
            )}

            {/* STEP 2 — identity */}
            {step === 1 && (
              <div className="space-y-6">
                <div>
                  <p className="mb-2 text-sm font-bold text-nova-950">{pt(lang, "apply.civility")}</p>
                  <div className="flex gap-2.5">
                    {[["Mme", "apply.mrs"], ["M.", "apply.mr"], ["Autre", "apply.other"]].map(([val, labelKey]) => (
                      <button
                        key={val}
                        onClick={() => set("civility", val)}
                        className={`rounded-xl border px-5 py-2.5 text-sm font-bold transition ${
                          form.civility === val
                            ? "border-nova-600 bg-nova-600 text-white"
                            : "border-slate-200 text-slate-600 hover:border-nova-300"
                        }`}
                      >
                        {pt(lang, labelKey)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-600">Nombre</label>
                    <input
                      value={form.firstName}
                      onChange={(e) => set("firstName", e.target.value)}
                      placeholder="Camille"
                      className={field("firstName")}
                    />
                    <Err k="firstName" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-600">Apellido</label>
                    <input
                      value={form.lastName}
                      onChange={(e) => set("lastName", e.target.value)}
                      placeholder="Rousseau"
                      className={field("lastName")}
                    />
                    <Err k="lastName" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-600">
                      <Mail className="mr-1 inline h-3.5 w-3.5" /> Correo electrónico
                    </label>
                    <input
                      value={form.email}
                      onChange={(e) => set("email", e.target.value)}
                      placeholder="camille@email.com"
                      className={field("email")}
                    />
                    <Err k="email" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-600">
                      <Phone className="mr-1 inline h-3.5 w-3.5" /> Teléfono móvil
                    </label>
                    <input
                      value={form.phone}
                      onChange={(e) => set("phone", e.target.value)}
                      placeholder={countryInfo.phoneExample}
                      className={field("phone")}
                    />
                    <Err k="phone" />
                  </div>
                  <div>
                    <label htmlFor="birth" className="mb-1.5 block text-sm font-semibold text-slate-600">
                      Fecha de nacimiento
                    </label>
                    <input
                      id="birth"
                      type="date"
                      value={form.birth}
                      onChange={(e) => set("birth", e.target.value)}
                      className={field("birth")}
                    />
                    <Err k="birth" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-600">País de residencia</label>
                    <select
                      value={form.country}
                      onChange={(e) => set("country", e.target.value)}
                      className={field("country")}
                    >
                      {countryNames.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="city" className="mb-1.5 block text-sm font-semibold text-slate-600">Ciudad</label>
                    <input
                      id="city"
                      value={form.city}
                      onChange={(e) => set("city", e.target.value)}
                      placeholder="Zaragoza"
                      className={field("city")}
                    />
                    <Err k="city" />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3 — situation */}
            {step === 2 && (
              <div className="space-y-7">
                <div>
                  <p className="mb-3 text-sm font-bold text-nova-950">Situación laboral</p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {employmentOptions.map((o) => {
                      const active = form.employment === o.id;
                      return (
                        <button
                          key={o.id}
                          onClick={() => set("employment", o.id)}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-xs font-bold transition ${
                            active
                              ? "border-nova-600 bg-nova-50 text-nova-800 ring-2 ring-nova-100"
                              : "border-slate-200 text-slate-600 hover:border-nova-300"
                          }`}
                        >
                          <o.icon className={`h-4 w-4 shrink-0 ${active ? "text-nova-600" : "text-slate-400"}`} />
                          {o.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-600">
                      {pt(lang, "apply.seniority")}
                    </label>
                    <select
                      value={form.seniority}
                      onChange={(e) => set("seniority", e.target.value)}
                      className={field("seniority")}
                    >
                      {[["Moins d'1 an", "apply.seniority0"], ["1 à 3 ans", "apply.seniority1"], ["3 à 5 ans", "apply.seniority2"], ["Plus de 5 ans", "apply.seniority3"]].map(([val, labelKey]) => (
                        <option key={val} value={val}>{pt(lang, labelKey)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-600">
                      <Wallet className="mr-1 inline h-3.5 w-3.5" /> {t(lang, "income")} ({countryInfo.currency})
                    </label>
                    <input
                      type="number"
                      value={form.income}
                      onChange={(e) => set("income", e.target.value)}
                      placeholder={`2 400 ${countryInfo.currency}`}
                      className={field("income")}
                    />
                    <Err k="income" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-600">
                      Cargos mensuales (alquiler, créditos)
                    </label>
                    <input
                      type="number"
                      value={form.charges}
                      onChange={(e) => set("charges", e.target.value)}
                      placeholder="850"
                      className={field("charges")}
                    />
                    <Err k="charges" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-600">
                      <Home className="mr-1 inline h-3.5 w-3.5" /> Situación de vivienda
                    </label>
                    <select
                      value={form.housing}
                      onChange={(e) => set("housing", e.target.value)}
                      className={field("housing")}
                    >
                      {housingOptions.map((h) => (
                        <option key={h}>{h}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-semibold text-slate-600">
                      IBAN de pago <span className="font-normal text-slate-400">(opcional)</span>
                    </label>
                    <input
                      value={form.iban}
                      onChange={(e) => set("iban", e.target.value.toUpperCase())}
                      placeholder={`${countryInfo.code}76 3000 6000 0112 3456 7890 189`}
                      className={`${field("iban")} font-mono tracking-wider`}
                    />
                    <Err k="iban" />
                  </div>
                </div>

                {rateEffort !== null && (
                  <div
                    className={`rounded-2xl border p-5 ${
                      rateEffort > 40
                        ? "border-amber-300 bg-amber-50"
                        : "border-mint-500/30 bg-mint-500/10"
                    }`}
                  >
                    <p className="text-sm font-extrabold text-nova-950">
                      Taux d'endettement estimé : {rateEffort} %
                    </p>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white">
                      <div
                        className={`h-full rounded-full ${rateEffort > 40 ? "bg-amber-500" : "bg-mint-500"}`}
                        style={{ width: `${Math.min(rateEffort, 100)}%` }}
                      />
                    </div>
                    <p className="mt-2.5 text-xs text-slate-600">
                      {rateEffort > 40
                        ? "Au-delà de 40 %, un allongement de la durée ou un montant plus faible améliore vos chances d'acceptation."
                        : "Votre capacité de remboursement se situe dans les seuils habituellement acceptés."}
                    </p>
                  </div>
                )}

                {/* Documents upload */}
                <div className="border-t border-slate-100 pt-6">
                  <p className="text-sm font-bold text-nova-950">
                    <Image className="mr-1.5 inline h-4 w-4 text-nova-600" />
                    Documentos justificativos
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {pt(lang, "apply.docsNote")}
                  </p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <FileUpload
                      label="Documento de identidad (anverso)"
                      accept=".jpg,.jpeg,.png,.pdf"
                      fileName={form.identityRecto?.name ?? null}
                      onSelect={(f) => set("identityRecto", f)}
                    />
                    <FileUpload
                      label="Documento de identidad (reverso)"
                      accept=".jpg,.jpeg,.png,.pdf"
                      fileName={form.identityVerso?.name ?? null}
                      onSelect={(f) => set("identityVerso", f)}
                    />
                    <FileUpload
                      label="Justificante de ingresos"
                      accept=".jpg,.jpeg,.png,.pdf"
                      fileName={form.incomeFile?.name ?? null}
                      onSelect={(f) => set("incomeFile", f)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4 — summary */}
            {step === 3 && (
              <div>
                <h2 className="text-lg font-extrabold text-nova-950">Verifique su solicitud</h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
                    {[
                      ["apply.rowType", form.kind === "personnel" ? "Préstamo personal" : "Préstamo profesional"],
                      ["apply.rowPurpose", pt(lang, (purposeList.find((p) => p.id === form.purpose) ?? purposeList[0]).labelKey)],
                      ["apply.rowAmount", euro(form.amount, 0)],
                      ["apply.rowDuration", `${form.months} ${pt(lang, "sim.monthsUnit")}`],
                      ["apply.rowMonthly", euro(sim.monthly)],
                      ["TANN / TAEG", `${nf(sim.tann, 3)} % · ${nf(sim.taeg, 1)} %`],
                      ["MTIC", euro(sim.mtic)],
                    ].map(([k, v]) => (
                      <div key={k as string} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <dt className="text-slate-500">{k.startsWith("apply.") ? pt(lang, k as string) : k}</dt>
                        <dd className="text-right font-bold text-nova-950">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
                    {[
                      ["apply.rowApplicant", `${form.civility} ${form.firstName} ${form.lastName}`],
                      ["Email", form.email],
                      ["apply.rowPhone", form.phone],
                      ["apply.rowResidence", `${form.city}, ${form.country}`],
                      ["apply.rowEmployment", employmentOptions.find((e) => e.id === form.employment)?.label ?? "—"],
                      ["apply.rowIncome", form.income ? `${nf(Number(form.income), 0)} €` : "—"],
                      ["apply.rowHousing", form.housing],
                    ].map(([k, v]) => (
                      <div key={k as string} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <dt className="text-slate-500">{k.startsWith("apply.") ? pt(lang, k as string) : k}</dt>
                        <dd className="max-w-[55%] truncate text-right font-bold text-nova-950">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="mt-6 space-y-3">
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-slate-50 p-4">
                    <input
                      type="checkbox"
                      checked={form.consent}
                      onChange={(e) => set("consent", e.target.checked)}
                      className="mt-0.5 h-5 w-5 accent-nova-600"
                    />
                    <span className="text-sm text-slate-600">
                      J'accepte la politique de confidentialité et autorise CreditPlus ainsi que ses partenaires
                      bancaires agréés à étudier ma demande.
                    </span>
                  </label>
                  <Err k="consent" />
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-slate-50 p-4">
                    <input
                      type="checkbox"
                      checked={form.marketing}
                      onChange={(e) => set("marketing", e.target.checked)}
                      className="mt-0.5 h-5 w-5 accent-nova-600"
                    />
                    <span className="text-sm text-slate-600">
                      Je souhaite recevoir le suivi de mon dossier et les offres promotionnelles par email.
                    </span>
                  </label>
                </div>
              </div>
            )}

            <div className="mt-9 flex items-center justify-between gap-4">
              <button
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-slate-600 transition enabled:hover:bg-slate-100 disabled:opacity-0"
              >
                <ArrowLeft className="h-4 w-4" /> Anterior
              </button>
              {errors.submit && (
                <p className="max-w-xs text-right text-sm font-semibold text-rose-600">{errors.submit}</p>
              )}
              <button
                onClick={next}
                className="group inline-flex items-center gap-2 rounded-2xl bg-nova-600 px-7 py-3.5 font-bold text-white shadow-lg shadow-nova-600/25 transition hover:-translate-y-0.5 hover:bg-nova-700"
              >
                {step === 3 ? "Enviar mi solicitud" : "Continuar"}
                <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
              </button>
            </div>
          </div>

          {/* Sidebar */}
          <aside className="h-fit space-y-4 lg:sticky lg:top-28">
            <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-nova-950 to-nova-800 text-white">
              <div className="flex items-center gap-2 bg-amber-400 px-4 py-2">
                <p className="text-[10px] font-extrabold tracking-wider text-amber-900 uppercase">
                  {pt(lang, "apply.promoBanner")}
                </p>
              </div>
              <div className="p-6">
                <p className="text-[11px] font-bold tracking-widest text-nova-200 uppercase">{pt(lang, "apply.yourSim")}</p>
                <p className="mt-2 text-3xl font-extrabold">{currency(form.amount, countryInfo.currency, 0)}</p>
                <p className="text-sm text-nova-200">
                  {fmt(pt(lang, "apply.yourSimLine"), form.months, nf(sim.tann, 3))}
                </p>
                <div className="mt-5 border-t border-white/15 pt-4">
                  <p className="text-sm text-nova-200">{pt(lang, "apply.rowMonthly")}</p>
                  <p className="text-2xl font-extrabold text-mint-400">{currency(sim.monthly, countryInfo.currency)}</p>
                </div>
                <div className="mt-4 flex justify-between border-t border-white/15 pt-4 text-sm">
                  <span className="text-nova-200">MTIC</span>
                  <span className="font-bold">{euro(sim.mtic)}</span>
                </div>
              </div>
            </div>

            <img
              src={photos.advisor}
              alt={pt(lang, "apply.altAdvisorSide")}
              loading="lazy"
              className="hidden h-40 w-full rounded-3xl object-cover lg:block"
            />

            <div className="rounded-3xl border border-slate-200 bg-white p-6">
              <p className="flex items-center gap-2 text-sm font-bold text-nova-950">
                <Lock className="h-4 w-4 text-mint-500" /> {pt(lang, "apply.secureTitle")}
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
                {[
                  [ShieldCheck, "apply.secure1"],
                  [Landmark, "apply.secure2"],
                  [Clock3, "apply.secure3"],
                  [CheckCircle2, "apply.secure4"],
                ].map(([Icon, labelKey]) => {
                  const I = Icon as typeof ShieldCheck;
                  return (
                    <li key={labelKey as string} className="flex items-center gap-2">
                      <I className="h-4 w-4 shrink-0 text-mint-500" /> {pt(lang, labelKey as string)}
                    </li>
                  );
                })}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
