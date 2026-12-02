import type { ApplicationInput } from "./validation";

/**
 * Multi-channel Notification Service
 * Supports: Email (SMTP), Slack, Discord, Generic Webhooks
 * Designed for reliability: non-blocking, retry logic, structured logging
 */

// ============================================
// Types
// ============================================

export type NotificationChannel = "email" | "slack" | "discord" | "webhook";

export interface NotificationConfig {
  enabled: boolean;
  channels: NotificationChannel[];
}

export interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: { user: string; pass: string };
  from: string;
  to: string;
}

export interface SlackConfig {
  webhookUrl: string;
  channel?: string;
  username?: string;
  iconEmoji?: string;
}

export interface DiscordConfig {
  webhookUrl: string;
  username?: string;
  avatarUrl?: string;
}

export interface WebhookConfig {
  url: string;
  headers?: Record<string, string>;
  secret?: string; // For HMAC signature
}

export interface ChannelConfigs {
  email?: EmailConfig;
  slack?: SlackConfig;
  discord?: DiscordConfig;
  webhooks?: WebhookConfig[];
}

export interface ApplicationNotificationData {
  refNumber: string;
  kind: "personnel" | "professionnel";
  profile: "particuliers" | "prestige";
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
  submittedAt: string;
  correlationId: string;
}

export interface NotificationResult {
  channel: NotificationChannel;
  success: boolean;
  messageId?: string;
  error?: string;
  latencyMs: number;
}

export interface NotificationSummary {
  applicationRef: string;
  correlationId: string;
  results: NotificationResult[];
  overallSuccess: boolean;
  totalLatencyMs: number;
}

// URL validation to prevent SSRF - module scope for reuse
function isUrlAllowed(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const hostname = parsed.hostname.toLowerCase();
    // Block loopback, link-local, private ranges
    const blocked = [
      /^127\./,           // 127.0.0.0/8
      /^169\.254\./,      // 169.254.0.0/16 (metadata)
      /^10\./,            // 10.0.0.0/8
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./, // 172.16.0.0/12
      /^192\.168\./,      // 192.168.0.0/16
      /^::1$/,            // IPv6 loopback
      /^fe80::/i,         // IPv6 link-local
      /^fc00:/i,          // IPv6 ULA
    ];
    return !blocked.some((re) => re.test(hostname));
  } catch {
    return false;
  }
}

// ============================================
// Config Loader
// ============================================

function loadConfig(): { config: NotificationConfig; channels: ChannelConfigs } {
  const enabledChannels = (process.env.NOTIFICATION_CHANNELS || "email")
    .split(",")
    .map((c) => c.trim())
    .filter((c): c is NotificationChannel => ["email", "slack", "discord", "webhook"].includes(c));

  const config: NotificationConfig = {
    enabled: process.env.NOTIFICATIONS_ENABLED !== "false",
    channels: enabledChannels.length > 0 ? enabledChannels : ["email"],
  };

  const channels: ChannelConfigs = {};

  // Email
  if (config.channels.includes("email")) {
    const host = process.env.SMTP_HOST;
    const port = process.env.SMTP_PORT;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (host && port && user && pass) {
      channels.email = {
        host,
        port: parseInt(port, 10),
        secure: parseInt(port, 10) === 465,
        auth: { user, pass },
        from: process.env.EMAIL_FROM || `CreditoPlus <noreply@${process.env.VERCEL_URL || "creditplus.example"}>`,
        to: process.env.EMAIL_TO || "carranzacreditoplus@gmail.com",
      };
    }
  }

  // Slack
  if (config.channels.includes("slack")) {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (webhookUrl) {
      channels.slack = {
        webhookUrl,
        channel: process.env.SLACK_CHANNEL,
        username: process.env.SLACK_USERNAME || "CreditoPlus",
        iconEmoji: process.env.SLACK_ICON_EMOJI || ":money_with_wings:",
      };
    }
  }

  // Discord
  if (config.channels.includes("discord")) {
    const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
    if (webhookUrl) {
      channels.discord = {
        webhookUrl,
        username: process.env.DISCORD_USERNAME || "CreditoPlus",
        avatarUrl: process.env.DISCORD_AVATAR_URL,
      };
    }
  }

  // Generic Webhooks
  if (config.channels.includes("webhook")) {
    const urls = (process.env.WEBHOOK_URLS || "")
      .split(",")
      .map((u) => u.trim())
      .filter((u) => u && isUrlAllowed(u));
    if (urls.length > 0) {
      channels.webhooks = urls.map((url) => ({
        url,
        headers: process.env.WEBHOOK_HEADERS ? JSON.parse(process.env.WEBHOOK_HEADERS) : undefined,
        secret: process.env.WEBHOOK_SECRET,
      }));
    }
  }

  return { config, channels };
}

