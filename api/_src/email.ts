import nodemailer from "nodemailer";

interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
}

interface ApplicationEmailData {
  refNumber: string;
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
  firstName: string;
  lastName: string;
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
  iban?: string;
  consent: boolean;
  marketing: boolean;
  documents: { kind: string; name: string }[];
}

function getEmailConfig(): EmailConfig | null {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !port || !user || !pass) {
    console.warn("Email configuration incomplete. Skipping email notification.");
    return null;
  }

  return {
    host,
    port: parseInt(port, 10),
    secure: parseInt(port, 10) === 465,
    auth: { user, pass },
  };
}

function createTransporter(config: EmailConfig) {
  return nodemailer.createTransport(config);
}

function formatCurrency(amount: number, currency = "$"): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: currency.replace("$", "USD"),
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatNumber(num: number, decimals = 2): string {
  return num.toLocaleString("fr-FR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function getPurposeLabel(kind: string, purpose: string): string {
  const purposes: Record<string, Record<string, string>> = {
    personnel: {
      travaux: "Travaux & rénovation",
      auto: "Voiture / moto",
      regroupement: "Regroupement de crédits",
      etudes: "Études & formation",
      voyage: "Voyage & loisirs",
      sante: "Santé & imprévus",
      tresorerie: "Trésorerie",
      equipement: "Équipement & matériel",
      local: "Local commercial",
      stock: "Achat de stock",
      recrutement: "Recrutement",
      croissance: "Développement",
    },
    professionnel: {
      tresorerie: "Trésorerie",
      equipement: "Équipement & matériel",
      local: "Local commercial",
      stock: "Achat de stock",
      recrutement: "Recrutement",
      croissance: "Développement",
    },
  };
  return purposes[kind]?.[purpose] ?? purpose;
}

function getProfileLabel(profile: string): string {
  return profile === "prestige" ? "Prestige (revenus > 3 500 $ net)" : "Particuliers (barème standard)";
}

function getEmploymentLabel(employment: string): string {
  const labels: Record<string, string> = {
    cdi: "CDI",
    cdd: "CDD / Intérim",
    independant: "Indépendant",
    fonctionnaire: "Fonctionnaire",
    retraite: "Retraité",
    autre: "Autre situation",
  };
  return labels[employment] ?? employment;
}

function getHousingLabel(housing: string): string {
  return housing;
}

export async function sendApplicationNotification(data: ApplicationEmailData): Promise<boolean> {
  const config = getEmailConfig();
  if (!config) return false;

  const transporter = createTransporter(config);
  const from = process.env.EMAIL_FROM || "CreditoPlus <noreply@creditplus.example>";
  const to = process.env.EMAIL_TO || "carranzacreditoplus@gmail.com";

  const purposeLabel = getPurposeLabel(data.kind, data.purpose);
  const profileLabel = getProfileLabel(data.profile);
  const employmentLabel = getEmploymentLabel(data.employment);
  const housingLabel = getHousingLabel(data.housing);

  const documentsList = data.documents
    .map((d) => `  • ${d.kind === "identity_recto" ? "Carte d'identité (recto)" : d.kind === "identity_verso" ? "Carte d'identité (verso)" : "Justificatif de revenus"} : ${d.name}`)
    .join("\n");

  const text = `
Nouvelle demande de prêt reçue - ${data.refNumber}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DÉTAILS DU PRÊT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Type de financement : ${data.kind === "personnel" ? "Prêt personnel" : "Prêt professionnel"}
Profil : ${profileLabel}
Objet : ${purposeLabel}
Montant demandé : ${formatCurrency(data.amount)}
Durée : ${data.months} mois
Mensualité : ${formatCurrency(data.monthly)}
TANN : ${formatNumber(data.tann, 3)} %
TAEG : ${formatNumber(data.taeg, 1)} %
MTIC : ${formatCurrency(data.mtic)}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
INFORMATIONS DEMANDEUR
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Civilité : ${data.civility}
Prénom : ${data.firstName}
Nom : ${data.lastName}
Email : ${data.email}
Téléphone : ${data.phone}
Date de naissance : ${data.birth}
Pays de résidence : ${data.country}
Ville : ${data.city}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SITUATION PROFESSIONNELLE & FINANCIÈRE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Emploi : ${employmentLabel}
Ancienneté : ${data.seniority}
Revenu net mensuel : ${formatCurrency(data.income)}
Charges mensuelles : ${formatCurrency(data.charges)}
Logement : ${housingLabel}
IBAN : ${data.iban || "Non fourni"}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PIÈCES JOINTES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${documentsList || "Aucune pièce jointe fournie"}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Consentement RGPD : ${data.consent ? "Accepté" : "Non accepté"}
Marketing : ${data.marketing ? "Accepté" : "Refusé"}
  `.trim();

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #0f2a5e 0%, #0e7490 100%); color: white; padding: 30px; border-radius: 12px 12px 0 0; }
    .header h1 { margin: 0; font-size: 24px; }
    .header .ref { font-size: 14px; opacity: 0.9; margin-top: 8px; font-family: monospace; }
    .content { background: #f8fafc; border: 1px solid #e2e8f0; border-top: none; padding: 30px; border-radius: 0 0 12px 12px; }
    .section { background: white; border-radius: 8px; padding: 20px; margin-bottom: 20px; border: 1px solid #e2e8f0; }
    .section h2 { margin: 0 0 16px 0; font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #0f2a5e; border-bottom: 2px solid #0e7490; padding-bottom: 8px; }
    .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f1f5f9; }
    .row:last-child { border-bottom: none; }
    .label { color: #64748b; font-size: 14px; }
    .value { font-weight: 600; color: #1e293b; text-align: right; }
    .highlight { color: #0e7490; font-weight: 700; }
    .documents { font-size: 14px; }
    .documents ul { margin: 0; padding-left: 20px; }
    .documents li { margin: 4px 0; }
    .footer { text-align: center; margin-top: 20px; padding-top: 20px; border-top: 1px solid #e2e8f0; color: #64748b; font-size: 12px; }
    .consent { display: flex; justify-content: space-between; padding: 8px 0; font-size: 13px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>🔔 Nouvelle demande de prêt</h1>
    <div class="ref">${data.refNumber}</div>
  </div>
  <div class="content">
    <div class="section">
      <h2>Détails du prêt</h2>
      <div class="row"><span class="label">Type</span><span class="value">${data.kind === "personnel" ? "Prêt personnel" : "Prêt professionnel"}</span></div>
      <div class="row"><span class="label">Profil</span><span class="value">${profileLabel}</span></div>
      <div class="row"><span class="label">Objet</span><span class="value">${purposeLabel}</span></div>
      <div class="row"><span class="label">Montant</span><span class="value highlight">${formatCurrency(data.amount)}</span></div>
      <div class="row"><span class="label">Durée</span><span class="value">${data.months} mois</span></div>
      <div class="row"><span class="label">Mensualité</span><span class="value highlight">${formatCurrency(data.monthly)}</span></div>
      <div class="row"><span class="label">TANN</span><span class="value">${formatNumber(data.tann, 3)} %</span></div>
      <div class="row"><span class="label">TAEG</span><span class="value">${formatNumber(data.taeg, 1)} %</span></div>
      <div class="row"><span class="label">MTIC</span><span class="value highlight">${formatCurrency(data.mtic)}</span></div>
    </div>

    <div class="section">
      <h2>Informations demandeur</h2>
      <div class="row"><span class="label">Civilité</span><span class="value">${data.civility}</span></div>
      <div class="row"><span class="label">Prénom</span><span class="value">${data.firstName}</span></div>
      <div class="row"><span class="label">Nom</span><span class="value">${data.lastName}</span></div>
      <div class="row"><span class="label">Email</span><span class="value"><a href="mailto:${data.email}">${data.email}</a></span></div>
      <div class="row"><span class="label">Téléphone</span><span class="value"><a href="tel:${data.phone}">${data.phone}</a></span></div>
      <div class="row"><span class="label">Naissance</span><span class="value">${data.birth}</span></div>
      <div class="row"><span class="label">Pays</span><span class="value">${data.country}</span></div>
      <div class="row"><span class="label">Ville</span><span class="value">${data.city}</span></div>
    </div>

    <div class="section">
      <h2>Situation professionnelle & financière</h2>
      <div class="row"><span class="label">Emploi</span><span class="value">${employmentLabel}</span></div>
      <div class="row"><span class="label">Ancienneté</span><span class="value">${data.seniority}</span></div>
      <div class="row"><span class="label">Revenu net</span><span class="value">${formatCurrency(data.income)}</span></div>
      <div class="row"><span class="label">Charges</span><span class="value">${formatCurrency(data.charges)}</span></div>
      <div class="row"><span class="label">Logement</span><span class="value">${housingLabel}</span></div>
      <div class="row"><span class="label">IBAN</span><span class="value">${data.iban || "Non fourni"}</span></div>
    </div>

    <div class="section documents">
      <h2>Pièces jointes</h2>
      ${data.documents.length > 0 ? `
        <ul>
          ${data.documents.map(d => `
            <li>${d.kind === "identity_recto" ? "📄 Carte d'identité (recto)" : d.kind === "identity_verso" ? "📄 Carte d'identité (verso)" : "📄 Justificatif de revenus"} : <strong>${d.name}</strong></li>
          `).join("")}
        </ul>
      ` : "<p>Aucune pièce jointe fournie</p>"}
    </div>

    <div class="section">
      <h2>Consentements</h2>
      <div class="consent"><span>RGPD</span><span class="${data.consent ? "highlight" : ""}">${data.consent ? "✅ Accepté" : "❌ Refusé"}</span></div>
      <div class="consent"><span>Marketing</span><span class="${data.marketing ? "highlight" : ""}">${data.marketing ? "✅ Accepté" : "❌ Refusé"}</span></div>
    </div>

    <div class="footer">
      CreditoPlus • Système de notification automatique<br>
      Répondez à cet email pour contacter le demandeur directement.
    </div>
  </div>
</body>
</html>
  `.trim();

  try {
    await transporter.sendMail({
      from,
      to,
      subject: `🔔 Nouvelle demande ${data.kind === "personnel" ? "personnelle" : "professionnelle"} - ${data.refNumber} - ${formatCurrency(data.amount)}`,
      text,
      html,
    });
    console.log(`Email notification sent for application ${data.refNumber}`);
    return true;
  } catch (error) {
    console.error("Failed to send email notification:", error);
    return false;
  }
}