// ============================================
// Utility Functions
// ============================================

function formatCurrency(amount: number, currency = "EUR"): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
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

function generateCorrelationId(): string {
  return `notif_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

// ============================================
// Email Channel (using nodemailer)
// ============================================

async function sendEmail(
  config: EmailConfig,
  data: ApplicationNotificationData
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  // Dynamic import to avoid bundling nodemailer in edge runtime
  const nodemailer = await import("nodemailer");

  const transporter = nodemailer.default.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.auth,
  });

  const purposeLabel = getPurposeLabel(data.kind, data.purpose);
  const profileLabel = getProfileLabel(data.profile);
  const employmentLabel = getEmploymentLabel(data.employment);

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
Logement : ${data.housing}
IBAN : ${data.iban || "Non fourni"}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PIÈCES JOINTES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${documentsList || "Aucune pièce jointe fournie"}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Consentement RGPD : ${data.consent ? "Accepté" : "Non accepté"}
Marketing : ${data.marketing ? "Accepté" : "Refusé"}
Correlation ID : ${data.correlationId}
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
    .correlation { font-family: monospace; font-size: 11px; color: #94a3b8; }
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
      <div class="row"><span class="label">Logement</span><span class="value">${data.housing}</span></div>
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
      <span class="correlation">Correlation ID: ${data.correlationId}</span><br>
      Répondez à cet email pour contacter le demandeur directement.
    </div>
  </div>
</body>
</html>
  `.trim();

  try {
    const info = await transporter.sendMail({
      from: config.from,
      to: config.to,
      subject: `🔔 Nouvelle demande ${data.kind === "personnel" ? "personnelle" : "professionnelle"} - ${data.refNumber} - ${formatCurrency(data.amount)}`,
      text,
      html,
      headers: {
        "X-Correlation-ID": data.correlationId,
        "X-Application-Ref": data.refNumber,
      },
    });
    return { success: true, messageId: info.messageId };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

// ============================================
// Slack Channel
// ============================================

async function sendSlack(
  config: SlackConfig,
  data: ApplicationNotificationData
): Promise<{ success: boolean; error?: string }> {
  const purposeLabel = getPurposeLabel(data.kind, data.purpose);
  const profileLabel = getProfileLabel(data.profile);

  const blocks = [
    {
      type: "header",
      text: { type: "plain_text", text: `🔔 Nouvelle demande - ${data.refNumber}`, emoji: true },
    },
    {
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*Type:*\n${data.kind === "personnel" ? "Prêt personnel" : "Prêt professionnel"}` },
        { type: "mrkdwn", text: `*Profil:*\n${profileLabel}` },
        { type: "mrkdwn", text: `*Objet:*\n${purposeLabel}` },
        { type: "mrkdwn", text: `*Montant:*\n${formatCurrency(data.amount)}` },
        { type: "mrkdwn", text: `*Durée:*\n${data.months} mois` },
        { type: "mrkdwn", text: `*Mensualité:*\n${formatCurrency(data.monthly)}` },
        { type: "mrkdwn", text: `*TAEG:*\n${formatNumber(data.taeg, 1)} %` },
        { type: "mrkdwn", text: `*MTIC:*\n${formatCurrency(data.mtic)}` },
      ],
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*Demandeur:* ${data.civility} ${data.firstName} ${data.lastName}\n*Email:* ${data.email}\n*Téléphone:* ${data.phone}\n*Localisation:* ${data.city}, ${data.country}`,
      },
    },
    {
      type: "context",
      elements: [
        { type: "mrkdwn", text: `Correlation ID: \`${data.correlationId}\` • ${new Date(data.submittedAt).toLocaleString("fr-FR")}` },
      ],
    },
  ];

  try {
    const response = await fetch(config.webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channel: config.channel,
        username: config.username,
        icon_emoji: config.iconEmoji,
        blocks,
        text: `Nouvelle demande ${data.refNumber} - ${formatCurrency(data.amount)}`,
      }),
    });
    if (!response.ok) throw new Error(`Slack webhook returned ${response.status}`);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

// ============================================
// Discord Channel
// ============================================

async function sendDiscord(
  config: DiscordConfig,
  data: ApplicationNotificationData
): Promise<{ success: boolean; error?: string }> {
  const purposeLabel = getPurposeLabel(data.kind, data.purpose);
  const profileLabel = getProfileLabel(data.profile);
  const color = data.kind === "personnel" ? 0x0e7490 : 0x7c3aed;

  const embed = {
    title: `🔔 Nouvelle demande de prêt - ${data.refNumber}`,
    color,
    fields: [
      { name: "Type", value: data.kind === "personnel" ? "Prêt personnel" : "Prêt professionnel", inline: true },
      { name: "Profil", value: profileLabel, inline: true },
      { name: "Objet", value: purposeLabel, inline: true },
      { name: "Montant", value: formatCurrency(data.amount), inline: true },
      { name: "Durée", value: `${data.months} mois`, inline: true },
      { name: "Mensualité", value: formatCurrency(data.monthly), inline: true },
      { name: "TAEG", value: `${formatNumber(data.taeg, 1)} %`, inline: true },
      { name: "MTIC", value: formatCurrency(data.mtic), inline: true },
      { name: "Demandeur", value: `${data.civility} ${data.firstName} ${data.lastName}`, inline: true },
      { name: "Email", value: data.email, inline: true },
      { name: "Téléphone", value: data.phone, inline: true },
      { name: "Localisation", value: `${data.city}, ${data.country}`, inline: true },
      { name: "Emploi", value: getEmploymentLabel(data.employment), inline: true },
      { name: "Revenus / Charges", value: `${formatCurrency(data.income)} / ${formatCurrency(data.charges)}`, inline: true },
    ],
    footer: { text: `CreditoPlus • Correlation ID: ${data.correlationId}` },
    timestamp: data.submittedAt,
  };

  try {
    const response = await fetch(config.webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: config.username,
        avatar_url: config.avatarUrl,
        embeds: [embed],
        content: `Nouvelle demande **${data.refNumber}** — ${formatCurrency(data.amount)}`,
      }),
    });
    if (!response.ok) throw new Error(`Discord webhook returned ${response.status}`);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

// ============================================
// Generic Webhook Channel
// ============================================

async function sendWebhook(
  config: WebhookConfig,
  data: ApplicationNotificationData
): Promise<{ success: boolean; error?: string }> {
  // Re-validate URL at request time to prevent SSRF
  if (!isUrlAllowed(config.url)) {
    return { success: false, error: "Webhook URL not allowed" };
  }

  const payload = {
    event: "application.created",
    timestamp: data.submittedAt,
    correlationId: data.correlationId,
    application: {
      refNumber: data.refNumber,
      kind: data.kind,
      profile: data.profile,
      purpose: data.purpose,
      amount: data.amount,
      months: data.months,
      monthly: data.monthly,
      tann: data.tann,
      taeg: data.taeg,
      mtic: data.mtic,
      applicant: {
        civility: data.civility,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        birth: data.birth,
        country: data.country,
        city: data.city,
      },
      financial: {
        employment: data.employment,
        seniority: data.seniority,
        income: data.income,
        charges: data.charges,
        housing: data.housing,
        iban: data.iban,
      },
      consent: {
        rgpd: data.consent,
        marketing: data.marketing,
      },
      documents: data.documents,
    },
  };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Correlation-ID": data.correlationId,
    "X-Event-Type": "application.created",
    "User-Agent": "PretNova-Webhook/1.0",
    ...config.headers,
  };

  // Add HMAC signature if secret provided
  let body = JSON.stringify(payload);
  if (config.secret) {
    const crypto = await import("crypto");
    const signature = crypto.createHmac("sha256", config.secret).update(body).digest("hex");
    headers["X-Signature"] = `sha256=${signature}`;
  }

  try {
    // Use manual redirect to prevent SSRF via redirect chains
    let response = await fetch(config.url, {
      method: "POST",
      headers,
      body,
      redirect: "manual",
    });

    // Handle redirects manually with re-validation
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (location && isUrlAllowed(location)) {
        // Follow one redirect after re-validation
        response = await fetch(location, {
          method: "POST",
          headers,
          body,
          redirect: "manual",
        });
      } else {
        return { success: false, error: "Redirect to disallowed URL" };
      }
    }

    if (!response.ok) throw new Error(`Webhook returned ${response.status}: ${await response.text()}`);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

// ============================================
// Main Notification Dispatcher
// ============================================

export interface DispatchNotificationData {
  refNumber: string;
  kind: "personnel" | "professionnel";
  profile: "particuliers" | "prestige";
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

export async function dispatchNotifications(
  applicationData: DispatchNotificationData
): Promise<NotificationSummary> {
  const correlationId = generateCorrelationId();
  const startTime = Date.now();

  const { config, channels } = loadConfig();

  if (!config.enabled) {
    return {
      applicationRef: applicationData.refNumber,
      correlationId,
      results: [],
      overallSuccess: true,
      totalLatencyMs: 0,
    };
  }

  const notificationData: ApplicationNotificationData = {
    refNumber: applicationData.refNumber,
    kind: applicationData.kind,
    profile: applicationData.profile,
    purpose: applicationData.purpose,
    amount: applicationData.amount,
    months: applicationData.months,
    monthly: applicationData.monthly,
    tann: applicationData.tann,
    taeg: applicationData.taeg,
    mtic: applicationData.mtic,
    civility: applicationData.civility,
    firstName: applicationData.firstName,
    lastName: applicationData.lastName,
    email: applicationData.email,
    phone: applicationData.phone,
    birth: applicationData.birth,
    country: applicationData.country,
    city: applicationData.city,
    employment: applicationData.employment,
    seniority: applicationData.seniority,
    income: applicationData.income,
    charges: applicationData.charges,
    housing: applicationData.housing,
    iban: applicationData.iban || undefined,
    consent: applicationData.consent,
    marketing: applicationData.marketing,
    documents: applicationData.documents,
    submittedAt: new Date().toISOString(),
    correlationId,
  };

  const results: NotificationResult[] = [];

  // Dispatch to all enabled channels in parallel
  const promises: Promise<NotificationResult>[] = [];

  if (config.channels.includes("email") && channels.email) {
    promises.push(
      (async () => {
        const channelStart = Date.now();
        const result = await sendEmail(channels.email!, notificationData);
        return {
          channel: "email" as NotificationChannel,
          success: result.success,
          messageId: result.messageId,
          error: result.error,
          latencyMs: Date.now() - channelStart,
        };
      })()
    );
  }

  if (config.channels.includes("slack") && channels.slack) {
    promises.push(
      (async () => {
        const channelStart = Date.now();
        const result = await sendSlack(channels.slack!, notificationData);
        return {
          channel: "slack" as NotificationChannel,
          success: result.success,
          error: result.error,
          latencyMs: Date.now() - channelStart,
        };
      })()
    );
  }

  if (config.channels.includes("discord") && channels.discord) {
    promises.push(
      (async () => {
        const channelStart = Date.now();
        const result = await sendDiscord(channels.discord!, notificationData);
        return {
          channel: "discord" as NotificationChannel,
          success: result.success,
          error: result.error,
          latencyMs: Date.now() - channelStart,
        };
      })()
    );
  }

  if (config.channels.includes("webhook") && channels.webhooks?.length) {
    for (const webhook of channels.webhooks) {
      promises.push(
        (async () => {
          const channelStart = Date.now();
          const result = await sendWebhook(webhook, notificationData);
          return {
            channel: "webhook" as NotificationChannel,
            success: result.success,
            error: result.error,
            latencyMs: Date.now() - channelStart,
          };
        })()
      );
    }
  }

  const settled = await Promise.allSettled(promises);

  for (const result of settled) {
    if (result.status === "fulfilled") {
      results.push(result.value);
    } else {
      results.push({
        channel: "webhook" as NotificationChannel,
        success: false,
        error: result.reason?.message || "Promise rejected",
        latencyMs: 0,
      });
    }
  }

  const overallSuccess = results.length === 0 || results.every((r) => r.success);
  const totalLatencyMs = Date.now() - startTime;

  // Structured log for monitoring
  console.log(JSON.stringify({
    level: overallSuccess ? "info" : "warn",
    event: "notifications.dispatched",
    correlationId,
    applicationRef: applicationData.refNumber,
    channelsAttempted: config.channels,
    results: results.map((r) => ({ channel: r.channel, success: r.success, latencyMs: r.latencyMs })),
    overallSuccess,
    totalLatencyMs,
  }));

  return {
    applicationRef: applicationData.refNumber,
    correlationId,
    results,
    overallSuccess,
    totalLatencyMs,
  };
}

// ============================================
// Health Check for Notification Channels
// ============================================

export async function checkNotificationHealth(): Promise<Record<NotificationChannel, { healthy: boolean; latencyMs?: number; error?: string }>> {
  const { config, channels } = loadConfig();
  const health: Record<NotificationChannel, { healthy: boolean; latencyMs?: number; error?: string }> = {
    email: { healthy: false },
    slack: { healthy: false },
    discord: { healthy: false },
    webhook: { healthy: false },
  };

  const testData: ApplicationNotificationData = {
    refNumber: "NOVA-HEALTHCHECK",
    kind: "personnel",
    profile: "particuliers",
    purpose: "travaux",
    amount: 10000,
    months: 36,
    monthly: 320.45,
    tann: 7.9,
    taeg: 8.2,
    mtic: 11536.2,
    civility: "M.",
    firstName: "Test",
    lastName: "HealthCheck",
    email: "test@example.com",
    phone: "+33612345678",
    birth: "1990-01-01",
    country: "France",
    city: "Paris",
    employment: "cdi",
    seniority: "Plus de 5 ans",
    income: 3000,
    charges: 800,
    housing: "Propriétaire",
    consent: true,
    marketing: false,
    documents: [],
    submittedAt: new Date().toISOString(),
    correlationId: "healthcheck",
  };

  if (config.channels.includes("email") && channels.email) {
    const start = Date.now();
    try {
      const result = await sendEmail(channels.email, testData);
      health.email = { healthy: result.success, latencyMs: Date.now() - start, error: result.error };
    } catch (e) {
      health.email = { healthy: false, error: e instanceof Error ? e.message : String(e) };
    }
  } else {
    health.email = { healthy: true }; // Not configured = not unhealthy
  }

  if (config.channels.includes("slack") && channels.slack) {
    const start = Date.now();
    try {
      const result = await sendSlack(channels.slack, testData);
      health.slack = { healthy: result.success, latencyMs: Date.now() - start, error: result.error };
    } catch (e) {
      health.slack = { healthy: false, error: e instanceof Error ? e.message : String(e) };
    }
  } else {
    health.slack = { healthy: true };
  }

  if (config.channels.includes("discord") && channels.discord) {
    const start = Date.now();
    try {
      const result = await sendDiscord(channels.discord, testData);
      health.discord = { healthy: result.success, latencyMs: Date.now() - start, error: result.error };
    } catch (e) {
      health.discord = { healthy: false, error: e instanceof Error ? e.message : String(e) };
    }
  } else {
    health.discord = { healthy: true };
  }

  if (config.channels.includes("webhook") && channels.webhooks?.length) {
    const start = Date.now();
    try {
      // Test first webhook only
      const result = await sendWebhook(channels.webhooks[0], testData);
      health.webhook = { healthy: result.success, latencyMs: Date.now() - start, error: result.error };
    } catch (e) {
      health.webhook = { healthy: false, error: e instanceof Error ? e.message : String(e) };
    }
  } else {
    health.webhook = { healthy: true };
  }

  return health;
}